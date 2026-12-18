const {
  Booking,
  Invoice,
  ParkingLocation,
  ParkingSession,
  ParkingSlot,
  Payment,
  PricingPolicy,
  QrVerification,
  User,
  ValetTask,
  Vehicle,
  Violation,
  VirtualQueue,
  getNextSequence,
} = require("../models");
const { writeAuditLog } = require("../utils/auditLogger");

function parsePositiveInt(value) {
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

async function getQrCode(req, res) {
  const bookingId = parsePositiveInt(req.params.bookingId);
  if (!bookingId) {
    return res.status(400).json({ success: false, message: "Invalid booking ID." });
  }

  try {
    const booking = await Booking.findOne({ booking_id: bookingId }).lean();
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    if (req.user.role === "CUSTOMER" && booking.customer_id !== req.user.customer_id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You cannot access QR passes for other customers.",
      });
    }

    let qr = await QrVerification.findOne({ booking_id: bookingId }).lean();

    if (!qr) {
      const generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
      const qrPayload = `CPOS-ENTRY:BK-${bookingId}:OTP-${generatedOtp}`;
      const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const qrId = await getNextSequence("qr_id");

      qr = await QrVerification.create({
        qr_id: qrId,
        booking_id: bookingId,
        qr_code: qrPayload,
        otp: generatedOtp,
        expiry_time: expiry,
        verification_status: "PENDING",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        booking_id: bookingId,
        slot_id: booking.slot_id,
        booking_status: booking.booking_status,
        qr_code: qr.qr_code,
        otp: qr.otp,
        expiry_time: qr.expiry_time,
        verification_status: qr.verification_status,
      },
    });
  } catch (err) {
    console.error("QR lookup error:", err.message);
    return res.status(500).json({ success: false, message: "Failed to retrieve QR code." });
  }
}

async function verifyEntry(req, res) {
  const { otp, booking_id } = req.body || {};
  if (!otp && !booking_id) {
    return res.status(400).json({ success: false, message: "Booking ID or OTP required." });
  }

  try {
    let qrQuery;
    if (otp) {
      qrQuery = { otp: String(otp).trim() };
    } else {
      const parsedBookingId = parsePositiveInt(booking_id);
      if (!parsedBookingId) {
        return res.status(400).json({ success: false, message: "Invalid booking ID." });
      }
      qrQuery = { booking_id: parsedBookingId };
    }

    const qr = await QrVerification.findOne(qrQuery);
    if (!qr) {
      return res.status(404).json({ success: false, message: "Invalid or unrecognized QR/OTP pass." });
    }

    const booking = await Booking.findOne({ booking_id: qr.booking_id });
    if (!booking) {
      return res.status(404).json({ success: false, message: "Associated booking not found." });
    }

    if (["CANCELLED", "COMPLETED"].includes(booking.booking_status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot check in a booking with status ${booking.booking_status}.`,
      });
    }

    booking.booking_status = "ACTIVE";
    await booking.save();

    await ParkingSlot.updateOne(
      { slot_id: booking.slot_id },
      { $set: { slot_status: "OCCUPIED", occupied: true } }
    );

    qr.verification_status = "VERIFIED";
    await qr.save();

    const sessionId = await getNextSequence("session_id");
    await ParkingSession.create({
      session_id: sessionId,
      booking_id: booking.booking_id,
      check_in_time: new Date(),
      session_status: "ACTIVE",
    });

    await writeAuditLog({
      userId: req.user.user_id,
      actorName: req.user.full_name,
      actorEmail: req.user.email,
      moduleName: "OPERATIONS",
      action: `GATE_ENTRY booking_id=${booking.booking_id} slot_id=${booking.slot_id}`,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Vehicle Check-in verified for Booking #${booking.booking_id}. Slot #${booking.slot_id} marked Occupied.`,
      booking_id: booking.booking_id,
      slot_id: booking.slot_id,
    });
  } catch (err) {
    console.error("Entry verification error:", err.message);
    return res.status(500).json({ success: false, message: "Entry verification failed." });
  }
}

