const serializeId = (id) => {
  if (typeof id === "string") {
    return id;
  }

  return id?._serialized || id?.$1 || null;
};
module.exports = serializeId;
