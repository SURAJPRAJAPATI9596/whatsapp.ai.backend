const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("./../utils/serializeId.utils");

const getChatMessages = async (chatId, limit) => {
  const chat = await whatsappClient.getChatById(chatId);

  if (!chat) {
    const error = new Error("Chat not found");
    error.statusCode = 404;
    throw error;
  }

  const messages = await chat.fetchMessages({ limit });

  return messages.map((message) => ({
    id: serializeId(message.id),
    body: message.body || "",
    type: message.type || null,
    timestamp: message.timestamp ?? null,
    sender: message.author || message.from || null,
    recipient: message.to || null,
    fromMe: Boolean(message.fromMe),
    hasMedia: Boolean(message.hasMedia),
  }));
};

module.exports = { getChatMessages };
