process.env.GROQ_API_KEY ||= "test-api-key";

const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("events");
const registerWhatsAppEvents = require("./whatsapp.events");

test("QR events update status and are forwarded to Socket.IO", () => {
  const client = new EventEmitter();
  const io = new EventEmitter();
  const emitted = [];
  let status = "INITIALIZING";
  io.on("whatsapp-qr", (payload) => emitted.push(["whatsapp-qr", payload]));
  io.on("whatsapp-status", (payload) =>
    emitted.push(["whatsapp-status", payload]),
  );

  registerWhatsAppEvents(
    client,
    (nextStatus) => {
      status = nextStatus;
    },
    io,
    () => status,
    () => "",
  );

  const qr = "qr-test-payload";
  client.emit("qr", qr);

  assert.equal(status, "QR_REQUIRED");
  assert.deepEqual(emitted, [
    ["whatsapp-qr", { qr }],
    ["whatsapp-status", { status: "QR-REQUIRED" }],
  ]);
});
