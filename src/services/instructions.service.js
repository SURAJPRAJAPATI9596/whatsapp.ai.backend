const AiInstructions = require("../models/instructions.model");
const serializeId = require("../utils/serializeId.utils");

const TONES = new Set([
  "Auto",
  "Friendly",
  "Professional",
  "Casual",
  "Polite",
  "Confident",
  "Warm and Personal",
]);
const REPLY_LENGTHS = new Set([
  "Auto",
  "Very Short",
  "Short",
  "Balanced",
  "Detailed",
]);
const RELATIONSHIPS = new Set([
  "Friend",
  "Family",
  "Recruiter",
  "Colleague",
  "Classmate",
  "Teacher / Professor",
  "Client",
  "Other",
]);

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const text = (value) => (typeof value === "string" ? value.trim() : "");

const allowedValue = (value, allowedValues) => {
  const candidate = text(value);
  return allowedValues.has(candidate) ? candidate : "";
};

const serializedId = (value) => {
  const id = serializeId(value);
  return typeof id === "string" ? id.trim() : "";
};

const resolveContactSettings = (aiInstructions, chatId) => {
  const instructions = isRecord(aiInstructions) ? aiInstructions : {};
  const settings = isRecord(instructions.contactSettings)
    ? instructions.contactSettings
    : {};
  const currentChatId = serializedId(chatId);
  const rules = Array.isArray(settings.rules) ? settings.rules : [];
  const matchingRule = currentChatId
    ? rules.find(
        (rule) =>
          isRecord(rule) &&
          rule.enabled === true &&
          serializedId(rule.contactId) === currentChatId,
      )
    : null;

  return {
    useDefaultForAllContacts: settings.useDefaultForAllContacts === true,
    hasMatchingRule: Boolean(matchingRule),
    relationship: matchingRule
      ? allowedValue(matchingRule.relationship, RELATIONSHIPS)
      : "",
    otherRelationship:
      matchingRule && text(matchingRule.relationship) === "Other"
        ? text(matchingRule.otherRelationship)
        : "",
    preferredTone: matchingRule
      ? allowedValue(matchingRule.preferredTone, TONES)
      : "",
    replyLength: matchingRule
      ? allowedValue(matchingRule.replyLength, REPLY_LENGTHS)
      : "",
    customInstructions: matchingRule
      ? text(matchingRule.customInstructions)
      : "",
  };
};

const getInstructionsForChat = async (chatId) => {
  // The backend currently owns one WhatsApp client and one instruction profile.
  const aiInstructions = await AiInstructions.findOne().lean();
  const instructions = isRecord(aiInstructions) ? aiInstructions : null;

  return {
    aiInstructions: instructions,
    contactSettings: resolveContactSettings(instructions, chatId),
  };
};

module.exports = { getInstructionsForChat, resolveContactSettings };
