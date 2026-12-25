process.env.GROQ_API_KEY ||= "test-api-key";

const test = require("node:test");
const assert = require("node:assert/strict");
const { WhatsappManager } = require("./whatsapp.manager");

test("concurrent starts share one WhatsApp client initialization", async () => {
  const manager = new WhatsappManager();
  let startCount = 0;
  let finishStart;
  manager.startLocalOnce = async () => {
    startCount += 1;
    await new Promise((resolve) => {
      finishStart = resolve;
    });
    return { status: "INITIALIZING" };
  };

  const firstStart = manager.startLocal("user-1");
  const secondStart = manager.startLocal("user-1");
  assert.equal(startCount, 1);

  finishStart();
  assert.deepEqual(await Promise.all([firstStart, secondStart]), [
    { status: "INITIALIZING" },
    { status: "INITIALIZING" },
  ]);
  assert.equal(manager.starting.size, 0);
});
