const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("./../utils/serializeId.utils");

const serializeLastMessage = (message) => {
  if (!message) {
    return null;
  }

  return {
    id: serializeId(message.id),
    body: message.body || "",
    type: message.type || null,
    timestamp: message.timestamp ?? null,
  };
};

const getChats = async () => {
  const chats = await whatsappClient.getChats();

  return chats.map((chat) => ({
    id: serializeId(chat.id),
    name: chat.name || null,
    isGroup: Boolean(chat.isGroup),
    unreadCount: Number(chat.unreadCount) || 0,
    lastMessage: serializeLastMessage(chat.lastMessage),
    timestamp: chat.timestamp ?? chat.lastMessage?.timestamp ?? null,
    archived: Boolean(chat.archived),
    pinned: Boolean(chat.pinned),
    muted: Boolean(chat.isMuted),
  }));
};

module.exports = { getChats };
