const chatService = require("../services/chat.service");
const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("../utils/serializeId.utils");
const getConversationContext = require("../services/conversation-context.service");
const { getInstructionsForChat } = require("../services/instructions.service");
const aiChatService = require("../services/ai-chat.service");
const {
  getChatAiState,
  setChatAiMode,
} = require("../services/chat-ai-state.service");

const CHAT_ID_PATTERN = /^[^@\s]+@[^@\s]+$/;
const AI_MODES = new Set(["MY_REPLY", "AI_RESPONSE", "AI_SUGGESTION"]);

const validChatId = (chatId) => CHAT_ID_PATTERN.test(chatId);

const getChats = async (req, res) => {
  try {
    const chats = await chatService.getChats();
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

const updateAiMode = (req, res) => {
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
    const state = setChatAiMode(chatId, mode);
    req.app.get("io").emit("chat-ai-state", { chatId, ...state });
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

  if (getChatAiState(chatId).mode === "AI_RESPONSE") {
    return res.status(409).json({
      success: false,
      message: "Switch to My reply or AI-suggestion to send a message.",
    });
  }

  try {
    const message = await whatsappClient.sendMessage(chatId, body);
    return res.status(200).json({
      success: true,
      message: {
        id: serializeId(message.id),
        body: message.body || body,
        type: message.type || "chat",
        timestamp: message.timestamp ?? Math.floor(Date.now() / 1000),
        fromMe: true,
        hasMedia: Boolean(message.hasMedia),
      },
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

  if (getChatAiState(chatId).mode !== "AI_SUGGESTION") {
    return res.status(409).json({
      success: false,
      message: "Switch to AI-suggestion mode before requesting a suggestion.",
    });
  }

  try {
    const conversation = await getConversationContext(chatId);
    const { aiInstructions, contactSettings } =
      await getInstructionsForChat(chatId);
    const suggestion = await aiChatService.generateSuggestion(
      conversation,
      aiInstructions,
      contactSettings,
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
