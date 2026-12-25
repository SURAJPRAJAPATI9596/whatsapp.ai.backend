const os = require("node:os");
const path = require("node:path");
const { Client, RemoteAuth } = require("whatsapp-web.js");
const MongoSessionStore = require("./mongo-session-store");

const createWhatsappClient = (userId, instanceId) => {
  const dataPath = path.join(os.tmpdir(), "conversa-whatsapp", instanceId);
  const sessionStore = new MongoSessionStore(dataPath);
  const authStrategy = new RemoteAuth({
    backupSyncIntervalMs: 300000,
    clientId: userId,
    dataPath,
    store: sessionStore,
  });

  const client = new Client({
    authStrategy,
    authTimeoutMs: 120000,
    puppeteer: {
      headless: true,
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
  client._sessionStore = sessionStore;
  return client;
};

module.exports = createWhatsappClient;
