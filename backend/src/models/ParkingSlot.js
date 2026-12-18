const mongoose = require("mongoose");

const parkingSlotSchema = new mongoose.Schema(
  {
    slot_id: { type: Number, required: true, unique: true, index: true },
    location_id: { type: Number, required: true, index: true },
    layout_name: { type: String, default: "Main Layout" },
    floor_level: { type: String, default: "L1" },
    category_name: {
      type: String,
      enum: ["STANDARD", "COMPACT", "EV_CHARGING", "ACCESSIBLE"],
      default: "STANDARD",
    },
    slot_number: { type: String, required: true, trim: true },
    is_active: { type: Boolean, default: true },
    slot_status: {
      type: String,
      enum: ["AVAILABLE", "RESERVED", "OCCUPIED", "MAINTENANCE"],
      default: "AVAILABLE",
    },
    occupied: { type: Boolean, default: false },
  },
  { versionKey: false }
);

parkingSlotSchema.index({ location_id: 1, slot_number: 1 }, { unique: true });

const ParkingSlot =
  mongoose.models.ParkingSlot || mongoose.model("ParkingSlot", parkingSlotSchema);

module.exports = ParkingSlot;
