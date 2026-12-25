const serializeId = require("../utils/serializeId.utils");

const getContactDisplayName = (contact) => {
  const name = [
    contact?.name,
    contact?.pushname,
    contact?.verifiedName,
    contact?.shortName,
  ].find((value) => typeof value === "string" && value.trim());

  if (!name) {
    return null;
  }

  const normalizedName = name.trim();
  const serializedId = serializeId(contact?.id);
  const phoneNumber = String(contact?.number || "");
  if (
    normalizedName === serializedId ||
    normalizedName === phoneNumber ||
    /^\+?\d+$/.test(normalizedName)
  ) {
    return null;
  }
  return normalizedName;
};

const createContactNameResolver = (client) => {
  const names = new Map();

  return async (contactId) => {
    const serializedId = serializeId(contactId);
    if (!serializedId) {
      return null;
    }

    if (!names.has(serializedId)) {
      const lookup = Promise.resolve()
        .then(() => client.getContactById(serializedId))
        .then(getContactDisplayName)
        .catch(() => {
          return null;
        });
      names.set(serializedId, lookup);
    }

    return names.get(serializedId);
  };
};

module.exports = { createContactNameResolver, getContactDisplayName };
