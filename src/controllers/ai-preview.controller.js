const aiChatService = require("../services/ai-chat.service");

const generatePreview = async (req, res) => {
  const { profile, sampleMessage } = req.body || {};

  if (
    !profile ||
    typeof profile !== "object" ||
    Array.isArray(profile)
  ) {
    return res.status(400).json({
      success: false,
      message: "A personalization profile object is required.",
    });
  }

  if (
    typeof sampleMessage !== "string" ||
    !sampleMessage.trim() ||
    sampleMessage.trim().length > 4096
  ) {
    return res.status(400).json({
      success: false,
      message: "Sample message must contain 1 to 4096 characters.",
    });
  }

  try {
    const decision = await aiChatService.generateReply(
      `Contact: ${sampleMessage.trim()}`,
      profile,
    );

    if (decision.status !== "reply" || !decision.reply) {
      return res.status(422).json({
        success: false,
        message: "The AI could not generate a grounded preview from that message.",
      });
    }

    return res.status(200).json({
      success: true,
      reply: decision.reply,
    });
  } catch (error) {
    console.error("Failed to generate an assistant preview:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate an assistant preview.",
    });
  }
};

module.exports = { generatePreview };