async function verifyExit(req, res) {
  const bookingId = parsePositiveInt(req.body?.booking_id);
  if (!bookingId) {
    return res.status(400).json({ success: false, message: "Valid Booking ID is required for checkout." });
  }

  try {
    const booking = await Booking.findOne({ booking_id: bookingId });
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    if (["CANCELLED", "COMPLETED"].includes(booking.booking_status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot check out a booking with status ${booking.booking_status}.`,
      });
    }

    booking.booking_status = "COMPLETED";
    await booking.save();

    await ParkingSlot.updateOne(
      { slot_id: booking.slot_id },
      { $set: { slot_status: "AVAILABLE", occupied: false } }
    );

    const activeSession = await ParkingSession.findOne({
      booking_id: booking.booking_id,
      session_status: "ACTIVE",
    });
    if (activeSession) {
      const now = new Date();
      const durationMins = activeSession.check_in_time
        ? Math.max(1, Math.round((now.getTime() - activeSession.check_in_time.getTime()) / 60000))
        : null;
      activeSession.check_out_time = now;
      activeSession.parking_duration = durationMins;
      activeSession.session_status = "COMPLETED";
      await activeSession.save();
    }

    await writeAuditLog({
      userId: req.user.user_id,
      actorName: req.user.full_name,
      actorEmail: req.user.email,
      moduleName: "OPERATIONS",
      action: `GATE_EXIT booking_id=${booking.booking_id} slot_id=${booking.slot_id}`,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Vehicle Checkout complete for Booking #${booking.booking_id}. Slot #${booking.slot_id} is now Available.`,
      booking_id: booking.booking_id,
      slot_id: booking.slot_id,
    });
  } catch (err) {
    console.error("Exit verification error:", err.message);
    return res.status(500).json({ success: false, message: "Exit verification failed." });
  }
}

async function processPayment(req, res) {
  const { booking_id, payment_method, amount } = req.body || {};
  const bookingId = parsePositiveInt(booking_id);

  if (!bookingId || typeof payment_method !== "string" || !payment_method.trim()) {
    return res.status(400).json({ success: false, message: "Valid Booking ID and payment method required." });
  }

  const payAmount = amount === undefined ? 25.0 : Number(amount);
  if (!Number.isFinite(payAmount) || payAmount <= 0) {
    return res.status(400).json({ success: false, message: "Payment amount must be a positive number." });
  }

  try {
    const booking = await Booking.findOne({ booking_id: bookingId }).lean();
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    if (req.user.role === "CUSTOMER" && booking.customer_id !== req.user.customer_id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You cannot process payments for other customers' bookings.",
      });
    }

    const paymentId = await getNextSequence("payment_id");
    const invoiceId = await getNextSequence("invoice_id");
    const txRef = `TXN-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const tax = Number((payAmount * 0.1).toFixed(2));
    const total = Number((payAmount + tax).toFixed(2));
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(paymentId).padStart(5, "0")}`;

    await Payment.create({
      payment_id: paymentId,
      booking_id: bookingId,
      amount: payAmount,
      tax,
      payment_method: payment_method.trim().toUpperCase(),
      transaction_reference: txRef,
      payment_status: "COMPLETED",
      payment_date: new Date(),
    });

    await Invoice.create({
      invoice_id: invoiceId,
      booking_id: bookingId,
      payment_id: paymentId,
      invoice_number: invoiceNumber,
      subtotal: payAmount,
      tax,
      total_amount: total,
      generated_date: new Date(),
    });

    await writeAuditLog({
      userId: req.user.user_id,
      actorName: req.user.full_name,
      actorEmail: req.user.email,
      moduleName: "PAYMENTS",
      action: `PAYMENT_COMPLETED booking_id=${bookingId} invoice=${invoiceNumber}`,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: "Payment processed and digital invoice generated.",
      data: {
        payment_id: paymentId,
        transaction_reference: txRef,
        invoice_number: invoiceNumber,
        total_amount: total,
      },
    });
  } catch (err) {
    console.error("Payment error:", err.message);
    return res.status(500).json({ success: false, message: "Payment processing failed." });
  }
}

async function getInvoices(req, res) {
  const bookingId = parsePositiveInt(req.params.bookingId);
  if (!bookingId) {
    return res.status(400).json({ success: false, message: "Invalid booking ID." });
  }

  try {
    const booking = await Booking.findOne({ booking_id: bookingId }).lean();
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    if (req.user.role === "CUSTOMER" && booking.customer_id !== req.user.customer_id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You cannot view invoices for other customers.",
      });
    }

    const [invoices, payments] = await Promise.all([
      Invoice.find({ booking_id: bookingId }).select("-_id").lean(),
      Payment.find({ booking_id: bookingId }).select("-_id").lean(),
    ]);

    const paymentMap = new Map(payments.map((p) => [p.payment_id, p]));
    const enriched = invoices.map((inv) => {
      const pay = paymentMap.get(inv.payment_id) || {};
      return {
        ...inv,
        payment_method: pay.payment_method || null,
        transaction_reference: pay.transaction_reference || null,
        payment_status: pay.payment_status || null,
      };
    });

    return res.status(200).json({ success: true, data: enriched });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to fetch invoices." });
  }
}

