const chatService = require("../services/chat.service");
const whatsappManager = require("../whatsapp/whatsapp.manager");
const {
  getChatAiState,
  setChatAiMode,
} = require("../services/chat-ai-state.service");

const CHAT_ID_PATTERN = /^[^@\s]+@[^@\s]+$/;
const AI_MODES = new Set(["MY_REPLY", "AI_RESPONSE", "AI_SUGGESTION"]);

const validChatId = (chatId) => CHAT_ID_PATTERN.test(chatId);

const getChats = async (req, res) => {
  try {
    const chats = await chatService.getChats(req.user.id);
    return res.status(200).json({
      success: true,
      message: "Chats fetched successfully",
      count: chats.length,
      chats,
    });
  } catch (error) {
    console.error("Failed to fetch WhatsApp chats:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch chats",
    });
  }
};

const updateAiMode = async (req, res) => {
  const { chatId } = req.params;
  const { mode } = req.body || {};

  if (!validChatId(chatId)) {
    return res.status(400).json({ success: false, message: "Invalid chat ID" });
  }

  if (!AI_MODES.has(mode)) {
    return res.status(400).json({
      success: false,
      message: "Mode must be MY_REPLY, AI_RESPONSE, or AI_SUGGESTION.",
    });
  }

  try {
    const state = await setChatAiMode(req.user.id, chatId, mode);
    req.app
      .get("io")
      .to(`user:${req.user.id}`)
      .emit("chat-ai-state", { chatId, ...state });
    return res.status(200).json({ success: true, chatId, ...state });
  } catch (error) {
    console.error(`Failed to update AI mode for chat ${chatId}:`, error);
    return res.status(500).json({
      success: false,
      message: "Failed to update AI mode.",
    });
  }
};

const sendMessage = async (req, res) => {
  const { chatId } = req.params;
  const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";

  if (!validChatId(chatId)) {
    return res.status(400).json({ success: false, message: "Invalid chat ID" });
  }

  if (!body || body.length > 4096) {
    return res.status(400).json({
      success: false,
      message: "Message must contain 1 to 4096 characters.",
    });
  }

  if ((await getChatAiState(req.user.id, chatId)).mode === "AI_RESPONSE") {
    return res.status(409).json({
      success: false,
      message: "Switch to My reply or AI-suggestion to send a message.",
    });
  }

  try {
    const message = await whatsappManager.execute(req.user.id, "messages.send", {
      chatId,
      body,
    });
    return res.status(200).json({
      success: true,
      message,
    });
  } catch (error) {
    console.error(`Failed to send WhatsApp message to ${chatId}:`, error);
    return res.status(500).json({
      success: false,
      message: "Failed to send WhatsApp message.",
    });
  }
};

const suggestReply = async (req, res) => {
  const { chatId } = req.params;

  if (!validChatId(chatId)) {
    return res.status(400).json({ success: false, message: "Invalid chat ID" });
  }

  if ((await getChatAiState(req.user.id, chatId)).mode !== "AI_SUGGESTION") {
    return res.status(409).json({
      success: false,
      message: "Switch to AI-suggestion mode before requesting a suggestion.",
    });
  }

  try {
    const suggestion = await whatsappManager.execute(
      req.user.id,
      "chat.suggest",
      { chatId },
    );
    return res.status(200).json({ success: true, suggestion });
  } catch (error) {
    console.error(`Failed to generate a reply suggestion for ${chatId}:`, error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate a reply suggestion.",
    });
  }
};

module.exports = {
  getChats,
  sendMessage,
  suggestReply,
  updateAiMode,
};
