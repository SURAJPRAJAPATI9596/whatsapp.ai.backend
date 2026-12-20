const express = require("express");
const chatController = require("../controllers/chat.controller");
const aiPreviewController = require("../controllers/ai-preview.controller");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router.get("/", requireWhatsAppConnected, chatController.getChats);
router.post(
  "/preview",
  requireWhatsAppConnected,
  aiPreviewController.generatePreview,
);
router.patch(
  "/:chatId/ai-mode",
  requireWhatsAppConnected,
  chatController.updateAiMode,
);
router.post(
  "/:chatId/messages",
  requireWhatsAppConnected,
  chatController.sendMessage,
);
router.post(
  "/:chatId/suggestions",
  requireWhatsAppConnected,
  chatController.suggestReply,
);

module.exports = router;
