const bcrypt = require("bcrypt");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { User, getNextSequence } = require("../models");
const { writeAuditLog } = require("../utils/auditLogger");

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }
  return process.env.JWT_SECRET;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// Register a new customer and persist an audit record.
async function register(req, res) {
  const body = req.body || {};
  const { full_name, email, password, address, driving_license_number } = body;

  if (
    !isNonEmptyString(full_name) ||
    !isNonEmptyString(email) ||
    typeof password !== "string" ||
    !isNonEmptyString(address) ||
    !isNonEmptyString(driving_license_number)
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Full name, email, password, address and driving license number are required.",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid email address.",
    });
  }

  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters and no more than 72 bytes.",
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const userId = await getNextSequence("user_id");
    const customerId = await getNextSequence("customer_id");

    await User.create({
      user_id: userId,
      customer_id: customerId,
      full_name: full_name.trim(),
      email: normalizedEmail,
      password_hash: passwordHash,
      role: "CUSTOMER",
      account_status: "ACTIVE",
      address: address.trim(),
      driving_license_number: driving_license_number.trim(),
      loyalty_points: 0,
    });

    await writeAuditLog({
      userId,
      actorName: full_name.trim(),
      actorEmail: normalizedEmail,
      moduleName: "AUTH",
      action: "CUSTOMER_REGISTERED",
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: "Customer registered successfully.",
      user: {
        user_id: userId,
        customer_id: customerId,
        full_name: full_name.trim(),
        email: normalizedEmail,
        role: "CUSTOMER",
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicateKey = Object.keys(error.keyPattern || {})[0] || "";
      if (duplicateKey.includes("driving_license")) {
        return res.status(409).json({
          success: false,
          message: "Driving license number is already registered.",
        });
      }
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    console.error("Registration error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to register customer.",
    });
  }
}

// Authenticate a user, audit successful login, and issue a JWT.
async function login(req, res) {
  const body = req.body || {};
  const { email, password } = body;

  if (
    !isNonEmptyString(email) ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required.",
    });
  }

  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is not configured.");
    return res.status(500).json({
      success: false,
      message: "Authentication service is not configured.",
    });
  }

  try {
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.account_status !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: "This account is not active.",
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    user.last_login = new Date();
    await user.save();

    await writeAuditLog({
      userId: user.user_id,
      actorName: user.full_name,
      actorEmail: user.email,
      moduleName: "AUTH",
      action: "LOGIN_SUCCESS",
      ipAddress: req.ip,
    });

    const token = jwt.sign({ role: user.role }, getJwtSecret(), {
      subject: String(user.user_id),
      expiresIn: process.env.JWT_EXPIRES_IN || "1h",
      algorithm: "HS256",
    });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login or login-audit operation failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to log in.",
    });
  }
}

// Authenticate with Google ID token, provision customer if first time, and issue JWT.
async function googleLogin(req, res) {
  const { credential } = req.body || {};

  if (!isNonEmptyString(credential)) {
    return res.status(400).json({
      success: false,
      message: "Google credential token is required.",
    });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.status(500).json({
      success: false,
      message: "GOOGLE_CLIENT_ID is not configured on the backend.",
    });
  }

  let payload;
  try {
    const { OAuth2Client } = require("google-auth-library");
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch (verifyError) {
    console.error("Google token verification failed:", verifyError.message);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired Google credential.",
    });
  }

  const googleEmail = (payload.email || "").trim().toLowerCase();
  const googleName = payload.name || "Google User";

  if (!googleEmail) {
    return res.status(400).json({
      success: false,
      message: "Google account does not provide an email address.",
    });
  }

  try {
    let user = await User.findOne({ email: googleEmail });

    if (user) {
      if (user.account_status !== "ACTIVE") {
        return res.status(403).json({
          success: false,
          message: "This account is not active.",
        });
      }
      user.last_login = new Date();
      await user.save();
    } else {
      const randomSecret = crypto.randomBytes(32).toString("hex");
      const passwordHash = await bcrypt.hash(randomSecret, 12);
      const userId = await getNextSequence("user_id");
      const customerId = await getNextSequence("customer_id");

      user = await User.create({
        user_id: userId,
        customer_id: customerId,
        full_name: googleName.trim(),
        email: googleEmail,
        password_hash: passwordHash,
        role: "CUSTOMER",
        account_status: "ACTIVE",
        address: "Google OAuth User",
        loyalty_points: 0,
        last_login: new Date(),
      });

      await writeAuditLog({
        userId: user.user_id,
        actorName: user.full_name,
        actorEmail: user.email,
        moduleName: "AUTH",
        action: "CUSTOMER_REGISTERED_GOOGLE",
        ipAddress: req.ip,
      });
    }

    await writeAuditLog({
      userId: user.user_id,
      actorName: user.full_name,
      actorEmail: user.email,
      moduleName: "AUTH",
      action: "LOGIN_SUCCESS_GOOGLE",
      ipAddress: req.ip,
    });

    const token = jwt.sign({ role: user.role }, getJwtSecret(), {
      subject: String(user.user_id),
      expiresIn: process.env.JWT_EXPIRES_IN || "1h",
      algorithm: "HS256",
    });

    return res.status(200).json({
      success: true,
      message: "Google authentication successful.",
      token,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Google authentication failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to authenticate with Google.",
    });
  }
}

// Return the profile already resolved by authentication middleware.
function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: {
      user_id: req.user.user_id,
      full_name: req.user.full_name,
      email: req.user.email,
      role: req.user.role,
    },
  });
}

module.exports = {
  register,
  login,
  googleLogin,
  getMe,
};
