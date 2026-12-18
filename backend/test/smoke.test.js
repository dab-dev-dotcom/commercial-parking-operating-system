const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test_jwt_secret_key_12345';
}

const app = require('../src/app');
const { connectDb, disconnectDb, isDbConnected } = require('../src/config/db');
const { seedDatabase } = require('../src/config/seed');
const { Booking, QrVerification, User } = require('../src/models');
const { writeAuditLog } = require('../src/utils/auditLogger');

let server;
let baseUrl;
let hasSeededDatabase = false;

async function requestJson(path, { method = 'GET', token, body, rawBody } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined || rawBody !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

test.before(async () => {
  server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await connectDb();
    if (isDbConnected()) {
      await seedDatabase();
      const customer = await User.findOne({ email: 'cpos.test.customer@example.com' }).lean();
      hasSeededDatabase = Boolean(customer);
    }
  } catch {
    hasSeededDatabase = false;
  }
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDb();
});

test('Backend Express App loads cleanly with core routers', () => {
  assert.ok(app, 'Express app should be exported');
  assert.equal(typeof app.use, 'function', 'app should be an express instance');
});

test('GET /api/health responds with 200 OK', async () => {
  const { status, data } = await requestJson('/api/health');
  assert.equal(status, 200);
  assert.equal(data.success, true);
});

test('Malformed JSON request body returns HTTP 400', async () => {
  const { status, data } = await requestJson('/api/auth/login', {
    method: 'POST',
    rawBody: '{"email": "broken',
  });
  assert.equal(status, 400);
  assert.equal(data.success, false);
  assert.match(data.message, /Invalid JSON/i);
});

test('Protected endpoints reject requests without Bearer token (HTTP 401)', async () => {
  const protectedPaths = [
    '/api/auth/me',
    '/api/bookings',
    '/api/audit-logs',
    '/api/operations/queue',
    '/api/operations/analytics/summary',
  ];

  for (const route of protectedPaths) {
    const { status, data } = await requestJson(route);
    assert.equal(status, 401, `${route} should return 401 without token`);
    assert.equal(data.success, false);
  }
});

test('Protected endpoints reject invalid JWT tokens (HTTP 401)', async () => {
  const { status, data } = await requestJson('/api/auth/me', {
    token: 'invalid.jwt.token',
  });
  assert.equal(status, 401);
  assert.equal(data.success, false);
});

test('POST /api/auth/register validates required fields, email format, and password length', async () => {
  const missing = await requestJson('/api/auth/register', {
    method: 'POST',
    body: { email: 'user@example.com' },
  });
  assert.equal(missing.status, 400);
  assert.equal(missing.data.success, false);

  const badEmail = await requestJson('/api/auth/register', {
    method: 'POST',
    body: {
      full_name: 'Test User',
      email: 'not-an-email',
      password: 'Password123',
      address: '123 Main St',
      driving_license_number: 'DL-123456',
    },
  });
  assert.equal(badEmail.status, 400);

  const shortPassword = await requestJson('/api/auth/register', {
    method: 'POST',
    body: {
      full_name: 'Test User',
      email: 'valid@example.com',
      password: 'short',
      address: '123 Main St',
      driving_license_number: 'DL-123456',
    },
  });
  assert.equal(shortPassword.status, 400);
});

test('POST /api/auth/login validates missing credentials and exposes RateLimit headers', async () => {
  const { status, headers, data } = await requestJson('/api/auth/login', {
    method: 'POST',
    body: { email: '', password: '' },
  });
  assert.equal(status, 400);
  assert.equal(data.success, false);
  assert.ok(
    headers.get('ratelimit-limit') || headers.get('x-ratelimit-limit'),
    'RateLimit header should be present on login route'
  );
});

test('JWT signing and verification work as expected', () => {
  const payload = { userId: 42, role: 'PARKING_OPERATOR', email: 'operator@example.com' };
  const secret = process.env.JWT_SECRET;
  const token = jwt.sign(payload, secret, { expiresIn: '1h' });

  const decoded = jwt.verify(token, secret);
  assert.equal(decoded.userId, 42);
  assert.equal(decoded.role, 'PARKING_OPERATOR');
  assert.equal(decoded.email, 'operator@example.com');
});

test('SRS User Roles are strictly categorized', () => {
  const VALID_ROLES = ['CUSTOMER', 'PARKING_OPERATOR', 'BRANCH_MANAGER', 'SUPER_ADMINISTRATOR'];
  assert.equal(VALID_ROLES.length, 4);
  assert.ok(VALID_ROLES.includes('CUSTOMER'));
  assert.ok(VALID_ROLES.includes('PARKING_OPERATOR'));
  assert.ok(VALID_ROLES.includes('BRANCH_MANAGER'));
  assert.ok(VALID_ROLES.includes('SUPER_ADMINISTRATOR'));
});

