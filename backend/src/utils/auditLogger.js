const { AuditLog, User, getNextSequence } = require("../models");

/**
 * Persist an immutable security/activity audit log entry in MongoDB.
 */
async function writeAuditLog({
  userId,
  actorName = null,
  actorEmail = null,
  moduleName,
  action,
  ipAddress,
}) {
  if (!Number.isSafeInteger(Number(userId)) || Number(userId) <= 0) {
    throw new Error("A valid audit actor user ID is required.");
  }

  if (
    typeof moduleName !== "string" ||
    !moduleName.trim() ||
    moduleName.length > 100
  ) {
    throw new Error("Invalid audit module name.");
  }

  if (
    typeof action !== "string" ||
    !action.trim() ||
    action.length > 100
  ) {
    throw new Error("Invalid audit action.");
  }

  const numericUserId = Number(userId);
  let resolvedName = actorName;
  let resolvedEmail = actorEmail;

  if (!resolvedName || !resolvedEmail) {
    const actor = await User.findOne({ user_id: numericUserId })
      .select("full_name email")
      .lean();
    if (actor) {
      resolvedName = resolvedName || actor.full_name;
      resolvedEmail = resolvedEmail || actor.email;
    }
  }

  const ip = typeof ipAddress === "string" ? ipAddress.slice(0, 45) : null;
  const auditId = await getNextSequence("audit_id");

  return AuditLog.create({
    audit_id: auditId,
    user_id: numericUserId,
    actor_name: resolvedName,
    actor_email: resolvedEmail,
    module_name: moduleName.trim(),
    action: action.trim(),
    ip_address: ip,
    action_timestamp: new Date(),
  });
}

module.exports = { writeAuditLog };
