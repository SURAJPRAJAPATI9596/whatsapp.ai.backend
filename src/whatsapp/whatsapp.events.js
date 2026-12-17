const qrcode = require("qrcode-terminal");
const chatService = require("./../services/chat.service");

const registerWhatsAppEvents = (client, updateStatus) => {
  client.on("qr", (qr) => {
    updateStatus("QR_REQUIRED");

    console.log("\nScan this QR code using WhatsApp:\n");

    qrcode.generate(qr, { small: true });
  });

  client.on("authenticated", () => {
    updateStatus("AUTHENTICATED");
    console.log("WhatsApp authenticated successfully!");
  });

  client.on("ready", async () => {
    // ================== just doing some experiments ===========================
    // client.on("message", (msg) => {
    //   console.log("chat Id : ", msg);
    // });

    const chatId = "120363430274850329@g.us"; // Replace with the contact's id._serialized
    const chat = await client.getChatById(chatId);

    // Fetch messages (use a high limit or Infinity to load older history)
    const messages = await chat.fetchMessages({ limit: 10 });

    messages.forEach((msg) => {
      const sender = msg.fromMe ? "Me" : msg._data.notifyName || msg.from;
      console.log(
        `[${new Date(msg.timestamp * 1000).toLocaleString()}] ${sender}: ${msg.body}`,
      );
    });

    // ================== just doing some experiments ===========================

    updateStatus("CONNECTED");

    console.log("WhatsApp client is ready!");

    console.log("Connected account:", {
      number: client.info?.wid?.user,
      name: client.info?.pushname,
    });
  });
  client.on("message", async (msg) => {
    const text = await chatService(msg.body);
    //console.log(msg);
    await msg.reply(text.content);
    console.log("received : ", msg.body);
    console.log("reply text : ", text.content);
  });
  client.on("auth_failure", (message) => {
    updateStatus("AUTH_FAILURE");
    console.error("WhatsApp authentication failed:", message);
  });

  client.on("disconnected", (reason) => {
    updateStatus("DISCONNECTED");
    console.log("WhatsApp disconnected:", reason);
  });
};

module.exports = registerWhatsAppEvents;
