const express = require("express");
const {
  getConnectionError,
  getConnectionStatus,
  initializeWhatsApp,
} = require("../whatsapp/whatsapp.connections");

const router = express.Router();

router.get("/status", (req, res) => {
  return res.status(200).json({
    success: true,
    status: getConnectionStatus(),
    error: getConnectionError(),
  });
});

router.post("/connect", (req, res) => {
  const io = req.app.get("io");

  if (!io) {
    return res.status(500).json({
      success: false,
      message: "WhatsApp connection service is unavailable.",
    });
  }

  initializeWhatsApp(io).catch((error) => {
    console.error("WhatsApp retry initialization failed:", error);
  });

  return res.status(202).json({
    success: true,
    status: getConnectionStatus(),
    error: getConnectionError(),
  });
});

module.exports = router;
