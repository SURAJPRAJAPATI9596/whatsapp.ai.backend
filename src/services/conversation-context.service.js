const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("../utils/serializeId.utils");
const { createContactNameResolver } = require("./contact-name.service");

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

  const isGroup = Boolean(chat.isGroup || chatId.endsWith("@g.us"));
  const resolveContactName = createContactNameResolver();
  const chatName =
    (typeof chat.name === "string" && chat.name.trim()) ||
    (!isGroup && (await resolveContactName(chatId))) ||
    (isGroup ? "WhatsApp group" : "Unknown contact");

  const fetchedMessages = await chat.fetchMessages({ limit: 20 });
  const messages = Array.isArray(fetchedMessages) ? fetchedMessages : [];
  const latestId = serializeId(latestMessage?.id);
  const hasLatest =
    latestId &&
    messages.some((message) => serializeId(message?.id) === latestId);
  const conversation = hasLatest || !latestMessage
    ? messages
    : [...messages, latestMessage];

  const transcript = (
    await Promise.all(
      [...conversation]
        .sort(
          (first, second) =>
            messageTimestamp(first) - messageTimestamp(second),
        )
        .map(async (message) => {
          let speaker = "Account owner";
          if (!message.fromMe) {
            speaker = isGroup
              ? (await resolveContactName(message.author || message.from)) ||
                "Group participant"
              : chatName;
          }

          const body = messageText(message);
          return body ? `${speaker}: ${body}` : "";
        }),
    )
  )
    .filter(Boolean)
    .join("\n");

  const chatDescription = isGroup
    ? `WhatsApp group name: ${chatName}.`
    : `You are chatting with ${chatName}.`;

  return `${chatDescription}\nConversation transcript:\n${transcript}`;
};

module.exports = getConversationContext;
