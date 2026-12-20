process.env.GROQ_API_KEY ||= "test-api-key";

const test = require("node:test");
const assert = require("node:assert/strict");
const aiChatService = require("../services/ai-chat.service");
const aiPreviewController = require("./ai-preview.controller");

const createResponse = () => ({
  statusCode: null,
  body: null,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("assistant preview uses the submitted profile and never sends a message", async (t) => {
  const profile = { profile: { preferredName: "Alex" } };
  const generateReply = t.mock.method(
    aiChatService,
    "generateReply",
    async () => ({ status: "reply", reply: "Hello!" }),
  );
  const res = createResponse();

  await aiPreviewController.generatePreview(
    {
      body: { profile, sampleMessage: "  Hi there  " },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { success: true, reply: "Hello!" });
  assert.deepEqual(generateReply.mock.calls[0].arguments, [
    "Contact: Hi there",
    profile,
  ]);
});

test("assistant preview rejects an empty message without calling the AI service", async (t) => {
  const generateReply = t.mock.method(
    aiChatService,
    "generateReply",
    async () => ({ status: "reply", reply: "Hello!" }),
  );
  const res = createResponse();

  await aiPreviewController.generatePreview(
    {
      body: { profile: {}, sampleMessage: "  " },
    },
    res,
  );

  assert.equal(res.statusCode, 400);
  assert.equal(generateReply.mock.callCount(), 0);
});
