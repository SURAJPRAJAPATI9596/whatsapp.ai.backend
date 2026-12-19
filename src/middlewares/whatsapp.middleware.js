const { getConnectionStatus } = require("../whatsapp/whatsapp.connections");

const requireWhatsAppConnected = (req, res, next) => {
  const status = getConnectionStatus();

  if (status !== "CONNECTED") {
    return res.status(503).json({
      success: false,
      message: "WhatsApp is not connected error from backend",
      status,
    });
  }

  return next();
};

module.exports = requireWhatsAppConnected;
