const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("./../utils/serializeId.utils");
const { getChatAiState } = require("./chat-ai-state.service");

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

  return chats.map((chat) => {
    const id = serializeId(chat.id);
    const aiState = getChatAiState(id);

    return {
      id,
      name: chat.name || null,
      isGroup: Boolean(chat.isGroup),
      unreadCount: Number(chat.unreadCount) || 0,
      lastMessage: serializeLastMessage(chat.lastMessage),
      timestamp: chat.timestamp ?? chat.lastMessage?.timestamp ?? null,
      archived: Boolean(chat.archived),
      pinned: Boolean(chat.pinned),
      muted: Boolean(chat.isMuted),
      aiMode: aiState.mode,
      aiHandoff: aiState.handoff,
    };
  });
};

module.exports = { getChats };
