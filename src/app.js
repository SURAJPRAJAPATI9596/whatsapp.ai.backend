const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const contactRoutes = require("./routes/contact.routes");
const chatRoutes = require("./routes/chat.routes");
const messageRoutes = require("./routes/message.routes");
const whatsappRoutes = require("./routes/whatsapp.routes");
const instructionsRoutes = require("./routes/instructions.routes");
const logger = require("./middlewares/logger.middleware");

const app = express();
app.use(logger);
app.use(
  cors({
    origin: [process.env.FRONTEND_CLOUD_URL, process.env.FRONTEND_LOCAL_URL],
  }),
);
app.use(express.json());
app.use("/api/v1/contacts", contactRoutes);
app.use("/api/v1/chats", chatRoutes);
app.use("/api/v1/chats", messageRoutes);
app.use("/api/v1/whatsapp", whatsappRoutes);
app.use("/api/v1/instructions", instructionsRoutes);

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [process.env.FRONTEND_CLOUD_URL, process.env.FRONTEND_LOCAL_URL], // My React frontend
    methods: ["GET", "POST"],
  },
});

app.set("io", io);

io.on("connection", (socket) => {
  console.log("Frontend connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("Frontend disconnected:", socket.id);
  });
});

module.exports = { app, server, io };
