const path = require("path");
module.exports = {
  clientId: process.env.WHATSAPP_CLIENT_ID || "main-v2",
  dataPath: path.join(process.cwd(), ".wwebjs_auth"),
};
