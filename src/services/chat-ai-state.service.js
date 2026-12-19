const fs = require("fs");
const path = require("path");

const statePath = path.join(__dirname, "..", "..", ".whatsapp-ai-chat-state.json");
const temporaryPath = `${statePath}.${process.pid}.tmp`;
const validModes = new Set(["MY_REPLY", "AI_RESPONSE", "AI_SUGGESTION"]);

const loadStates = () => {
  try {
    const data = fs.readFileSync(statePath, "utf8");
    const parsed = JSON.parse(data);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    if (error.code === "ENOENT") {
      return {};
    }

    throw error;
  }
};

let states = loadStates();

const persistStates = (nextStates) => {
  fs.writeFileSync(temporaryPath, JSON.stringify(nextStates, null, 2));
  fs.renameSync(temporaryPath, statePath);
};

const getChatAiState = (chatId) => {
  const saved = states[chatId];

  return {
    mode: validModes.has(saved?.mode) ? saved.mode : "AI_RESPONSE",
    handoff: saved?.handoff === true,
  };
};

const setChatAiMode = (chatId, mode) => {
  if (!validModes.has(mode)) {
    throw new Error("Invalid AI mode.");
  }

  const previous = getChatAiState(chatId);
  const next = {
    mode,
    handoff: mode === "AI_RESPONSE" ? false : previous.handoff,
  };

  const nextStates = { ...states, [chatId]: next };
  persistStates(nextStates);
  states = nextStates;
  return next;
};

const setChatAiHandoff = (chatId) => {
  const next = { mode: "MY_REPLY", handoff: true };
  const nextStates = { ...states, [chatId]: next };
  persistStates(nextStates);
  states = nextStates;
  return next;
};

module.exports = {
  getChatAiState,
  setChatAiHandoff,
  setChatAiMode,
};
