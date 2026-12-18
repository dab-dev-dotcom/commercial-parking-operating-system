const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

const Counter = mongoose.models.Counter || mongoose.model("Counter", counterSchema);

/**
 * Atomically increment and return the next numeric ID for a collection.
 */
async function getNextSequence(name) {
  const doc = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );
  return doc.seq;
}

/**
 * Ensure a named sequence counter is at least `minSeq` (used after seeding).
 */
async function syncSequenceMin(name, minSeq) {
  await Counter.findOneAndUpdate(
    { _id: name },
    { $max: { seq: Number(minSeq) || 0 } },
    { upsert: true }
  );
}

module.exports = { Counter, getNextSequence, syncSequenceMin };
