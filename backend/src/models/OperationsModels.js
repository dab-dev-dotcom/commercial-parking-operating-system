const mongoose = require("mongoose");

const qrVerificationSchema = new mongoose.Schema(
  {
    qr_id: { type: Number, required: true, unique: true, index: true },
    booking_id: { type: Number, required: true, unique: true, index: true },
    qr_code: { type: String, required: true },
    otp: { type: String, required: true, index: true },
    generated_at: { type: Date, default: Date.now },
    expiry_time: { type: Date, required: true },
    verification_status: { type: String, enum: ["PENDING", "VERIFIED", "EXPIRED"], default: "PENDING" },
  },
  { versionKey: false }
);

const parkingSessionSchema = new mongoose.Schema(
  {
    session_id: { type: Number, required: true, unique: true, index: true },
    booking_id: { type: Number, required: true, index: true },
    check_in_time: { type: Date, default: null },
    check_out_time: { type: Date, default: null },
    parking_duration: { type: Number, default: null },
    session_status: { type: String, enum: ["PENDING", "ACTIVE", "COMPLETED"], default: "PENDING" },
  },
  { versionKey: false }
);

const paymentSchema = new mongoose.Schema(
  {
    payment_id: { type: Number, required: true, unique: true, index: true },
    booking_id: { type: Number, required: true, index: true },
    amount: { type: Number, required: true },
    tax: { type: Number, default: 0 },
    payment_method: { type: String, required: true },
    transaction_reference: { type: String, unique: true, sparse: true },
    payment_status: { type: String, default: "COMPLETED" },
    payment_date: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoice_id: { type: Number, required: true, unique: true, index: true },
    booking_id: { type: Number, required: true, index: true },
    payment_id: { type: Number, required: true },
    invoice_number: { type: String, required: true, unique: true },
    subtotal: { type: Number, required: true },
    tax: { type: Number, default: 0 },
    total_amount: { type: Number, required: true },
    generated_date: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

const pricingPolicySchema = new mongoose.Schema(
  {
    pricing_policy_id: { type: Number, required: true, unique: true, index: true },
    location_id: { type: Number, required: true, index: true },
    vehicle_type: { type: String, required: true },
    hourly_rate: { type: Number, required: true },
    daily_rate: { type: Number, required: true },
    effective_from: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

const virtualQueueSchema = new mongoose.Schema(
  {
    queue_id: { type: Number, required: true, unique: true, index: true },
    customer_id: { type: Number, required: true, index: true },
    user_id: { type: Number, required: true },
    location_id: { type: Number, default: 1 },
    queue_number: { type: Number, required: true },
    queue_status: { type: String, enum: ["WAITING", "NOTIFIED", "REMOVED", "ALLOCATED"], default: "WAITING" },
    joined_at: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

const valetTaskSchema = new mongoose.Schema(
  {
    valet_id: { type: Number, required: true, unique: true, index: true },
    booking_id: { type: Number, required: true, index: true },
    customer_id: { type: Number, required: true, index: true },
    vehicle_id: { type: Number, required: true },
    valet_staff_name: { type: String, required: true },
    key_tag_number: { type: String, required: true },
    valet_status: { type: String, default: "PARKED" },
    retrieval_requested: { type: Boolean, default: false },
    requested_at: { type: Date, default: null },
    completed_at: { type: Date, default: null },
  },
  { versionKey: false }
);

const violationSchema = new mongoose.Schema(
  {
    violation_id: { type: Number, required: true, unique: true, index: true },
    booking_id: { type: Number, default: null },
    customer_id: { type: Number, default: null },
    vehicle_number: { type: String, required: true, uppercase: true, trim: true },
    violation_type: { type: String, required: true },
    fine_amount: { type: Number, required: true },
    penalty_status: { type: String, enum: ["ISSUED", "DISPUTED", "PAID", "DISMISSED"], default: "ISSUED" },
    dispute_reason: { type: String, default: null },
    issued_at: { type: Date, default: Date.now },
    resolved_at: { type: Date, default: null },
  },
  { versionKey: false }
);

module.exports = {
  QrVerification: mongoose.models.QrVerification || mongoose.model("QrVerification", qrVerificationSchema),
  ParkingSession: mongoose.models.ParkingSession || mongoose.model("ParkingSession", parkingSessionSchema),
  Payment: mongoose.models.Payment || mongoose.model("Payment", paymentSchema),
  Invoice: mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema),
  PricingPolicy: mongoose.models.PricingPolicy || mongoose.model("PricingPolicy", pricingPolicySchema),
  VirtualQueue: mongoose.models.VirtualQueue || mongoose.model("VirtualQueue", virtualQueueSchema),
  ValetTask: mongoose.models.ValetTask || mongoose.model("ValetTask", valetTaskSchema),
  Violation: mongoose.models.Violation || mongoose.model("Violation", violationSchema),
};
