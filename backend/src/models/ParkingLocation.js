const mongoose = require("mongoose");

const parkingLocationSchema = new mongoose.Schema(
  {
    location_id: { type: Number, required: true, unique: true, index: true },
    location_name: { type: String, required: true, trim: true, maxlength: 150 },
    address: { type: String, required: true, maxlength: 255 },
    city: { type: String, required: true, maxlength: 100 },
    total_capacity: { type: Number, default: 12 },
    operating_status: { type: String, default: "ACTIVE" },
  },
  { versionKey: false }
);

const ParkingLocation =
  mongoose.models.ParkingLocation || mongoose.model("ParkingLocation", parkingLocationSchema);

module.exports = ParkingLocation;
