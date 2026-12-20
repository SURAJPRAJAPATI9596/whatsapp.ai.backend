const test = require("node:test");
const assert = require("node:assert/strict");
const chatPrompt = require("../prompts/chat.promtps");
const { resolveContactSettings } = require("./instructions.service");

test("fully populated instructions include all relevant prompt sections", () => {
  const prompt = chatPrompt({
    conversation: "Contact: What are you working on?",
    aiInstructions: {
      profile: {
        fullName: "Alex Morgan",
        preferredName: "Alex",
        role: "Designer",
        organization: "Studio",
        location: "Delhi",
        education: "Design graduate",
        languages: ["English", "Hindi"],
        aboutMe: "I enjoy building useful products.",
      },
      professional: {
        profession: "Product designer",
        skills: ["Research", "Prototyping"],
        experienceLevel: "Mid-level",
        careerGoals: "Lead product design.",
        projects: [
          {
            projectName: "Portfolio",
            description: "Personal work showcase",
            technologies: ["React"],
            status: "Completed",
          },
        ],
      },
      communication: {
        preferredTone: "Friendly",
        replyLength: "Short",
        languagePreference: "English",
        emojiUsage: "Occasionally",
        formality: "Casual",
        additionalInstructions: "Use plain language.",
      },
      privacy: {
        topicsToDiscuss: ["Design"],
        topicsToAvoid: ["Salary"],
        thingsNeverToSay: "Do not disclose private addresses.",
        canSharePersonalInformation: false,
        canMakeCommitments: false,
        unknownAnswerBehavior: "cautious_response",
        guardrails: {
          autoReplyWhenUncertain: false,
          summarizeLongThreads: true,
          confirmFinancialDetails: true,
        },
      },
      recentActivity: {
        currentlyWorkingOn: "A mobile app",
        recentActivities: [{ title: "User interviews", details: "This week" }],
        priorities: ["Research"],
        lookingFor: ["Feedback"],
        upcomingPlans: "Review the prototype",
      },
    },
    contactSettings: {
      hasMatchingRule: true,
      relationship: "Client",
      preferredTone: "Professional",
      replyLength: "Balanced",
      customInstructions: "Keep it courteous.",
    },
  });

  for (const value of [
    "Alex Morgan",
    "Delhi",
    "English",
    "Product designer",
    "Portfolio",
    "Friendly",
    "Salary",
    "A mobile app",
    "User interviews",
    "Client",
    "Professional",
    "Keep it courteous.",
  ]) {
    assert.ok(prompt.includes(value), `Expected prompt to contain ${value}`);
  }
});

test("missing and partial instructions use safe defaults without inventing facts", () => {
  const missingPrompt = chatPrompt({
    conversation: "",
    aiInstructions: null,
    contactSettings: null,
  });

  assert.match(missingPrompt, /Preferred tone: "Auto"/);
  assert.match(missingPrompt, /Reply length: "Balanced"/);
  assert.match(missingPrompt, /Permission to share personal information: false/);
  assert.match(missingPrompt, /No conversation context is available/);
  assert.doesNotMatch(missingPrompt, /About the account owner:|Projects:|undefined/);

  const partialPrompt = chatPrompt({
    conversation: "Contact: Hello",
    aiInstructions: {
      profile: null,
      professional: {
        skills: ["Node.js", null, 3],
        projects: [null, { description: "A small tool" }],
      },
      communication: { preferredTone: "Not a supported tone", replyLength: "Short" },
      privacy: { canSharePersonalInformation: false },
      recentActivity: { recentActivities: null },
      contactSettings: null,
    },
  });

  assert.match(partialPrompt, /Skills: \["Node\.js"\]/);
  assert.match(partialPrompt, /"description":"A small tool"/);
  assert.match(partialPrompt, /Preferred tone: "Auto"/);
  assert.match(partialPrompt, /Reply length: "Short"/);
  assert.doesNotMatch(partialPrompt, /undefined|null/);
});

test("only an enabled exact-ID contact rule supplies contact overrides", () => {
  const instructions = {
    contactSettings: {
      useDefaultForAllContacts: true,
      rules: [
        {
          contactId: "12345@c.us",
          enabled: false,
          preferredTone: "Professional",
        },
        {
          contactId: "12345@c.us",
          enabled: true,
          relationship: "Friend",
          preferredTone: "Friendly",
          replyLength: "Short",
          customInstructions: "Use a familiar tone.",
        },
        {
          contactId: "other@c.us",
          enabled: true,
          preferredTone: "Formal",
        },
      ],
    },
    communication: { preferredTone: "Professional", replyLength: "Detailed" },
  };

  const matched = resolveContactSettings(instructions, "12345@c.us");
  assert.equal(matched.useDefaultForAllContacts, true);
  assert.equal(matched.hasMatchingRule, true);
  assert.equal(matched.relationship, "Friend");
  assert.equal(matched.preferredTone, "Friendly");
  assert.equal(matched.replyLength, "Short");
  assert.equal(matched.customInstructions, "Use a familiar tone.");
  assert.equal(Object.hasOwn(matched, "profile"), false);

  const unmatched = resolveContactSettings(instructions, "no-rule@c.us");
  assert.equal(unmatched.hasMatchingRule, false);
  assert.equal(unmatched.preferredTone, "");
  assert.equal(unmatched.replyLength, "");

  const missingEnabledFlag = resolveContactSettings(
    {
      contactSettings: {
        rules: [{ contactId: "12345@c.us", preferredTone: "Friendly" }],
      },
    },
    "12345@c.us",
  );
  assert.equal(missingEnabledFlag.hasMatchingRule, false);
});

test("contact overrides appear separately from the owner's default preferences", () => {
  const prompt = chatPrompt({
    conversation: "Contact: Are you free?",
    aiInstructions: {
      profile: { preferredName: "Alex" },
      communication: {
        preferredTone: "Professional",
        replyLength: "Detailed",
      },
    },
    contactSettings: {
      hasMatchingRule: true,
      relationship: "Friend",
      preferredTone: "Friendly",
      replyLength: "Short",
      customInstructions: "Keep it relaxed.",
    },
  });

  assert.match(prompt, /Preferred tone: "Professional"/);
  assert.match(prompt, /Reply length: "Detailed"/);
  assert.match(prompt, /Preferences for this contact:[\s\S]*Preferred tone: "Friendly"/);
  assert.match(prompt, /Custom instructions: "Keep it relaxed\."/);
});
