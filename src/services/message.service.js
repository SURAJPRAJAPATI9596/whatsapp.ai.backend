const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("./../utils/serializeId.utils");
const { createContactNameResolver } = require("./contact-name.service");

const getChatMessages = async (chatId, limit) => {
  const chat = await whatsappClient.getChatById(chatId);

  if (!chat) {
    const error = new Error("Chat not found");
    error.statusCode = 404;
    throw error;
  }

  const messages = await chat.fetchMessages({ limit });
  const resolveContactName = createContactNameResolver();
  const isGroup = Boolean(chat.isGroup || chatId.endsWith("@g.us"));
  const chatName =
    (typeof chat.name === "string" && chat.name.trim()) ||
    (await resolveContactName(chatId));

  return Promise.all(
    messages.map(async (message) => ({
      id: serializeId(message.id),
      body: message.body || "",
      type: message.type || null,
      timestamp: message.timestamp ?? null,
      sender: message.author || message.from || null,
      senderName: message.fromMe
        ? "You"
        : isGroup
          ? await resolveContactName(message.author || message.from)
          : chatName ||
            (await resolveContactName(message.author || message.from)),
      recipient: message.to || null,
      fromMe: Boolean(message.fromMe),
      hasMedia: Boolean(message.hasMedia),
    })),
  );
};

module.exports = { getChatMessages };