test('writeAuditLog validates inputs before database execution', async () => {
  await assert.rejects(
    () => writeAuditLog({ userId: -1, moduleName: 'AUTH', action: 'TEST', ipAddress: '127.0.0.1' }),
    /valid audit actor user ID/i
  );
  await assert.rejects(
    () => writeAuditLog({ userId: 1, moduleName: ' ', action: 'TEST', ipAddress: '127.0.0.1' }),
    /Invalid audit module name/i
  );
  await assert.rejects(
    () => writeAuditLog({ userId: 1, moduleName: 'AUTH', action: '', ipAddress: '127.0.0.1' }),
    /Invalid audit action/i
  );
});

test('DB Integration: GET /api/health/db verifies live MongoDB connectivity', async (t) => {
  if (!hasSeededDatabase) {
    t.skip('Authenticated/seeded MongoDB database is not available in this environment');
    return;
  }

  const { status, data } = await requestJson('/api/health/db');
  assert.equal(status, 200);
  assert.equal(data.success, true);
  assert.ok(data.database);
});

test('DB Integration: RBAC, Operations security & Booking lifecycle end-to-end API flow', async (t) => {
  if (!hasSeededDatabase) {
    t.skip('Authenticated/seeded MongoDB database is not available in this environment');
    return;
  }

  // 1. Login as Customer, Secondary Customer, and Super Admin
  const customerLogin = await requestJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'cpos.test.customer@example.com', password: 'Test@12345' },
  });
  assert.equal(customerLogin.status, 200);
  assert.ok(customerLogin.data.token);
  assert.equal(customerLogin.data.user.role, 'CUSTOMER');
  const customerToken = customerLogin.data.token;

  const otherCustomerLogin = await requestJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'day2.customer@example.com', password: 'Test@12345' },
  });
  assert.equal(otherCustomerLogin.status, 200);
  const otherCustomerToken = otherCustomerLogin.data.token;

  const adminLogin = await requestJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'cpos.test.auditadmin@example.com', password: 'Test@12345' },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.role, 'SUPER_ADMINISTRATOR');
  const adminToken = adminLogin.data.token;

  // 2. Verify /api/auth/me and invalid ID handling
  const meRes = await requestJson('/api/auth/me', { token: customerToken });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.user.email, 'cpos.test.customer@example.com');

  const badQrId = await requestJson('/api/operations/qr/abc', { token: customerToken });
  assert.equal(badQrId.status, 400);

  // 3. RBAC: Customer denied on audit logs, analytics, and staff queue-join
  const custAudit = await requestJson('/api/audit-logs', { token: customerToken });
  assert.equal(custAudit.status, 403);

  const custAnalytics = await requestJson('/api/operations/analytics/summary', { token: customerToken });
  assert.equal(custAnalytics.status, 403);

  const adminQueueJoin = await requestJson('/api/operations/queue/join', {
    method: 'POST',
    token: adminToken,
  });
  assert.equal(adminQueueJoin.status, 403);

  const adminAudit = await requestJson('/api/audit-logs?page=1&limit=5', { token: adminToken });
  assert.equal(adminAudit.status, 200);
  assert.equal(adminAudit.data.success, true);

  const adminAnalytics = await requestJson('/api/operations/analytics/summary', { token: adminToken });
  assert.equal(adminAnalytics.status, 200);
  assert.equal(adminAnalytics.data.success, true);

  // 4. Customer creates booking -> gets QR pass -> other customer blocked from paying -> cancels & cleans up
  let bookingId;
  try {
    const createRes = await requestJson('/api/bookings', {
      method: 'POST',
      token: customerToken,
      body: {
        vehicle_id: 3,
        slot_id: 10,
        expected_entry_time: '2027-06-15 10:00:00',
        expected_exit_time: '2027-06-15 12:00:00',
        booking_source: 'ONLINE',
      },
    });
    bookingId = createRes.data?.booking_id;
    assert.equal(createRes.status, 201, `Expected 201, got ${createRes.status}: ${JSON.stringify(createRes.data)}`);
    assert.ok(bookingId);

    const getRes = await requestJson(`/api/bookings/${bookingId}`, { token: customerToken });
    assert.equal(getRes.status, 200);
    assert.equal(Number(getRes.data.data.booking_id), Number(bookingId));

    const otherPayRes = await requestJson('/api/operations/payments/process', {
      method: 'POST',
      token: otherCustomerToken,
      body: { booking_id: bookingId, payment_method: 'CARD', amount: 25 },
    });
    assert.equal(otherPayRes.status, 403);

    const qrRes = await requestJson(`/api/operations/qr/${bookingId}`, { token: customerToken });
    assert.equal(qrRes.status, 200);
    assert.match(qrRes.data.data.qr_code, /^CPOS-ENTRY:BK-/);
    assert.match(String(qrRes.data.data.otp), /^\d{6}$/);

    const cancelRes = await requestJson(`/api/bookings/${bookingId}/status`, {
      method: 'PATCH',
      token: customerToken,
      body: { booking_status: 'CANCELLED' },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.booking_status, 'CANCELLED');
  } finally {
    if (bookingId) {
      await QrVerification.deleteOne({ booking_id: bookingId });
      await Booking.deleteOne({ booking_id: bookingId });
    }
  }
});
