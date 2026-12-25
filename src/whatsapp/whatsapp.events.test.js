process.env.GROQ_API_KEY ||= "test-api-key";

const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("events");
const registerWhatsAppEvents = require("./whatsapp.events");

test("QR events update and emit status only to the owning user", async () => {
  const client = new EventEmitter();
  const emitted = [];
  const io = {
    to: (room) => ({
      emit: (event, payload) => emitted.push([room, event, payload]),
    }),
  };
  const statusUpdates = [];
  const manager = {
    publishStatus: async (userId, status, error = "", qr = "") => {
      statusUpdates.push([userId, status, error, qr]);
      io.to(`user:${userId}`).emit("whatsapp-status", { status, error });
      if (qr) {
        io.to(`user:${userId}`).emit("whatsapp-qr", { qr });
      }
    },
  };
  registerWhatsAppEvents(client, "user-1", io, manager);

  const qr = "qr-test-payload";
  client.emit("qr", qr);
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(statusUpdates, [["user-1", "QR_REQUIRED", "", qr]]);
  assert.deepEqual(emitted, [
    ["user:user-1", "whatsapp-status", { status: "QR_REQUIRED", error: "" }],
    ["user:user-1", "whatsapp-qr", { qr }],
  ]);
});
