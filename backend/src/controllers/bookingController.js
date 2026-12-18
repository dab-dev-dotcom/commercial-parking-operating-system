const { Booking, ParkingSlot, User, Vehicle, getNextSequence } = require("../models");
const { writeAuditLog } = require("../utils/auditLogger");

const ACTIVE_BOOKING_STATUSES = ["PENDING", "CONFIRMED", "ACTIVE"];

const ALLOWED_STATUS_TRANSITIONS = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CANCELLED", "ACTIVE"],
  ACTIVE: ["COMPLETED"],
  CANCELLED: [],
  COMPLETED: [],
};

function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

function parseSqlDateTime(value) {
  if (typeof value !== "string") return null;

  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const [, year, month, day, hour, minute, second] = match;
  const [y, mo, d, h, mi, s] = [year, month, day, hour, minute, second].map(Number);

  if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || s > 59) {
    return null;
  }

  const date = new Date(Date.UTC(y, mo - 1, d, h, mi, s));

  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== mo - 1 ||
    date.getUTCDate() !== d ||
    date.getUTCHours() !== h ||
    date.getUTCMinutes() !== mi ||
    date.getUTCSeconds() !== s
  ) {
    return null;
  }

  return { sql: value, comparisonValue: date.getTime() };
}

function parsePaginationInteger(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > maximum) return null;
  return number;
}

function isPositiveInteger(value) {
  return Number.isSafeInteger(Number(value)) && Number(value) > 0;
}

async function resolveBookingScope(req) {
  const role = normalizeRole(req.user?.role);

  if (role === "CUSTOMER") {
    const customerId = req.user.customer_id;
    if (!customerId) {
      return {
        error: {
          status: 403,
          message: "No customer profile is associated with this account.",
        },
      };
    }
    return { kind: "customer", customerId: Number(customerId) };
  }

  if (["SUPER_ADMIN", "SUPER_ADMINISTRATOR"].includes(role)) {
    return { kind: "all" };
  }

  if (["OPERATOR", "PARKING_OPERATOR", "BRANCH_MANAGER"].includes(role)) {
    if (req.user.employment_status !== "ACTIVE" || !req.user.location_id) {
      return {
        error: {
          status: 403,
          message: "No active parking-location assignment was found.",
        },
      };
    }
    return { kind: "location", locationId: Number(req.user.location_id) };
  }

  return {
    error: {
      status: 403,
      message: "Your role cannot access booking operations.",
    },
  };
}

function buildScopeQuery(scope) {
  if (scope.kind === "customer") {
    return { customer_id: scope.customerId };
  }
  if (scope.kind === "location") {
    return { location_id: scope.locationId };
  }
  return {};
}

function sendScopeError(res, scope) {
  return res.status(scope.error.status).json({
    success: false,
    message: scope.error.message,
  });
}

function canAccessBooking(scope, booking) {
  if (scope.kind === "all") return true;
  if (scope.kind === "customer") {
    return Number(booking.customer_id) === Number(scope.customerId);
  }
  if (scope.kind === "location") {
    return Number(booking.location_id) === Number(scope.locationId);
  }
  return false;
}

async function createBooking(req, res) {
  const {
    customer_id,
    vehicle_id,
    slot_id,
    expected_entry_time,
    expected_exit_time,
    booking_source = "ONLINE",
  } = req.body || {};

  if (
    !isPositiveInteger(vehicle_id) ||
    !isPositiveInteger(slot_id) ||
    !expected_entry_time ||
    !expected_exit_time
  ) {
    return res.status(400).json({
      success: false,
      message: "Vehicle, slot, entry time and exit time are required.",
    });
  }

  const entry = parseSqlDateTime(expected_entry_time);
  const exit = parseSqlDateTime(expected_exit_time);

  if (!entry || !exit) {
    return res.status(400).json({
      success: false,
      message: "Entry and exit times must use YYYY-MM-DD HH:mm:ss and be valid dates.",
    });
  }

  if (exit.comparisonValue <= entry.comparisonValue) {
    return res.status(400).json({
      success: false,
      message: "Exit time must be later than entry time.",
    });
  }

  if (
    typeof booking_source !== "string" ||
    !["ONLINE", "WALK_IN"].includes(booking_source.trim().toUpperCase())
  ) {
    return res.status(400).json({
      success: false,
      message: "Booking source must be ONLINE or WALK_IN.",
    });
  }

  try {
    const scope = await resolveBookingScope(req);
    if (scope.error) return sendScopeError(res, scope);

    let customerId;
    if (scope.kind === "customer") {
      customerId = scope.customerId;
      if (customer_id !== undefined && Number(customer_id) !== Number(customerId)) {
        return res.status(403).json({
          success: false,
          message: "You cannot create bookings for another customer.",
        });
      }
    } else {
      if (!isPositiveInteger(customer_id)) {
        return res.status(400).json({
          success: false,
          message: "A valid customer ID is required.",
        });
      }
      customerId = Number(customer_id);
    }

    const slot = await ParkingSlot.findOne({ slot_id: Number(slot_id) }).lean();
    if (!slot || !slot.is_active) {
      return res.status(409).json({
        success: false,
        message: "Parking slot does not exist or is inactive.",
      });
    }

    if (scope.kind === "location" && Number(slot.location_id) !== Number(scope.locationId)) {
      return res.status(403).json({
        success: false,
        message: "This parking slot is outside your assigned location.",
      });
    }

    const customerUser = await User.findOne({ customer_id: customerId }).lean();
    if (!customerUser) {
      return res.status(400).json({
        success: false,
        message: "Customer does not exist.",
      });
    }

    const vehicle = await Vehicle.findOne({
      vehicle_id: Number(vehicle_id),
      customer_id: customerId,
    }).lean();
    if (!vehicle) {
      return res.status(400).json({
        success: false,
        message: "The selected vehicle does not belong to this customer.",
      });
    }

    const conflict = await Booking.findOne({
      slot_id: Number(slot_id),
      booking_status: { $in: ACTIVE_BOOKING_STATUSES },
      expected_entry_time: { $lt: expected_exit_time },
      expected_exit_time: { $gt: expected_entry_time },
    }).lean();

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: "The parking slot is already reserved for that time period.",
      });
    }

    const bookingId = await getNextSequence("booking_id");
    await Booking.create({
      booking_id: bookingId,
      customer_id: customerId,
      vehicle_id: Number(vehicle_id),
      slot_id: Number(slot_id),
      location_id: slot.location_id,
      booking_date: new Date(),
      reservation_time: new Date(),
      expected_entry_time,
      expected_exit_time,
      booking_status: "PENDING",
      booking_source: booking_source.trim().toUpperCase(),
    });

    await writeAuditLog({
      userId: req.user.user_id,
      actorName: req.user.full_name,
      actorEmail: req.user.email,
      moduleName: "BOOKINGS",
      action: `CREATED booking_id=${bookingId} status=PENDING`,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: "Booking created successfully.",
      booking_id: bookingId,
      booking_status: "PENDING",
    });
  } catch (error) {
    console.error("Booking creation failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to create booking.",
    });
  }
}

