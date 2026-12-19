const client = require("./../config/ai.config");
const chatPrompt = require("./../prompts/chat.promtps");

const requestDecision = async (conversation) => {
  const completion = await client.chat.completions.create({
    messages: [
      {
        role: "system",
        content:
          'Return only a JSON object with keys "status" and "reply". ' +
          '"status" must be "reply" or "handoff". Use "handoff" if answering ' +
          "requires facts not present in the profile or conversation. Never guess.",
      },
      { role: "user", content: chatPrompt(conversation) },
    ],
    model: "openai/gpt-oss-20b",
    response_format: { type: "json_object" },
  });

  const content = completion.choices[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("The AI returned an empty response.");
  }

  let decision;
  try {
    decision = JSON.parse(content);
  } catch (error) {
    throw new Error("The AI returned an invalid response format.", {
      cause: error,
    });
  }

  if (
    !decision ||
    !["reply", "handoff"].includes(decision.status) ||
    typeof decision.reply !== "string"
  ) {
    throw new Error("The AI returned an invalid reply decision.");
  }

  if (decision.status === "reply" && !decision.reply.trim()) {
    throw new Error("The AI returned an empty reply.");
  }

  return { status: decision.status, reply: decision.reply.trim() };
};

const generateReply = async (conversation) => requestDecision(conversation);

const generateSuggestion = async (conversation) => {
  const decision = await requestDecision(conversation);

  return decision.status === "reply"
    ? decision.reply
    : "I don't want to guess—could you share a little more detail?";
};

module.exports = { generateReply, generateSuggestion };
