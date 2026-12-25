const express = require("express");
const {
  initializeWhatsApp,
  logoutWhatsApp,
  whatsappManager,
} = require("../whatsapp/whatsapp.connections");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");
const { requireAuth } = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(requireAuth);

router.get("/status", async (req, res, next) => {
  try {
    const { status, error } = await whatsappManager.getState(req.user.id);
    return res.status(200).json({
      success: true,
      status,
      error,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/connect", async (req, res, next) => {
  try {
    await initializeWhatsApp(req.user.id);
    const { status, error } = await whatsappManager.getState(req.user.id);
    return res.status(202).json({ success: true, status, error });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        status: error.connectionStatus,
      });
    }
    return next(error);
  }
});

router.post("/logout", requireWhatsAppConnected, async (req, res, next) => {
  try {
    await logoutWhatsApp(req.user.id);
    return res.status(200).json({
      success: true,
      status: (await whatsappManager.getState(req.user.id)).status,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        status: error.connectionStatus,
      });
    }
    return next(error);
  }
});

module.exports = router;
