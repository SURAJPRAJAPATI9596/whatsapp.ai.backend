const { whatsappManager } = require("../whatsapp/whatsapp.connections");

const requireWhatsAppConnected = async (req, res, next) => {
  try {
    const { status } = await whatsappManager.getState(req.user.id);

    if (status !== "CONNECTED") {
      return res.status(503).json({
        success: false,
        message: "Connect your WhatsApp account to continue.",
        status,
      });
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = requireWhatsAppConnected;
