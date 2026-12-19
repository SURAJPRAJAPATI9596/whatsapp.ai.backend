const whatsappClient = require("./whatsapp.client");
const registerWhatsAppEvents = require("./whatsapp.events");

let connectionStatus = "DISCONNECTED";
let connectionError = "";
let isInitializing = false;
let eventsRegistered = false;

const updateStatus = (status, error = "") => {
  connectionStatus = status;
  connectionError = error ? String(error) : "";
};

const initializeWhatsApp = async (io) => {
  if (isInitializing || connectionStatus === "CONNECTED") {
    return;
  }

  isInitializing = true;
  updateStatus("INITIALIZING");

  try {
    if (!eventsRegistered) {
      registerWhatsAppEvents(
        whatsappClient,
        updateStatus,
        io,
        getConnectionStatus,
        getConnectionError,
      );
      eventsRegistered = true;
    }

    await whatsappClient.initialize();
  } catch (error) {
    try {
      await whatsappClient.destroy();
    } catch (cleanupError) {
      console.error("WhatsApp browser cleanup failed:", cleanupError);
    }

    updateStatus("DISCONNECTED", error.message);
    io.emit("whatsapp-status", {
      status: "DISCONNECTED",
      error: error.message,
    });
    console.error("WhatsApp initialization error:", error);
    throw error;
  } finally {
    isInitializing = false;
  }
};

const getConnectionStatus = () => connectionStatus;
const getConnectionError = () => connectionError;

module.exports = {
  getConnectionError,
  initializeWhatsApp,
  getConnectionStatus,
};
