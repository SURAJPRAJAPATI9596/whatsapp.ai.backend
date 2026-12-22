const test = require("node:test");
const assert = require("node:assert/strict");
const whatsappClient = require("../whatsapp/whatsapp.client");
const { getChatMessages } = require("./message.service");

test("group message history includes sender display names", async (t) => {
  const chat = {
    name: "Project Team",
    isGroup: true,
    fetchMessages: async () => [
      {
        id: { _serialized: "message-1" },
        from: "project-team@g.us",
        author: "alex@example",
        body: "I finished the draft.",
        timestamp: 1,
        fromMe: false,
      },
      {
        id: { _serialized: "message-2" },
        from: "project-team@g.us",
        body: "Thanks!",
        timestamp: 2,
        fromMe: true,
      },
    ],
  };
  t.mock.method(whatsappClient, "getChatById", async () => chat);
  t.mock.method(whatsappClient, "getContactById", async () => ({
    name: "Alex Morgan",
  }));

  const messages = await getChatMessages("project-team@g.us", 50);

  assert.equal(messages[0].senderName, "Alex Morgan");
  assert.equal(messages[1].senderName, "You");
});
