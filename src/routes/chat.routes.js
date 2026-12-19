const express = require("express");
const chatController = require("../controllers/chat.controller");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router.get("/", requireWhatsAppConnected, chatController.getChats);

module.exports = router;
