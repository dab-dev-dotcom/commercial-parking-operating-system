const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    booking_id: { type: Number, required: true, unique: true, index: true },
    customer_id: { type: Number, required: true, index: true },
    vehicle_id: { type: Number, required: true },
    slot_id: { type: Number, required: true, index: true },
    location_id: { type: Number, required: true, index: true },
    booking_date: { type: Date, default: Date.now },
    reservation_time: { type: Date, default: Date.now },
    expected_entry_time: { type: String, required: true },
    expected_exit_time: { type: String, required: true },
    booking_status: {
      type: String,
      required: true,
      enum: ["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "CANCELLED"],
      default: "PENDING",
      index: true,
    },
    booking_source: {
      type: String,
      enum: ["ONLINE", "WALK_IN"],
      default: "ONLINE",
    },
  },
  { versionKey: false }
);

bookingSchema.index({ slot_id: 1, booking_status: 1, expected_entry_time: 1, expected_exit_time: 1 });

const Booking = mongoose.models.Booking || mongoose.model("Booking", bookingSchema);

module.exports = Booking;