async function getPricing(req, res) {
  try {
    const [policies, locations] = await Promise.all([
      PricingPolicy.find().select("-_id").lean(),
      ParkingLocation.find().select("-_id location_id location_name").lean(),
    ]);
    const locMap = new Map(locations.map((l) => [l.location_id, l.location_name]));
    const data = policies.map((p) => ({
      ...p,
      location_name: locMap.get(p.location_id) || "Main Location",
    }));
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to fetch pricing." });
  }
}

async function createPricing(req, res) {
  const { location_id = 1, vehicle_type = "FOUR_WHEELER", hourly_rate = 20.0, daily_rate = 150.0 } = req.body || {};
  const locId = parsePositiveInt(location_id);
  const hourly = Number(hourly_rate);
  const daily = Number(daily_rate);

  if (!locId || typeof vehicle_type !== "string" || !vehicle_type.trim() || !Number.isFinite(hourly) || hourly <= 0 || !Number.isFinite(daily) || daily <= 0) {
    return res.status(400).json({ success: false, message: "Valid location, vehicle type, and positive rates are required." });
  }

  try {
    const policyId = await getNextSequence("pricing_policy_id");
    await PricingPolicy.create({
      pricing_policy_id: policyId,
      location_id: locId,
      vehicle_type: vehicle_type.trim().toUpperCase(),
      hourly_rate: hourly,
      daily_rate: daily,
      effective_from: new Date(),
    });
    return res.status(201).json({ success: true, message: "Pricing policy configured successfully." });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to configure pricing." });
  }
}

async function getQueue(req, res) {
  try {
    const queueEntries = await VirtualQueue.find({ queue_status: "WAITING" })
      .sort({ queue_number: 1 })
      .select("-_id")
      .lean();

    const userIds = queueEntries.map((q) => q.user_id);
    const users = await User.find({ user_id: { $in: userIds } })
      .select("-_id user_id full_name email")
      .lean();
    const userMap = new Map(users.map((u) => [u.user_id, u]));

    const data = queueEntries.map((q) => {
      const u = userMap.get(q.user_id) || {};
      return {
        ...q,
        full_name: u.full_name || "Customer",
        email: u.email || "",
      };
    });

    return res.status(200).json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to fetch queue." });
  }
}

async function joinQueue(req, res) {
  try {
    if (!req.user.customer_id) {
      return res.status(403).json({
        success: false,
        message: "Only registered customer accounts can join the virtual queue.",
      });
    }

    const [slots, activeBookings] = await Promise.all([
      ParkingSlot.find({ is_active: true }).select("slot_id slot_status occupied").lean(),
      Booking.find({ booking_status: { $in: ["ACTIVE", "CONFIRMED"] } }).select("slot_id").lean(),
    ]);

    const occupiedSlotIds = new Set(activeBookings.map((b) => b.slot_id));
    const vacantSlots = slots.filter(
      (s) => !s.occupied && s.slot_status === "AVAILABLE" && !occupiedSlotIds.has(s.slot_id)
    );

    if (vacantSlots.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot join virtual queue: There are still ${vacantSlots.length} available parking slot(s). Virtual queue is only allowed when every slot is filled.`,
        vacant_slots_count: vacantSlots.length,
      });
    }

    const existing = await VirtualQueue.findOne({
      customer_id: req.user.customer_id,
      queue_status: "WAITING",
    }).lean();

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `You are already waiting in the virtual queue at Position #${existing.queue_number}.`,
      });
    }

    const topQueue = await VirtualQueue.findOne({ queue_status: "WAITING" })
      .sort({ queue_number: -1 })
      .select("queue_number")
      .lean();
    const nextNum = (topQueue?.queue_number || 0) + 1;
    const queueId = await getNextSequence("queue_id");

    await VirtualQueue.create({
      queue_id: queueId,
      customer_id: req.user.customer_id,
      user_id: req.user.user_id,
      location_id: 1,
      queue_number: nextNum,
      queue_status: "WAITING",
      joined_at: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: `Facility is 100% full. Joined virtual queue at Position #${nextNum}. You will be alerted when a slot opens.`,
      queue_id: queueId,
      queue_position: nextNum,
    });
  } catch (err) {
    console.error("Queue join error:", err.message);
    return res.status(500).json({ success: false, message: "Failed to join queue." });
  }
}

