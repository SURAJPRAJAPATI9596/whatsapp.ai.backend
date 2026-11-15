const { Client, LocalAuth } = require("whatsapp-web.js");
const whatsappConfig = require("../config/whatsapp.config");

const whatsappClient = new Client({
  authStrategy: new LocalAuth({
    clientId: whatsappConfig.clientId,
    dataPath: whatsappConfig.dataPath,
  }),

  authTimeoutMs: 120000,

  puppeteer: {
    headless: true, // Temporarily show browser for debugging
  },
});

module.exports = whatsappClient;
