const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    user_id: { type: Number, required: true, unique: true, index: true },
    full_name: { type: String, required: true, trim: true, maxlength: 150 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 150 },
    phone_number: { type: String, default: null },
    password_hash: { type: String, required: true },
    role: {
      type: String,
      required: true,
      enum: ["CUSTOMER", "PARKING_OPERATOR", "BRANCH_MANAGER", "SUPER_ADMINISTRATOR"],
      default: "CUSTOMER",
    },
    account_status: {
      type: String,
      required: true,
      enum: ["ACTIVE", "INACTIVE", "SUSPENDED"],
      default: "ACTIVE",
    },
    // Customer profile fields (only populated for CUSTOMER accounts)
    customer_id: { type: Number },
    address: { type: String, default: null, maxlength: 500 },
    driving_license_number: { type: String, maxlength: 100 },
    loyalty_points: { type: Number, default: 0 },
    // Staff / operator assignment fields (only populated for staff accounts)
    location_id: { type: Number, default: null },
    employee_code: { type: String },
    shift: { type: String, default: null },
    employment_status: { type: String, default: null },
    last_login: { type: Date, default: null },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
    versionKey: false,
  }
);

userSchema.index(
  { customer_id: 1 },
  { unique: true, partialFilterExpression: { customer_id: { $type: "number" } } }
);
userSchema.index(
  { driving_license_number: 1 },
  { unique: true, partialFilterExpression: { driving_license_number: { $type: "string" } } }
);
userSchema.index(
  { employee_code: 1 },
  { unique: true, partialFilterExpression: { employee_code: { $type: "string" } } }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

module.exports = User;
