const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("../utils/serializeId.utils");

const getConversationContext = async (chatId, latestMessage) => {
  const chat = await whatsappClient.getChatById(chatId);

  if (!chat) {
    const error = new Error("Chat not found");
    error.statusCode = 404;
    throw error;
  }

  const messages = await chat.fetchMessages({ limit: 20 });
  const latestId = serializeId(latestMessage?.id);
  const hasLatest = latestId && messages.some(
    (message) => serializeId(message.id) === latestId,
  );
  const conversation = hasLatest || !latestMessage
    ? messages
    : [...messages, latestMessage];

  return [...conversation]
    .sort((first, second) => Number(first.timestamp || 0) - Number(second.timestamp || 0))
    .map((message) => {
      const speaker = message.fromMe
        ? "Suraj"
        : message.author || message.from || chat.name || "Contact";
      const text = message.body || (message.hasMedia ? "[media message]" : "");
      return text ? `${speaker}: ${text}` : "";
    })
    .filter(Boolean)
    .join("\n");
};

module.exports = getConversationContext;
