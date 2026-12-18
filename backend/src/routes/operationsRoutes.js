const express = require("express");
const { authenticateToken, requireRole } = require("../middleware/authMiddleware");
const {
  getQrCode,
  verifyEntry,
  verifyExit,
  processPayment,
  getInvoices,
  getPricing,
  createPricing,
  getQueue,
  joinQueue,
  removeQueueMember,
  getValetTasks,
  requestValetRetrieval,
  getViolations,
  issueViolation,
  disputeViolation,
  getAnalyticsSummary,
} = require("../controllers/operationsController");

const router = express.Router();
router.use(authenticateToken);

// Module 3.3: QR Code & Entry Management
router.get("/qr/:bookingId", getQrCode);
router.post(
  "/entry/verify",
  requireRole(["PARKING_OPERATOR", "BRANCH_MANAGER", "SUPER_ADMINISTRATOR"]),
  verifyEntry
);
router.post(
  "/exit/verify",
  requireRole(["PARKING_OPERATOR", "BRANCH_MANAGER", "SUPER_ADMINISTRATOR"]),
  verifyExit
);

// Module 3.4: Payment & Invoice Management
router.post("/payments/process", processPayment);
router.get("/invoices/booking/:bookingId", getInvoices);

// Module 3.5: Parking Management & Pricing
router.get("/pricing", getPricing);
router.post(
  "/pricing",
  requireRole(["BRANCH_MANAGER", "SUPER_ADMINISTRATOR"]),
  createPricing
);

// Module 3.6: Virtual Queue Management
router.get("/queue", getQueue);
router.post("/queue/join", joinQueue);
router.delete("/queue/:queueId", removeQueueMember);

// Module 3.7: Digital Valet Management
router.get("/valet", getValetTasks);
router.post("/valet/request-retrieval", requestValetRetrieval);

// Module 3.8: Violations & Penalty Management
router.get("/violations", getViolations);
router.post(
  "/violations/issue",
  requireRole(["PARKING_OPERATOR", "BRANCH_MANAGER", "SUPER_ADMINISTRATOR"]),
  issueViolation
);
router.post("/violations/dispute", disputeViolation);

// Module 3.9: Reports & Analytics
router.get(
  "/analytics/summary",
  requireRole(["BRANCH_MANAGER", "SUPER_ADMINISTRATOR"]),
  getAnalyticsSummary
);

module.exports = router;
