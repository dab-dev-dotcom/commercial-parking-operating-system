const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema(
  {
    vehicle_id: { type: Number, required: true, unique: true, index: true },
    customer_id: { type: Number, required: true, index: true },
    vehicle_number: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 30 },
    vehicle_type: { type: String, required: true, default: "FOUR_WHEELER", maxlength: 40 },
    manufacturer: { type: String, default: null, maxlength: 100 },
    model: { type: String, default: null, maxlength: 100 },
    color: { type: String, default: null, maxlength: 40 },
  },
  { versionKey: false }
);

const Vehicle = mongoose.models.Vehicle || mongoose.model("Vehicle", vehicleSchema);

module.exports = Vehicle;
