const whatsappClient = require("../whatsapp/whatsapp.client");
const serializeId = require("../utils/serializeId.utils");

const getContactDisplayName = (contact) => {
  const name = [
    contact?.name,
    contact?.pushname,
    contact?.shortName,
    contact?.number,
    contact?.id?.user,
  ].find((value) => typeof value === "string" && value.trim());

  return name ? name.trim() : null;
};

const createContactNameResolver = () => {
  const names = new Map();

  return async (contactId) => {
    const serializedId = serializeId(contactId);
    if (!serializedId) {
      return null;
    }

    if (!names.has(serializedId)) {
      const lookup = Promise.resolve()
        .then(() => whatsappClient.getContactById(serializedId))
        .then(getContactDisplayName)
        .catch((error) => {
          console.warn(
            "Unable to resolve a WhatsApp contact display name:",
            error,
          );
          return null;
        });
      names.set(serializedId, lookup);
    }

    return names.get(serializedId);
  };
};

module.exports = { createContactNameResolver, getContactDisplayName };
