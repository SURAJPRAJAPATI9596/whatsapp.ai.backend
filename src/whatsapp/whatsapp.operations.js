const { getChatAiState, setChatAiHandoff } = require("../services/chat-ai-state.service");
const { getInstructionsForChat } = require("../services/instructions.service");
const getConversationContext = require("../services/conversation-context.service");
const {
  createContactNameResolver,
  getContactDisplayName,
} = require("../services/contact-name.service");
const aiChatService = require("../services/ai-chat.service");
const serializeId = require("../utils/serializeId.utils");

const USER_ROOM = (userId) => `user:${userId}`;

const normalizeContactKey = (contact) => {
  const id = serializeId(contact.id).toLowerCase();
  const phoneJid = /^(\d+)@(c\.us|s\.whatsapp\.net)$/.exec(id);
  if (phoneJid) {
    return `phone:${phoneJid[1]}`;
  }
  if (id) {
    return `jid:${id}`;
  }
  const number = String(contact.number || "").replace(/\D/g, "");
  return number ? `phone:${number}` : "";
};

const serializeLastMessage = (message) =>
  message
    ? {
        id: serializeId(message.id),
        body: message.body || "",
        type: message.type || null,
        timestamp: message.timestamp ?? null,
      }
    : null;

const getChatName = async (chat, resolveContactName) => {
  const id = serializeId(chat.id);
  const isGroup = Boolean(chat.isGroup || id.endsWith("@g.us"));
  const name =
    typeof chat.name === "string" && chat.name.trim() !== id
      ? chat.name.trim()
      : null;
  return {
    id,
    isGroup,
    name:
      name ||
      (isGroup ? "WhatsApp group" : await resolveContactName(id)) ||
      "Unknown contact",
  };
};

const contactsList = async (client) => {
  const contacts = await client.getContacts();
  const byIdentity = new Map();

  for (const contact of contacts) {
    if (contact.isGroup) {
      continue;
    }
    const id = serializeId(contact.id);
    const name = getContactDisplayName(contact);
    if (!id || !name) {
      continue;
    }

    const key = normalizeContactKey(contact) || `jid:${id.toLowerCase()}`;
    const result = {
      id,
      name,
      pushname: contact.pushname || null,
      phoneNumber: contact.number || contact.id?.user || null,
      isGroup: false,
      isMyContact: Boolean(contact.isMyContact),
    };
    const previous = byIdentity.get(key);
    if (!previous || (contact.name && !previous.nameFromSavedContact)) {
      byIdentity.set(key, {
        ...result,
        nameFromSavedContact: Boolean(contact.name),
      });
    }
  }

  return [...byIdentity.values()].map(({ nameFromSavedContact, ...contact }) => contact);
};

const chatsList = async (client, userId) => {
  const chats = await client.getChats();
  const resolveContactName = createContactNameResolver(client);
  const seen = new Set();
  const result = [];

  for (const chat of chats) {
    const { id, isGroup, name } = await getChatName(chat, resolveContactName);
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    const aiState = await getChatAiState(userId, id);
    result.push({
      id,
      name,
      isGroup,
      unreadCount: Number(chat.unreadCount) || 0,
      lastMessage: serializeLastMessage(chat.lastMessage),
      timestamp: chat.timestamp ?? chat.lastMessage?.timestamp ?? null,
      archived: Boolean(chat.archived),
      pinned: Boolean(chat.pinned),
      muted: Boolean(chat.isMuted),
      aiMode: aiState.mode,
      aiHandoff: aiState.handoff,
    });
  }

  return result;
};

