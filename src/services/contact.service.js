const whatsappManager = require("../whatsapp/whatsapp.manager");

const getContacts = (userId) =>
  whatsappManager.execute(userId, "contacts.list");

module.exports = { getContacts };
