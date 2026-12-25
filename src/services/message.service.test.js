process.env.GROQ_API_KEY ||= "test-api-key";

const test = require("node:test");
const assert = require("node:assert/strict");
const { operations } = require("../whatsapp/whatsapp.operations");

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
  const client = {
    getChatById: async () => chat,
    getContactById: async () => ({ name: "Alex Morgan" }),
  };

  const { messages } = await operations["messages.list"](
    client,
    "000000000000000000000001",
    { chatId: "project-team@g.us", limit: 50 },
  );

  assert.equal(messages[0].senderName, "Alex Morgan");
  assert.equal(messages[1].senderName, "You");
});
