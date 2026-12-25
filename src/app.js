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
const authRoutes = require("./routes/auth.routes");
const reviewRoutes = require("./routes/review.routes");
const { authenticateToken } = require("./services/auth.service");
const presenceService = require("./services/presence.service");
const { whatsappManager } = require("./whatsapp/whatsapp.connections");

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
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/contacts", contactRoutes);
app.use("/api/v1/chats", chatRoutes);
app.use("/api/v1/chats", messageRoutes);
app.use("/api/v1/whatsapp", whatsappRoutes);
app.use("/api/v1/instructions", instructionsRoutes);
app.use((error, req, res, _next) => {
  console.error("Unhandled API request error:", error);
  return res.status(error.statusCode || 500).json({
    success: false,
    message:
      error.statusCode && error.statusCode < 500
        ? error.message
        : "An unexpected server error occurred.",
  });
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: allowedFrontendOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;
  if (typeof token !== "string" || !token) {
    return next(new Error("Authentication required."));
  }

  try {
    const user = await authenticateToken(token);
    if (!user) {
      return next(new Error("Invalid or expired access token."));
    }
    socket.data.user = user;
    return next();
  } catch {
    return next(new Error("Socket authentication failed."));
  }
});

app.set("io", io);

io.on("connection", (socket) => {
  console.log("Frontend connected:", socket.id);
  const userId = socket.data.user.id;
  const userRoom = `user:${userId}`;
  socket.join(userRoom);
  let heartbeat;

  Promise.all([
    presenceService.register(userId, socket.id),
    whatsappManager.getState(userId),
  ])
    .then(([activeUserCount, state]) => {
      socket.emit("active-users:count", {
        count: activeUserCount,
        asOf: new Date().toISOString(),
      });
      socket.emit("whatsapp-status", {
        status: state.status,
        error: state.error,
      });
      if (state.qr) {
        socket.emit("whatsapp-qr", { qr: state.qr });
      }
    })
    .catch((error) => {
      console.error("Failed to initialize authenticated socket state:", error);
      socket.disconnect(true);
    });

  heartbeat = setInterval(() => {
    presenceService.heartbeat(userId, socket.id).catch((error) => {
      console.error("Failed to update authenticated socket presence:", error);
      socket.disconnect(true);
    });
  }, presenceService.heartbeatIntervalMs);
  heartbeat.unref();

  socket.on("disconnect", () => {
    clearInterval(heartbeat);
    presenceService.disconnect(userId, socket.id).catch((error) => {
      console.error("Failed to remove authenticated socket presence:", error);
    });
    console.log("Frontend disconnected:", socket.id);
  });
});

module.exports = { app, server, io };
