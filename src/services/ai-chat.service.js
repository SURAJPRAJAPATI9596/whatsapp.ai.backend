const client = require("./../config/ai.config");
const chatPrompt = require("./../prompts/chat.promtps");
const chatService = async (chat) => {
  const chatCompletion = await client.chat.completions.create({
    messages: [{ role: "user", content: chatPrompt(chat) }],
    model: "openai/gpt-oss-20b",
  });
  return chatCompletion.choices[0].message;
};

module.exports = chatService;
