const messageService = require("../services/message.service");

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const CHAT_ID_PATTERN = /^[^@\s]+@[^@\s]+$/;

const getChatMessages = async (req, res) => {
  const { chatId } = req.params;

  if (!CHAT_ID_PATTERN.test(chatId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid chat ID",
    });
  }

  let limit = DEFAULT_LIMIT;
  if (req.query.limit !== undefined) {
    const rawLimit = req.query.limit;
    if (typeof rawLimit !== "string" || !/^\d+$/.test(rawLimit)) {
      return res.status(400).json({
        success: false,
        message: "Limit must be a positive integer",
      });
    }

    const requestedLimit = Number(rawLimit);
    if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
      return res.status(400).json({
        success: false,
        message: "Limit must be a positive integer",
      });
    }

    limit = Math.min(requestedLimit, MAX_LIMIT);
  }

  try {
    const { chat, messages } = await messageService.getChatMessages(
      req.user.id,
      chatId,
      limit,
    );
    return res.status(200).json({
      success: true,
      message: "Messages fetched successfully",
      chat,
      count: messages.length,
      messages,
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    console.error(`Failed to fetch messages for chat ${chatId}:`, error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch chat messages",
    });
  }
};

module.exports = { getChatMessages };
