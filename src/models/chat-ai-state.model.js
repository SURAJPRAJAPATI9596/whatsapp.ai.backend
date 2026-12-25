const mongoose = require("mongoose");

const ChatAiStateSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    chatId: {
      type: String,
      required: true,
    },
    mode: {
      type: String,
      enum: ["MY_REPLY", "AI_RESPONSE", "AI_SUGGESTION"],
      default: "AI_RESPONSE",
      required: true,
    },
    handoff: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, versionKey: false },
);

ChatAiStateSchema.index({ userId: 1, chatId: 1 }, { unique: true });

module.exports = mongoose.model("ChatAiState", ChatAiStateSchema);
