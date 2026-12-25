const whatsappManager = require("./whatsapp.manager");

const getConnectionStatus = async (userId) =>
  (await whatsappManager.getState(userId)).status;
const getConnectionError = async (userId) =>
  (await whatsappManager.getState(userId)).error;

module.exports = {
  getConnectionError,
  getConnectionStatus,
  initializeWhatsApp: (userId) => whatsappManager.connect(userId),
  logoutWhatsApp: (userId) => whatsappManager.logout(userId),
  whatsappManager,
};
