const bcrypt = require("bcrypt");
const { connectDb, disconnectDb } = require("./db");
const {
  AuditLog,
  Booking,
  ParkingLocation,
  ParkingSlot,
  PricingPolicy,
  User,
  Vehicle,
  syncSequenceMin,
} = require("../models");

const SLOT_DEFINITIONS = [
  { slot_id: 1, slot_number: "A-001", floor_level: "L1", category_name: "STANDARD" },
  { slot_id: 2, slot_number: "A-002", floor_level: "L1", category_name: "STANDARD" },
  { slot_id: 3, slot_number: "A-003", floor_level: "L1", category_name: "EV_CHARGING" },
  { slot_id: 4, slot_number: "A-004", floor_level: "L1", category_name: "EV_CHARGING" },
  { slot_id: 5, slot_number: "B-001", floor_level: "L1", category_name: "COMPACT" },
  { slot_id: 6, slot_number: "B-002", floor_level: "L1", category_name: "COMPACT" },
  { slot_id: 7, slot_number: "B-003", floor_level: "L1", category_name: "ACCESSIBLE" },
  { slot_id: 8, slot_number: "B-004", floor_level: "L1", category_name: "ACCESSIBLE" },
  { slot_id: 9, slot_number: "C-001", floor_level: "L1", category_name: "STANDARD" },
  { slot_id: 10, slot_number: "C-002", floor_level: "L1", category_name: "EV_CHARGING" },
  { slot_id: 11, slot_number: "C-003", floor_level: "L1", category_name: "STANDARD" },
  { slot_id: 12, slot_number: "C-004", floor_level: "L1", category_name: "STANDARD" },
];

