const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();
const mongoose = require("mongoose");
const { server, io } = require("./app");
const { initializeRedis, getRedisRuntime } = require("./infra/redis");
const { whatsappManager } = require("./whatsapp/whatsapp.connections");
const presenceService = require("./services/presence.service");

const PORT = process.env.PORT || process.env.SERVER_PORT || 8080;

const startServer = async () => {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("MONGODB_URI is required to start the backend.");
  }

  await mongoose.connect(mongoUri);
  console.log("MongoDB connected");

  await initializeRedis(io);
  presenceService.initialize(io);
  server.listen(PORT, () => {
    console.log(`WhatsApp AI server running on port ${PORT}`);
  });

  await whatsappManager.initialize(io);
};

const stopServer = async () => {
  try {
    await new Promise((resolve) => io.close(resolve));
    await whatsappManager.shutdown();
    presenceService.shutdown();
    const redis = getRedisRuntime();
    if (redis) {
      await redis.close();
    }
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Backend shutdown failed:", error);
    process.exit(1);
  }
};

process.once("SIGTERM", stopServer);
process.once("SIGINT", stopServer);

startServer().catch((error) => {
  console.error("Backend startup failed:", error);
  process.exit(1);
});
