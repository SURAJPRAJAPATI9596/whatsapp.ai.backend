const qrcode = require("qrcode-terminal");
const aiChatService = require("./../services/ai-chat.service");
const getConversationContext = require("../services/conversation-context.service");
const { getInstructionsForChat } = require("../services/instructions.service");
const {
  createContactNameResolver,
} = require("../services/contact-name.service");
const {
  getChatAiState,
  setChatAiHandoff,
} = require("../services/chat-ai-state.service");
const serializeId = require("../utils/serializeId.utils");

let latestQr = null;

const handoffChat = (io, chatId) => {
  try {
    const state = setChatAiHandoff(chatId);
    io.emit("chat-ai-state", { chatId, ...state });
  } catch (error) {
    console.error(`Failed to hand off AI replies for chat ${chatId}:`, error);
  }
};

const emitWhatsappMessage = async (io, message) => {
  const chatId = serializeId(message.fromMe ? message.to : message.from);
  const id = serializeId(message.id);

  if (!chatId || !id) {
    console.warn("Skipping realtime message with an invalid WhatsApp ID.");
    return;
  }

  const resolveContactName = createContactNameResolver();
  const senderName = message.fromMe
    ? "You"
    : await resolveContactName(message.author || message.from);

  io.emit("whatsapp-message", {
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

const publishWhatsappMessage = (io, message) => {
  emitWhatsappMessage(io, message).catch((error) => {
    console.error(
      "Failed to publish a WhatsApp message over Socket.IO:",
      error,
    );
  });
};

const registerWhatsAppEvents = (
  client,
  updateStatus,
  io,
  getConnectionStatus,
  getConnectionError,
) => {
  io.on("connection", (socket) => {
    socket.emit("whatsapp-status", {
      status: getConnectionStatus(),
      error: getConnectionError(),
    });

    if (latestQr) {
      socket.emit("whatsapp-qr", { qr: latestQr });
      console.log("qr code data log from event.js : ", latestQr);
    }
  });

  client.on("qr", (qr) => {
    latestQr = qr;
    updateStatus("QR_REQUIRED");
    io.emit("whatsapp-qr", { qr });
    io.emit("whatsapp-status", { status: "QR-REQUIRED" });
    // console.log("qr sent to frontend");
  });

  client.on("authenticated", () => {
    latestQr = null;
    updateStatus("AUTHENTICATED");
    io.emit("whatsapp-status", { status: "AUTHENTICATED" });
    // console.log("WhatsApp authenticated successfully!");
  });

  client.on("ready", async () => {
    latestQr = null;
    updateStatus("CONNECTED");
    io.emit("whatsapp-status", { status: "CONNECTED" });

    // ================== just doing some experiments ===========================
    // ================== just doing some experiments ===========================

    console.log("WhatsApp client is ready!");

    // console.log("Connected account:", {
    //   number: client.info?.wid?.user,
    //   name: client.info?.pushname,
    // });
  });
  client.on("message", async (msg) => {
    if (msg.fromMe) {
      return;
    }

    const chatId = serializeId(msg.from);
    publishWhatsappMessage(io, msg);

    if (!chatId || getChatAiState(chatId).mode !== "AI_RESPONSE") {
      return;
    }

    try {
      const conversation = await getConversationContext(chatId, msg);
      const { aiInstructions, contactSettings } =
        await getInstructionsForChat(chatId);
      const decision = await aiChatService.generateReply(
        conversation,
        aiInstructions,
        contactSettings,
      );

      if (decision.status === "handoff") {
        handoffChat(io, chatId);
        console.log(
          `AI handed off chat ${chatId} because it could not answer confidently.`,
        );
        return;
      }

      await msg.reply(decision.reply);
    } catch (error) {
      console.error(`AI reply failed for chat ${chatId}:`, error);
      handoffChat(io, chatId);
    }
  });
  client.on("message_create", (msg) => {
    if (msg.fromMe) {
      publishWhatsappMessage(io, msg);
    }
  });
  client.on("auth_failure", (message) => {
    latestQr = null;
    updateStatus("AUTH_FAILURE", message);
    io.emit("whatsapp-status", {
      status: "AUTH_FAILURE",
      error: String(message),
    });
    console.error("WhatsApp authentication failed:", message);
  });

  client.on("disconnected", (reason) => {
    latestQr = null;
    const intentionalLogout = getConnectionStatus() === "DISCONNECTING";
    const error = intentionalLogout ? "" : String(reason);
    updateStatus("DISCONNECTED", error);
    io.emit("whatsapp-status", {
      status: "DISCONNECTED",
      error,
    });
    console.log("WhatsApp disconnected:", reason);
  });
};

module.exports = registerWhatsAppEvents;
