const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("./../utils/serializeId.utils");

const getContacts = async () => {
  const contacts = await whatsappClient.getContacts();
  console.log("log from contact.service : ", contacts);

  return contacts.map((contact) => ({
    id: serializeId(contact.id),
    name: contact.name || null,
    pushname: contact.pushname || null,
    phoneNumber: contact.number || contact.id?.user || null,
    isGroup: Boolean(contact.isGroup),
    isMyContact: Boolean(contact.isMyContact),
  }));
};

module.exports = { getContacts };
