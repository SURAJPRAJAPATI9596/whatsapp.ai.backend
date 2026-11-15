require("dotenv").config();
const app = require("./app");
const whatsappClient = require("./whatsapp/whatsapp.client");
const registerWhatsAppEvents = require("./whatsapp/whatsapp.events");

const PORT = process.env.PORT || 8080;

let whatsappStatus = "INITIALIZING";

// Register all WhatsApp event listeners BEFORE initialization.
registerWhatsAppEvents(whatsappClient, (status) => {
  whatsappStatus = status;
  console.log("WhatsApp Status:", status);
});

const server = app.listen(PORT, async () => {
  console.log(`WhatsApp AI server running on port ${PORT}`);

  try {
    await whatsappClient.initialize();
  } catch (error) {
    whatsappStatus = "INITIALIZATION_FAILED";
    console.error("WhatsApp initialization failed:", error);
  }
});
