const express = require("express");
const chatController = require("../controllers/chat.controller");
const aiPreviewController = require("../controllers/ai-preview.controller");
const { requireAuth } = require("../middlewares/auth.middleware");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router.get("/", requireAuth, requireWhatsAppConnected, chatController.getChats);
router.post(
  "/preview",
  requireAuth,
  aiPreviewController.generatePreview,
);
router.patch(
  "/:chatId/ai-mode",
  requireAuth,
  requireWhatsAppConnected,
  chatController.updateAiMode,
);
router.post(
  "/:chatId/messages",
  requireAuth,
  requireWhatsAppConnected,
  chatController.sendMessage,
);
router.post(
  "/:chatId/suggestions",
  requireAuth,
  requireWhatsAppConnected,
  chatController.suggestReply,
);

module.exports = router;
