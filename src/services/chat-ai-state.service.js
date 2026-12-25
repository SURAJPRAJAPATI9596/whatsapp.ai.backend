const ChatAiState = require("../models/chat-ai-state.model");

const validModes = new Set(["MY_REPLY", "AI_RESPONSE", "AI_SUGGESTION"]);

const getChatAiState = async (userId, chatId) => {
  const state = await ChatAiState.findOne({ userId, chatId }).lean();
  return {
    mode: validModes.has(state?.mode) ? state.mode : "AI_RESPONSE",
    handoff: state?.handoff === true,
  };
};

const setChatAiMode = async (userId, chatId, mode) => {
  if (!validModes.has(mode)) {
    throw new Error("Invalid AI mode.");
  }

  const previous = await getChatAiState(userId, chatId);
  const state = await ChatAiState.findOneAndUpdate(
    { userId, chatId },
    {
      $set: {
        mode,
        handoff: mode === "AI_RESPONSE" ? false : previous.handoff,
      },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();

  return { mode: state.mode, handoff: state.handoff };
};

const setChatAiHandoff = async (userId, chatId) => {
  const state = await ChatAiState.findOneAndUpdate(
    { userId, chatId },
    { $set: { mode: "MY_REPLY", handoff: true } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();

  return { mode: state.mode, handoff: state.handoff };
};

module.exports = { getChatAiState, setChatAiHandoff, setChatAiMode };