async function removeQueueMember(req, res) {
  const queueId = parsePositiveInt(req.params.queueId);
  if (!queueId) {
    return res.status(400).json({ success: false, message: "Invalid queue ID." });
  }

  try {
    const entry = await VirtualQueue.findOne({ queue_id: queueId });
    if (!entry) {
      return res.status(404).json({ success: false, message: "Queue entry not found." });
    }

    if (req.user.role === "CUSTOMER" && entry.user_id !== req.user.user_id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to remove other members from the virtual queue.",
      });
    }

    entry.queue_status = "REMOVED";
    await entry.save();

    return res.status(200).json({
      success: true,
      message:
        req.user.role === "CUSTOMER"
          ? "You have left the virtual waiting queue."
          : `Queue member #${entry.queue_number} has been removed from the queue.`,
    });
  } catch (err) {
    console.error("Queue removal error:", err.message);
    return res.status(500).json({ success: false, message: "Failed to remove member from queue." });
  }
}

async function getValetTasks(req, res) {
  try {
    const filter = {};
    if (req.user.role === "CUSTOMER") {
      filter.customer_id = req.user.customer_id || 0;
    }

    const tasks = await ValetTask.find(filter).sort({ valet_id: -1 }).select("-_id").lean();
    const bookingIds = tasks.map((t) => t.booking_id);
    const vehicleIds = tasks.map((t) => t.vehicle_id);

    const [bookings, vehicles] = await Promise.all([
      Booking.find({ booking_id: { $in: bookingIds } }).select("-_id booking_id slot_id").lean(),
      Vehicle.find({ vehicle_id: { $in: vehicleIds } }).select("-_id vehicle_id vehicle_number model").lean(),
    ]);

    const bkMap = new Map(bookings.map((b) => [b.booking_id, b]));
    const vehMap = new Map(vehicles.map((v) => [v.vehicle_id, v]));

    const data = tasks.map((t) => ({
      ...t,
      slot_id: bkMap.get(t.booking_id)?.slot_id || null,
      vehicle_number: vehMap.get(t.vehicle_id)?.vehicle_number || "N/A",
      model: vehMap.get(t.vehicle_id)?.model || "",
    }));

    return res.status(200).json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to fetch valet tasks." });
  }
}

async function requestValetRetrieval(req, res) {
  const valetId = parsePositiveInt(req.body?.valet_id);
  if (!valetId) {
    return res.status(400).json({ success: false, message: "Valid Valet task ID is required." });
  }

  try {
    const task = await ValetTask.findOne({ valet_id: valetId });
    if (!task) {
      return res.status(404).json({ success: false, message: "Valet task not found." });
    }

    if (req.user.role === "CUSTOMER" && task.customer_id !== req.user.customer_id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You cannot request retrieval for another customer's vehicle.",
      });
    }

    task.retrieval_requested = true;
    task.requested_at = new Date();
    task.valet_status = "RETRIEVAL_REQUESTED";
    await task.save();

    return res.status(200).json({ success: true, message: "Vehicle retrieval requested. Valet dispatched." });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to request retrieval." });
  }
}

async function getViolations(req, res) {
  try {
    const filter = {};
    if (req.user.role === "CUSTOMER") {
      const customerId = req.user.customer_id || 0;
      const [vehicles, bookings] = await Promise.all([
        Vehicle.find({ customer_id: customerId }).select("vehicle_number").lean(),
        Booking.find({ customer_id: customerId }).select("booking_id").lean(),
      ]);
      const plates = vehicles.map((v) => v.vehicle_number);
      const bkIds = bookings.map((b) => b.booking_id);
      filter.$or = [
        { customer_id: customerId },
        { vehicle_number: { $in: plates } },
        { booking_id: { $in: bkIds } },
      ];
    }

    const rows = await Violation.find(filter).sort({ violation_id: -1 }).select("-_id").lean();
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to fetch violations." });
  }
}

