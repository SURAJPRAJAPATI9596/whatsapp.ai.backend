const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("../utils/serializeId.utils");

const messageTimestamp = (message) => {
  const timestamp = Number(message?.timestamp);
  return Number.isFinite(timestamp) ? timestamp : 0;
};

const messageText = (message) => {
  const body = typeof message?.body === "string" ? message.body : "";
  return body || (message?.hasMedia === true ? "[media message]" : "");
};

const getConversationContext = async (chatId, latestMessage) => {
  const chat = await whatsappClient.getChatById(chatId);

  if (!chat) {
    const error = new Error("Chat not found");
    error.statusCode = 404;
    throw error;
  }

  const fetchedMessages = await chat.fetchMessages({ limit: 20 });
  const messages = Array.isArray(fetchedMessages) ? fetchedMessages : [];
  const latestId = serializeId(latestMessage?.id);
  const hasLatest =
    latestId &&
    messages.some((message) => serializeId(message?.id) === latestId);
  const conversation = hasLatest || !latestMessage
    ? messages
    : [...messages, latestMessage];

  return [...conversation]
    .sort((first, second) => messageTimestamp(first) - messageTimestamp(second))
    .map((message) => {
      const speaker = message.fromMe
        ? "Account owner"
        : message.author || message.from || chat.name || "Contact";
      const body = messageText(message);
      return body ? `${speaker}: ${body}` : "";
    })
    .filter(Boolean)
    .join("\n");
};

module.exports = getConversationContext;
