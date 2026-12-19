const express = require("express");
const messageController = require("../controllers/message.controller");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router.get(
  "/:chatId/messages",
  requireWhatsAppConnected,
  messageController.getChatMessages,
);

module.exports = router;
