const { handleIncomingMessage, handleMessageCreate } = require("./whatsapp.operations");

const registerWhatsAppEvents = (client, userId, io, manager) => {
  client.on("qr", (qr) => {
    manager.publishStatus(userId, "QR_REQUIRED", "", qr).catch((error) => {
      console.error("Failed to publish WhatsApp QR status:", error);
    });
  });

  client.on("authenticated", () => {
    manager.publishStatus(userId, "AUTHENTICATED").catch((error) => {
      console.error("Failed to publish WhatsApp authentication status:", error);
    });
  });

  client.on("ready", () => {
    manager.publishStatus(userId, "CONNECTED").catch((error) => {
      console.error("Failed to publish WhatsApp ready status:", error);
    });
    console.log(`WhatsApp client is ready for user ${userId}.`);
  });

  client.on("message", (message) => {
    handleIncomingMessage(client, io, userId, message).catch((error) => {
      console.error(`WhatsApp message handling failed for user ${userId}:`, error);
    });
  });

  client.on("message_create", (message) => {
    handleMessageCreate(client, io, userId, message).catch((error) => {
      console.error(`WhatsApp message publication failed for user ${userId}:`, error);
    });
  });

  client.on("auth_failure", (message) => {
    manager.publishStatus(userId, "AUTH_FAILURE", message).catch((error) => {
      console.error("Failed to publish WhatsApp authentication failure:", error);
    });
    console.error(`WhatsApp authentication failed for user ${userId}:`, message);
  });

  client.on("disconnected", async (reason) => {
    manager.publishStatus(userId, "DISCONNECTED", reason).catch((error) => {
      console.error("Failed to publish WhatsApp disconnect status:", error);
    });
    console.log(`WhatsApp disconnected for user ${userId}:`, reason);

    if (reason === "LOGOUT") {
      try {
        await manager.logoutLocal(userId).catch((error) => {
          console.error(
            `Failed to logout local client after WHATSAPP_LOGOUT for user ${userId}:`,
            error,
          );
        });
        await manager.clearSession(userId);
      } catch (error) {
        console.error(
          `WhatsApp session cleanup failed after LOGOUT for user ${userId}:`,
          error,
        );
      }
    }
  });
};

module.exports = registerWhatsAppEvents;
