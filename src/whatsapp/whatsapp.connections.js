const whatsappClient = require("./whatsapp.client");
const registerWhatsAppEvents = require("./whatsapp.events");

let connectionStatus = "DISCONNECTED";
let connectionError = "";
let isInitializing = false;
let isLoggingOut = false;
let eventsRegistered = false;

const updateStatus = (status, error = "") => {
  connectionStatus = status;
  connectionError = error ? String(error) : "";
};

const initializeWhatsApp = async (io) => {
  if (
    isInitializing ||
    isLoggingOut ||
    connectionStatus === "CONNECTED" ||
    connectionStatus === "DISCONNECTING"
  ) {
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

const logoutWhatsApp = async (io) => {
  if (isInitializing || isLoggingOut) {
    const error = new Error("Wait for the current WhatsApp connection operation to finish.");
    error.statusCode = 409;
    throw error;
  }

  if (connectionStatus !== "CONNECTED") {
    const error = new Error("WhatsApp is not connected.");
    error.statusCode = 409;
    throw error;
  }

  isLoggingOut = true;
  updateStatus("DISCONNECTING");
  io.emit("whatsapp-status", { status: "DISCONNECTING" });

  try {
    await whatsappClient.logout();
    updateStatus("DISCONNECTED");
    io.emit("whatsapp-status", { status: "DISCONNECTED" });
  } catch (error) {
    if (getConnectionStatus() === "DISCONNECTING") {
      updateStatus("CONNECTED");
      io.emit("whatsapp-status", { status: "CONNECTED" });
    }
    throw error;
  } finally {
    isLoggingOut = false;
  }
};

const getConnectionStatus = () => connectionStatus;
const getConnectionError = () => connectionError;

module.exports = {
  getConnectionError,
  initializeWhatsApp,
  getConnectionStatus,
  logoutWhatsApp,
};
