const mongoose = require("mongoose");
const path = require("path");

require("dotenv").config({
  path: path.resolve(__dirname, "../../.env"),
});

let connectionPromise = null;

/**
 * Connect to MongoDB via Mongoose using MONGODB_URI.
 */
async function connectDb() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    if (process.env.NODE_ENV === "test" || process.env.CI) {
      console.warn(
        "⚠️ MONGODB_URI is missing; running in test/CI mode without an active DB connection."
      );
      return null;
    }
    throw new Error(
      "MONGODB_URI is missing from backend/.env. Database connection aborted."
    );
  }

  connectionPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 5000,
    })
    .then((conn) => {
      console.log(`✅ MongoDB connected: ${conn.connection.name}`);
      return conn.connection;
    })
    .catch((error) => {
      connectionPromise = null;
      console.error("❌ MongoDB connection error:", error.message);
      throw error;
    });

  return connectionPromise;
}

/**
 * Gracefully close the Mongoose connection.
 */
async function disconnectDb() {
  connectionPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Return true when Mongoose has an active connection.
 */
function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

module.exports = {
  mongoose,
  connectDb,
  disconnectDb,
  isDbConnected,
};
