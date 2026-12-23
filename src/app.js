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

const frontendOrigins = [
  process.env.FRONTEND_CLOUD_URL,
  process.env.FRONTEND_LOCAL_URL,
]
  .flatMap((value) => (typeof value === "string" ? value.split(",") : []))
  .map((value) => value.trim())
  .filter(Boolean)
  .map((value) => {
    let origin;
    try {
      origin = new URL(value);
    } catch (error) {
      throw new Error(`Invalid frontend origin configured for CORS: ${value}`, {
        cause: error,
      });
    }

    if (
      !["http:", "https:"].includes(origin.protocol) ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash
    ) {
      throw new Error(
        `CORS frontend URLs must be HTTP(S) origins without paths: ${value}`,
      );
    }

    return origin.origin;
  });
const allowedFrontendOrigins = [...new Set(frontendOrigins)];

const app = express();
app.use(logger);
app.use(
  cors({
    origin: allowedFrontendOrigins,
    credentials: true,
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
    origin: allowedFrontendOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});
console.log(
  "allowded origin log : ",
  allowedFrontendOrigins[0] + allowedFrontendOrigins[1],
);

app.set("io", io);

io.on("connection", (socket) => {
  console.log("Frontend connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("Frontend disconnected:", socket.id);
  });
});

module.exports = { app, server, io };
