const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();
const mongoose = require("mongoose");
const { server, io } = require("./app");
const { initializeWhatsApp } = require("./whatsapp/whatsapp.connections");

const PORT = process.env.SERVER_PORT || 8080;

const startServer = async () => {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("MONGODB_URI is required to start the backend.");
  }

  await mongoose.connect(mongoUri);
  console.log("MongoDB connected");

  server.listen(PORT, () => {
    console.log(`WhatsApp AI server running on port ${PORT}`);
  });

  initializeWhatsApp(io).catch((error) => {
    console.error("WhatsApp initialization failed:", error);
  });
};

startServer().catch((error) => {
  console.error("Backend startup failed:", error);
  process.exit(1);
});
