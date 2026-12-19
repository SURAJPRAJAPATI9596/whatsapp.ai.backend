require("dotenv").config();
const { server, io } = require("./app");
const { initializeWhatsApp } = require("./whatsapp/whatsapp.connections");

const PORT = process.env.SERVER_PORT || 8080;

server.listen(PORT, () => {
  console.log(`WhatsApp AI server running on port ${PORT}`);

  initializeWhatsApp(io).catch((error) => {
    console.error("WhatsApp initialization failed:", error);
  });
});
