const express = require("express");
const messageController = require("../controllers/message.controller");
const { requireAuth } = require("../middlewares/auth.middleware");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router.get(
  "/:chatId/messages",
  requireAuth,
  requireWhatsAppConnected,
  messageController.getChatMessages,
);

module.exports = router;
