const test = require("node:test");
const assert = require("node:assert/strict");
const getConversationContext = require("./conversation-context.service");

test("direct-chat context gives the AI the contact's display name", async (t) => {
  const chat = {
    name: "Jordan Lee",
    isGroup: false,
    fetchMessages: async () => [
      {
        id: { _serialized: "message-1" },
        from: "jordan@example",
        body: "Are you available?",
        timestamp: 1,
        fromMe: false,
      },
    ],
  };
  const client = { getChatById: async () => chat };

  const context = await getConversationContext(client, "jordan@example");

  assert.match(context, /You are chatting with Jordan Lee/);
  assert.match(context, /Jordan Lee: Are you available\?/);
  assert.doesNotMatch(context, /jordan@example/);
});

test("group-chat context identifies the group and names each participant", async (t) => {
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

  const context = await getConversationContext(client, "project-team@g.us");

  assert.match(context, /WhatsApp group name: Project Team/);
  assert.match(context, /Alex Morgan: I finished the draft\./);
  assert.match(context, /Account owner: Thanks!/);
  assert.doesNotMatch(context, /alex@example/);
});