async function seedDatabase() {
  const conn = await connectDb();
  if (!conn) {
    throw new Error("Cannot seed database without an active MongoDB connection.");
  }

  await User.syncIndexes();

  const passwordHash = await bcrypt.hash("Test@12345", 12);

  // 1. Seed Parking Locations
  const locations = [
    {
      location_id: 1,
      location_name: "CPOS Main Commercial Hub",
      address: "100 Operations Plaza",
      city: "Coimbatore",
      total_capacity: 12,
      operating_status: "ACTIVE",
    },
    {
      location_id: 2,
      location_name: "CPOS Isolation Test Location 2",
      address: "200 Tech Park Road",
      city: "Bengaluru",
      total_capacity: 12,
      operating_status: "ACTIVE",
    },
  ];

  for (const loc of locations) {
    await ParkingLocation.updateOne(
      { location_id: loc.location_id },
      { $setOnInsert: loc },
      { upsert: true }
    );
  }

  // 2. Seed 12 Parking Slots at Location 1
  for (const slot of SLOT_DEFINITIONS) {
    await ParkingSlot.updateOne(
      { slot_id: slot.slot_id },
      {
        $setOnInsert: {
          ...slot,
          location_id: 1,
          layout_name: "Main Ground Layout",
          is_active: true,
          slot_status: "AVAILABLE",
          occupied: false,
        },
      },
      { upsert: true }
    );
  }

  // 3. Seed SRS Demo Users (Customer, Operator, Branch Manager, Super Admin)
  const demoUsers = [
    {
      user_id: 1,
      customer_id: 1,
      full_name: "CPOS Test Customer",
      email: "cpos.test.customer@example.com",
      role: "CUSTOMER",
      account_status: "ACTIVE",
      address: "10 Customer Avenue, Coimbatore",
      driving_license_number: "DL-CPOS-0001",
      loyalty_points: 120,
      password_hash: passwordHash,
    },
    {
      user_id: 2,
      customer_id: 2,
      full_name: "CPOS Day 2 Customer",
      email: "day2.customer@example.com",
      role: "CUSTOMER",
      account_status: "ACTIVE",
      address: "20 Customer Avenue, Coimbatore",
      driving_license_number: "DL-CPOS-0002",
      loyalty_points: 40,
      password_hash: passwordHash,
    },
    {
      user_id: 3,
      full_name: "CPOS Test Operator",
      email: "cpos.test.operator.day2@example.com",
      role: "PARKING_OPERATOR",
      account_status: "ACTIVE",
      location_id: 1,
      employee_code: "TEST-OP-DAY2-001",
      shift: "DAY",
      employment_status: "ACTIVE",
      password_hash: passwordHash,
    },
    {
      user_id: 4,
      full_name: "CPOS Test Branch Manager",
      email: "cpos.test.manager.day2@example.com",
      role: "BRANCH_MANAGER",
      account_status: "ACTIVE",
      location_id: 1,
      employee_code: "TEST-BM-DAY2-001",
      shift: "DAY",
      employment_status: "ACTIVE",
      password_hash: passwordHash,
    },
    {
      user_id: 6,
      full_name: "CPOS Test Audit Administrator",
      email: "cpos.test.auditadmin@example.com",
      role: "SUPER_ADMINISTRATOR",
      account_status: "ACTIVE",
      password_hash: passwordHash,
    },
  ];

  for (const u of demoUsers) {
    await User.updateOne(
      { email: u.email },
      { $setOnInsert: u },
      { upsert: true }
    );
  }

  // 4. Seed Demo Vehicles for Customer 1 & Customer 2
  const vehicles = [
    {
      vehicle_id: 3,
      customer_id: 1,
      vehicle_number: "TEST-CPOS-001",
      vehicle_type: "FOUR_WHEELER",
      manufacturer: "Hyundai",
      model: "Ioniq 5",
      color: "Silver",
    },
    {
      vehicle_id: 4,
      customer_id: 2,
      vehicle_number: "TN-07-CP-2026",
      vehicle_type: "FOUR_WHEELER",
      manufacturer: "Tata",
      model: "Nexon EV",
      color: "Blue",
    },
  ];

  for (const v of vehicles) {
    await Vehicle.updateOne(
      { vehicle_id: v.vehicle_id },
      { $setOnInsert: v },
      { upsert: true }
    );
  }

  // 5. Seed Baseline Pricing Policies
  const policies = [
    { pricing_policy_id: 1, location_id: 1, vehicle_type: "FOUR_WHEELER", hourly_rate: 20, daily_rate: 150 },
    { pricing_policy_id: 2, location_id: 1, vehicle_type: "TWO_WHEELER", hourly_rate: 10, daily_rate: 70 },
  ];
  for (const p of policies) {
    await PricingPolicy.updateOne(
      { pricing_policy_id: p.pricing_policy_id },
      { $setOnInsert: { ...p, effective_from: new Date() } },
      { upsert: true }
    );
  }

  // 6. Seed Initial Sample Booking & Audit Log if DB is empty
  const existingBookings = await Booking.countDocuments();
  if (existingBookings === 0) {
    await Booking.create({
      booking_id: 1,
      customer_id: 1,
      vehicle_id: 3,
      slot_id: 1,
      location_id: 1,
      expected_entry_time: "2026-12-20 09:00:00",
      expected_exit_time: "2026-12-20 11:00:00",
      booking_status: "CONFIRMED",
      booking_source: "ONLINE",
    });
  }

  const existingAudits = await AuditLog.countDocuments();
  if (existingAudits === 0) {
    await AuditLog.create({
      audit_id: 1,
      user_id: 6,
      actor_name: "CPOS Test Audit Administrator",
      actor_email: "cpos.test.auditadmin@example.com",
      module_name: "SYSTEM",
      action: "DATABASE_SEEDED_MONGODB",
      ip_address: "127.0.0.1",
      action_timestamp: new Date(),
    });
  }

  // 7. Synchronize atomic ID counters
  await Promise.all([
    syncSequenceMin("user_id", 10),
    syncSequenceMin("customer_id", 10),
    syncSequenceMin("vehicle_id", 10),
    syncSequenceMin("booking_id", 10),
    syncSequenceMin("audit_id", 10),
    syncSequenceMin("pricing_policy_id", 5),
    syncSequenceMin("qr_id", 5),
    syncSequenceMin("session_id", 5),
    syncSequenceMin("payment_id", 5),
    syncSequenceMin("invoice_id", 5),
    syncSequenceMin("queue_id", 5),
    syncSequenceMin("valet_id", 5),
    syncSequenceMin("violation_id", 5),
  ]);

  console.log("✅ MongoDB CPOS seed data synchronized.");
}

if (require.main === module) {
  seedDatabase()
    .then(() => disconnectDb())
    .then(() => process.exit(0))
    .catch(async (err) => {
      console.error("❌ Seeding failed:", err.message);
      await disconnectDb();
      process.exit(1);
    });
}

module.exports = { seedDatabase };
