const { Client, LocalAuth } = require("whatsapp-web.js");
const whatsappConfig = require("../config/whatsapp.config");

const whatsappClient = new Client({
  authStrategy: new LocalAuth({
    clientId: whatsappConfig.clientId,
    dataPath: whatsappConfig.dataPath,
  }),

  authTimeoutMs: 1000000,

  puppeteer: {
    headless: true, // Temporarily show browser for debugging

    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--no-zygote",
    ],
  },
});

module.exports = whatsappClient;
