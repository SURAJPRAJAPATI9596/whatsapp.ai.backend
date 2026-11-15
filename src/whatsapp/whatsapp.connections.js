const whatsappClient = require("./whatsapp.client");
const registerWhatsAppEvents = require("./whatsapp.events");

let connectionStatus = "DISCONNECTED";
let isInitializing = false;

const updateStatus = (status) => {
  connectionStatus = status;
};

const initializeWhatsApp = async () => {
  if (isInitializing || connectionStatus === "CONNECTED") {
    return;
  }

  isInitializing = true;
  updateStatus("INITIALIZING");

  registerWhatsAppEvents(whatsappClient, updateStatus);

  try {
    await whatsappClient.initialize();
  } catch (error) {
    updateStatus("DISCONNECTED");
    console.error("WhatsApp initialization error:", error);
    throw error;
  } finally {
    isInitializing = false;
  }
};

const getConnectionStatus = () => connectionStatus;

module.exports = {
  initializeWhatsApp,
  getConnectionStatus,
};