async function getAllBookings(req, res) {
  const page = parsePaginationInteger(req.query.page, 1, 1000000);
  const limit = parsePaginationInteger(req.query.limit, 20, 100);

  if (page === null || limit === null) {
    return res.status(400).json({
      success: false,
      message: "Page must be a positive integer and limit must be between 1 and 100.",
    });
  }

  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) {
    return res.status(400).json({
      success: false,
      message: "Requested page is too large.",
    });
  }

  try {
    const scope = await resolveBookingScope(req);
    if (scope.error) return sendScopeError(res, scope);

    const filter = buildScopeQuery(scope);
    const [total, rows] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .sort({ booking_id: -1 })
        .skip(offset)
        .limit(limit)
        .select("-_id booking_id customer_id vehicle_id slot_id location_id booking_date reservation_time expected_entry_time expected_exit_time booking_status booking_source")
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Fetching bookings failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch bookings.",
    });
  }
}

async function getBookingById(req, res) {
  const bookingId = Number(req.params.id);

  if (!Number.isSafeInteger(bookingId) || bookingId <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking ID.",
    });
  }

  try {
    const scope = await resolveBookingScope(req);
    if (scope.error) return sendScopeError(res, scope);

    const booking = await Booking.findOne({
      booking_id: bookingId,
      ...buildScopeQuery(scope),
    })
      .select("-_id booking_id customer_id vehicle_id slot_id location_id booking_date reservation_time expected_entry_time expected_exit_time booking_status booking_source")
      .lean();

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: booking,
    });
  } catch (error) {
    console.error("Fetching booking failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch booking.",
    });
  }
}

async function updateBookingStatus(req, res) {
  const bookingId = Number(req.params.id);
  const { booking_status } = req.body || {};

  if (!Number.isSafeInteger(bookingId) || bookingId <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking ID.",
    });
  }

  if (
    typeof booking_status !== "string" ||
    !Object.prototype.hasOwnProperty.call(ALLOWED_STATUS_TRANSITIONS, booking_status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking status.",
    });
  }

  try {
    const scope = await resolveBookingScope(req);
    if (scope.error) return sendScopeError(res, scope);

    const booking = await Booking.findOne({ booking_id: bookingId });

    if (!booking || !canAccessBooking(scope, booking)) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    const role = normalizeRole(req.user.role);
    const currentStatus = booking.booking_status;

    if (role === "CUSTOMER") {
      if (booking_status !== "CANCELLED") {
        return res.status(403).json({
          success: false,
          message: "Customers may only cancel their own bookings.",
        });
      }
      if (!["PENDING", "CONFIRMED"].includes(currentStatus)) {
        return res.status(409).json({
          success: false,
          message: `Cannot cancel a booking with status ${currentStatus}.`,
        });
      }
    } else {
      const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
      if (!allowedNextStatuses.includes(booking_status)) {
        return res.status(409).json({
          success: false,
          message: `Cannot change booking status from ${currentStatus} to ${booking_status}.`,
        });
      }
    }

    booking.booking_status = booking_status;
    await booking.save();

    await writeAuditLog({
      userId: req.user.user_id,
      actorName: req.user.full_name,
      actorEmail: req.user.email,
      moduleName: "BOOKINGS",
      action: `STATUS_CHANGED booking_id=${bookingId} from=${currentStatus} to=${booking_status}`,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Booking status updated successfully.",
      booking_id: bookingId,
      previous_status: currentStatus,
      booking_status,
    });
  } catch (error) {
    console.error("Updating booking status failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update booking status.",
    });
  }
}

module.exports = {
  createBooking,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
};
