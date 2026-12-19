const qrcode = require("qrcode-terminal");
const aiChatService = require("./../services/ai-chat.service");
const getConversationContext = require("../services/conversation-context.service");
const {
  getChatAiState,
  setChatAiHandoff,
} = require("../services/chat-ai-state.service");
const serializeId = require("../utils/serializeId.utils");

let latestQr = null;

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
    }
  });

  client.on("qr", (qr) => {
    latestQr = qr;
    updateStatus("QR_REQUIRED");
    io.emit("whatsapp-qr", { qr });
    io.emit("whatsapp-status", { status: "QR-REQUIRED" });
    console.log("qr sent to frontend");
  });

  client.on("authenticated", () => {
    latestQr = null;
    updateStatus("AUTHENTICATED");
    io.emit("whatsapp-status", { status: "AUTHENTICATED" });
    console.log("WhatsApp authenticated successfully!");
  });

  client.on("ready", async () => {
    latestQr = null;
    updateStatus("CONNECTED");
    io.emit("whatsapp-status", { status: "CONNECTED" });

    // ================== just doing some experiments ===========================
    // client.on("message", (msg) => {
    //   console.log("chat Id : ", msg);
    // });

    const chatId = "120363430274850329@g.us"; // Replace with the contact's id._serialized
    try {
      const chat = await client.getChatById(chatId);

      if (chat) {
        const messages = await chat.fetchMessages({ limit: 10 });

        messages.forEach((msg) => {
          const sender = msg.fromMe ? "Me" : msg._data.notifyName || msg.from;
          console.log(
            `[${new Date(msg.timestamp * 1000).toLocaleString()}] ${sender}: ${msg.body}`,
          );
        });
      } else {
        console.warn("Startup sample chat was not found:", chatId);
      }
    } catch (error) {
      console.error("Failed to fetch startup sample chat messages:", error);
    }

    // ================== just doing some experiments ===========================

    console.log("WhatsApp client is ready!");

    console.log("Connected account:", {
      number: client.info?.wid?.user,
      name: client.info?.pushname,
    });
  });
  client.on("message", async (msg) => {
    if (msg.fromMe) {
      return;
    }

    const chatId = msg.from;
    if (!chatId || getChatAiState(chatId).mode !== "AI_RESPONSE") {
      return;
    }

    try {
      const conversation = await getConversationContext(chatId, msg);
      const decision = await aiChatService.generateReply(conversation);

      if (decision.status === "handoff") {
        const state = setChatAiHandoff(chatId);
        io.emit("chat-ai-state", { chatId, ...state });
        console.log(`AI handed off chat ${chatId} because it could not answer confidently.`);
        return;
      }

      await msg.reply(decision.reply);
    } catch (error) {
      console.error(`AI reply failed for chat ${chatId}:`, error);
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
    updateStatus("DISCONNECTED", reason);
    io.emit("whatsapp-status", {
      status: "DISCONNECTED",
      error: String(reason),
    });
    console.log("WhatsApp disconnected:", reason);
  });
};

module.exports = registerWhatsAppEvents;
