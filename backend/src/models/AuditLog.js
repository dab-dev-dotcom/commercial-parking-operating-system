const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    audit_id: { type: Number, required: true, unique: true, index: true },
    user_id: { type: Number, required: true, index: true },
    actor_name: { type: String, default: null },
    actor_email: { type: String, default: null },
    module_name: { type: String, required: true, maxlength: 100 },
    action: { type: String, required: true, maxlength: 100 },
    ip_address: { type: String, default: null, maxlength: 45 },
    action_timestamp: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false }
);

const AuditLog = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);

module.exports = AuditLog;
