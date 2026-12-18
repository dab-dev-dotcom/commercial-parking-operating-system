require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { mongoose, isDbConnected } = require("./config/db");

const bookingRoutes = require("./routes/bookingRoutes");
const authRoutes = require("./routes/authRoutes");
const auditRoutes = require("./routes/auditRoutes");
const operationsRoutes = require("./routes/operationsRoutes");

const app = express();

const frontendUrl = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.trim()
  : null;

app.use(
  cors({
    origin: frontendUrl
      ? frontendUrl.split(",").map((origin) => origin.trim())
      : true,
  })
);
app.use(express.json({ limit: "20kb" }));

app.use("/api/auth", authRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/audit-logs", auditRoutes);
app.use("/api/operations", operationsRoutes);

// Root info route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: frontendUrl
      ? `CPOS Backend API is running. Access the React frontend at ${frontendUrl}`
      : "CPOS Backend API is running.",
    frontendUrl,
    health: "/api/health",
    dbHealth: "/api/health/db",
  });
});

// Health-check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CPOS backend is running successfully!",
  });
});

app.get("/api/health/db", async (req, res) => {
  try {
    if (!isDbConnected()) {
      throw new Error("MongoDB is not connected.");
    }
    // listCollections requires valid DB authorization (unlike ping)
    await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();

    res.status(200).json({
      success: true,
      message: "Database connected successfully",
      database: mongoose.connection.name,
    });
  } catch (error) {
    console.error("Database connection failed:", error.message);
    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body.",
    });
  }

  console.error("Unhandled request error:", err.message);
  return res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
});

module.exports = app;
