const whatsappManager = require("../whatsapp/whatsapp.manager");

const getChats = (userId) => whatsappManager.execute(userId, "chats.list");

module.exports = { getChats };
