const express = require("express");
const {
  getConnectionError,
  getConnectionStatus,
  initializeWhatsApp,
  logoutWhatsApp,
} = require("../whatsapp/whatsapp.connections");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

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

router.post("/logout", requireWhatsAppConnected, async (req, res) => {
  const io = req.app.get("io");

  if (!io) {
    return res.status(500).json({
      success: false,
      message: "WhatsApp connection service is unavailable.",
    });
  }

  try {
    await logoutWhatsApp(io);
    return res.status(200).json({
      success: true,
      status: getConnectionStatus(),
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        message: error.message,
        status: getConnectionStatus(),
      });
    }

    console.error("WhatsApp logout failed:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to log out from WhatsApp.",
    });
  }
});

module.exports = router;
