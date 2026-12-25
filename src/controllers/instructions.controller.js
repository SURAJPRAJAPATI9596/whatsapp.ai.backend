const AiInstructions = require("../models/instructions.model");

const PROFILE_SECTIONS = [
  "profile",
  "professional",
  "communication",
  "privacy",
  "recentActivity",
  "contactSettings",
];

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const hasText = (value) =>
  typeof value === "string" && value.trim().length > 0;

const getProfilePayload = (body) => {
  if (!isRecord(body)) {
    return { error: "Instruction data must be a JSON object." };
  }

  const missingSection = PROFILE_SECTIONS.find(
    (section) => !isRecord(body[section]),
  );
  if (missingSection) {
    return { error: `The ${missingSection} section is required.` };
  }

  const payload = Object.fromEntries(
    PROFILE_SECTIONS.map((section) => [section, body[section]]),
  );

  if (payload.privacy.unknownAnswerBehavior === "ask_before_replying") {
    payload.privacy = {
      ...payload.privacy,
      unknownAnswerBehavior: "ask_me",
    };
  }

  return { payload };
};

const validateProfile = (profile) => {
  const about = profile.profile;
  const communication = profile.communication;

  if (
    !hasText(about.fullName) ||
    !hasText(about.preferredName) ||
    !hasText(about.role) ||
    !Array.isArray(about.languages) ||
    !about.languages.some(hasText) ||
    !hasText(about.aboutMe)
  ) {
    return "Complete the required About Me fields before saving.";
  }

  if (
    !hasText(communication.preferredTone) ||
    !hasText(communication.replyLength) ||
    !hasText(communication.languagePreference) ||
    !hasText(communication.emojiUsage) ||
    !hasText(communication.formality)
  ) {
    return "Complete the required Communication Style fields before saving.";
  }

  const hasCompleteContactRule = Array.isArray(profile.contactSettings.rules)
    ? profile.contactSettings.rules.some(
        (rule) =>
          isRecord(rule) &&
          rule.enabled !== false &&
          hasText(rule.contactId) &&
          hasText(rule.relationship) &&
          hasText(rule.preferredTone) &&
          hasText(rule.replyLength) &&
          (rule.relationship !== "Other" || hasText(rule.otherRelationship)),
      )
    : false;

  if (
    profile.contactSettings.useDefaultForAllContacts !== true &&
    !hasCompleteContactRule
  ) {
    return "Use default contact settings or add a complete enabled contact rule.";
  }

  return null;
};

const toProfileResponse = (document) => {
  if (!document) {
    return null;
  }

  const profile =
    typeof document.toObject === "function" ? document.toObject() : document;
  const result = Object.fromEntries(
    PROFILE_SECTIONS.map((section) => [section, profile[section]]),
  );

  if (result.privacy?.unknownAnswerBehavior === "ask_before_replying") {
    result.privacy.unknownAnswerBehavior = "ask_me";
  }

  return result;
};

const sendError = (res, error, action) => {
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "An instruction profile already exists.",
    });
  }

  console.error(`Failed to ${action} AI instructions:`, error);
  return res.status(500).json({
    success: false,
    message: `Failed to ${action} AI instructions.`,
  });
};

const getInstructions = async (req, res) => {
  try {
    const instructions = await AiInstructions.findOne({
      userId: req.user.id,
    }).lean();
    return res.status(200).json({
      success: true,
      instructions: toProfileResponse(instructions),
    });
  } catch (error) {
    return sendError(res, error, "fetch");
  }
};

const createInstructions = async (req, res) => {
  const { payload, error: payloadError } = getProfilePayload(req.body);
  if (payloadError) {
    return res.status(400).json({ success: false, message: payloadError });
  }

  const validationError = validateProfile(payload);
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  try {
    const existing = await AiInstructions.exists({ userId: req.user.id });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An instruction profile already exists. Update it instead.",
      });
    }

    const instructions = await AiInstructions.create({
      userId: req.user.id,
      ...payload,
      isCompleted: true,
    });
    return res.status(201).json({
      success: true,
      instructions: toProfileResponse(instructions),
    });
  } catch (error) {
    return sendError(res, error, "create");
  }
};

const updateInstructions = async (req, res) => {
  const { payload, error: payloadError } = getProfilePayload(req.body);
  if (payloadError) {
    return res.status(400).json({ success: false, message: payloadError });
  }

  const validationError = validateProfile(payload);
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  try {
    const instructions = await AiInstructions.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { ...payload, isCompleted: true } },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );
    return res.status(200).json({
      success: true,
      instructions: toProfileResponse(instructions),
    });
  } catch (error) {
    return sendError(res, error, "update");
  }
};

const deleteInstructions = async (req, res) => {
  try {
    const instructions = await AiInstructions.findOneAndDelete({
      userId: req.user.id,
    });
    if (!instructions) {
      return res.status(404).json({
        success: false,
        message: "No instruction profile was found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Instruction profile deleted.",
    });
  } catch (error) {
    return sendError(res, error, "delete");
  }
};

module.exports = {
  createInstructions,
  deleteInstructions,
  getInstructions,
  updateInstructions,
};
