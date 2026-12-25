const whatsappManager = require("../whatsapp/whatsapp.manager");

const getChatMessages = (userId, chatId, limit) =>
  whatsappManager.execute(userId, "messages.list", { chatId, limit });

module.exports = { getChatMessages };