async function issueViolation(req, res) {
  const { vehicle_number, violation_type = "OVERSTAY", fine_amount = 50.0, booking_id = null } = req.body || {};

  if (typeof vehicle_number !== "string" || !vehicle_number.trim()) {
    return res.status(400).json({ success: false, message: "Vehicle license plate number is required." });
  }

  const fine = Number(fine_amount);
  if (!Number.isFinite(fine) || fine <= 0) {
    return res.status(400).json({ success: false, message: "Fine amount must be a positive number." });
  }

  try {
    const normalizedPlate = vehicle_number.trim().toUpperCase();
    const vehicle = await Vehicle.findOne({ vehicle_number: normalizedPlate }).lean();
    const violationId = await getNextSequence("violation_id");

    await Violation.create({
      violation_id: violationId,
      booking_id: booking_id ? parsePositiveInt(booking_id) : null,
      customer_id: vehicle?.customer_id || null,
      vehicle_number: normalizedPlate,
      violation_type: String(violation_type || "OVERSTAY").trim().toUpperCase(),
      fine_amount: fine,
      penalty_status: "ISSUED",
      issued_at: new Date(),
    });

    await writeAuditLog({
      userId: req.user.user_id,
      actorName: req.user.full_name,
      actorEmail: req.user.email,
      moduleName: "VIOLATIONS",
      action: `VIOLATION_ISSUED violation_id=${violationId} plate=${normalizedPlate}`,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: "Penalty notice recorded.",
      violation_id: violationId,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to record violation." });
  }
}

async function disputeViolation(req, res) {
  const violationId = parsePositiveInt(req.body?.violation_id);
  const disputeReason = req.body?.dispute_reason;

  if (!violationId || typeof disputeReason !== "string" || !disputeReason.trim()) {
    return res.status(400).json({ success: false, message: "Valid Violation ID and dispute reason are required." });
  }

  try {
    const violation = await Violation.findOne({ violation_id: violationId });
    if (!violation) {
      return res.status(404).json({ success: false, message: "Violation notice not found." });
    }

    if (req.user.role === "CUSTOMER") {
      const customerId = req.user.customer_id || 0;
      const [vehicleMatch, bookingMatch] = await Promise.all([
        Vehicle.findOne({ vehicle_number: violation.vehicle_number, customer_id: customerId }).lean(),
        violation.booking_id
          ? Booking.findOne({ booking_id: violation.booking_id, customer_id: customerId }).lean()
          : null,
      ]);

      if (violation.customer_id !== customerId && !vehicleMatch && !bookingMatch) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: You cannot dispute another customer's violation notice.",
        });
      }
    }

    violation.penalty_status = "DISPUTED";
    violation.dispute_reason = disputeReason.trim();
    await violation.save();

    return res.status(200).json({ success: true, message: "Dispute submitted for manager review." });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to submit dispute." });
  }
}

async function getAnalyticsSummary(req, res) {
  try {
    const [
      totalSlotsCount,
      occupiedSlotsCount,
      invoiceAgg,
      totalReservations,
      activeReservations,
      completedReservations,
    ] = await Promise.all([
      ParkingSlot.countDocuments(),
      ParkingSlot.countDocuments({ $or: [{ occupied: true }, { slot_status: "OCCUPIED" }] }),
      Invoice.aggregate([
        {
          $group: {
            _id: null,
            total_revenue: { $sum: "$total_amount" },
            total_invoices: { $sum: 1 },
          },
        },
      ]),
      Booking.countDocuments(),
      Booking.countDocuments({ booking_status: "ACTIVE" }),
      Booking.countDocuments({ booking_status: "COMPLETED" }),
    ]);

    const totalSlots = totalSlotsCount || 12;
    const occupancyRate = totalSlots > 0 ? ((occupiedSlotsCount / totalSlots) * 100).toFixed(1) : "0.0";
    const totalRevenue = invoiceAgg[0]?.total_revenue || 0;
    const totalInvoices = invoiceAgg[0]?.total_invoices || 0;

    return res.status(200).json({
      success: true,
      data: {
        total_slots: totalSlots,
        occupied_slots: occupiedSlotsCount,
        available_slots: Math.max(0, totalSlots - occupiedSlotsCount),
        occupancy_rate: `${occupancyRate}%`,
        total_revenue: totalRevenue,
        total_invoices: totalInvoices,
        reservations: {
          total_reservations: totalReservations,
          active_reservations: activeReservations,
          completed_reservations: completedReservations,
        },
      },
    });
  } catch (err) {
    console.error("Analytics error:", err.message);
    return res.status(500).json({ success: false, message: "Failed to generate analytics summary." });
  }
}

module.exports = {
  getQrCode,
  verifyEntry,
  verifyExit,
  processPayment,
  getInvoices,
  getPricing,
  createPricing,
  getQueue,
  joinQueue,
  removeQueueMember,
  getValetTasks,
  requestValetRetrieval,
  getViolations,
  issueViolation,
  disputeViolation,
  getAnalyticsSummary,
};