const messagesList = async (client, userId, { chatId, limit }) => {
  const resolveContactName = createContactNameResolver(client);
  const chat = await client.getChatById(chatId);
  if (!chat) {
    const contact = await client.getContactById(chatId).catch(() => null);
    if (!contact) {
      const error = new Error("Chat not found");
      error.statusCode = 404;
      throw error;
    }
    return {
      chat: {
        id: chatId,
        name: getContactDisplayName(contact) || "Unknown contact",
        isGroup: false,
        exists: false,
      },
      messages: [],
    };
  }

  const { id, isGroup, name } = await getChatName(chat, resolveContactName);
  const messages = await chat.fetchMessages({ limit });
  return {
    chat: { id, name, isGroup, exists: true },
    messages: await Promise.all(
      messages.map(async (message) => ({
        id: serializeId(message.id),
        body: message.body || "",
        type: message.type || null,
        timestamp: message.timestamp ?? null,
        sender: message.author || message.from || null,
        senderName: message.fromMe
          ? "You"
          : isGroup
            ? (await resolveContactName(message.author || message.from)) ||
              "Group participant"
            : name ||
              (await resolveContactName(message.author || message.from)) ||
              "Unknown contact",
        recipient: message.to || null,
        fromMe: Boolean(message.fromMe),
        hasMedia: Boolean(message.hasMedia),
      })),
    ),
  };
};

const sendMessage = async (client, _userId, { chatId, body }) => {
  const message = await client.sendMessage(chatId, body);
  return {
    id: serializeId(message.id),
    body: message.body || body,
    type: message.type || "chat",
    timestamp: message.timestamp ?? Math.floor(Date.now() / 1000),
    fromMe: true,
    hasMedia: Boolean(message.hasMedia),
  };
};

const suggestReply = async (client, userId, { chatId }) => {
  const conversation = await getConversationContext(client, chatId);
  const { aiInstructions, contactSettings } = await getInstructionsForChat(
    userId,
    chatId,
  );
  return aiChatService.generateSuggestion(
    conversation,
    aiInstructions,
    contactSettings,
  );
};

const operations = {
  "contacts.list": (client) => contactsList(client),
  "chats.list": (client, userId) => chatsList(client, userId),
  "messages.list": messagesList,
  "messages.send": sendMessage,
  "chat.suggest": suggestReply,
};

const publishMessage = async (client, io, userId, message) => {
  const chatId = serializeId(message.fromMe ? message.to : message.from);
  const id = serializeId(message.id);
  if (!chatId || !id) {
    console.warn("Skipping realtime message with an invalid WhatsApp ID.");
    return;
  }

  const resolveContactName = createContactNameResolver(client);
  const senderName = message.fromMe
    ? "You"
    : (await resolveContactName(message.author || message.from)) ||
      "WhatsApp user";
  io.to(USER_ROOM(userId)).emit("whatsapp-message", {
    chatId,
    message: {
      id,
      body: message.body || "",
      type: message.type || null,
      timestamp: message.timestamp ?? null,
      sender: message.author || message.from || null,
      senderName,
      recipient: message.to || null,
      fromMe: Boolean(message.fromMe),
      hasMedia: Boolean(message.hasMedia),
    },
  });
};

const handleIncomingMessage = async (client, io, userId, message) => {
  if (message.fromMe) {
    return;
  }

  const chatId = serializeId(message.from);
  await publishMessage(client, io, userId, message);
  if (!chatId || (await getChatAiState(userId, chatId)).mode !== "AI_RESPONSE") {
    return;
  }

  const conversation = await getConversationContext(client, chatId, message);
  const { aiInstructions, contactSettings } = await getInstructionsForChat(
    userId,
    chatId,
  );
  const decision = await aiChatService.generateReply(
    conversation,
    aiInstructions,
    contactSettings,
  );

  if (decision.status === "handoff") {
    const state = await setChatAiHandoff(userId, chatId);
    io.to(USER_ROOM(userId)).emit("chat-ai-state", { chatId, ...state });
    return;
  }

  await message.reply(decision.reply);
};

const handleMessageCreate = async (client, io, userId, message) => {
  if (message.fromMe) {
    await publishMessage(client, io, userId, message);
  }
};

module.exports = {
  handleIncomingMessage,
  handleMessageCreate,
  operations,
};
