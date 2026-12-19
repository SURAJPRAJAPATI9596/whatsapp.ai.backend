const mongoose = require("mongoose");

const AiInstructionsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
      unique: true,
    },

    // About Me (Mandatory)
    profile: {
      fullName: { type: String, default: "" },
      preferredName: { type: String, default: "" },
      role: { type: String, default: "" },
      organization: { type: String, default: "" },
      location: { type: String, default: "" },
      education: { type: String, default: "" },
      languages: { type: [String], default: [] },
      aboutMe: { type: String, default: "" },
    },

    // Professional Information (Optional)
    professional: {
      profession: { type: String, default: "" },
      organization: { type: String, default: "" },
      education: { type: String, default: "" },
      skills: { type: [String], default: [] },
      experienceLevel: { type: String, default: "" },
      careerGoals: { type: String, default: "" },

      projects: [
        {
          id: { type: String, default: "" },
          projectName: { type: String, default: "" },
          description: { type: String, default: "" },
          technologies: { type: [String], default: [] },
          status: {
            type: String,
            enum: ["Planning", "In Progress", "Completed"],
            default: "Planning",
          },
        },
      ],
    },

    // Communication Style (Mandatory)
    communication: {
      preferredTone: { type: String, default: "" },
      replyLength: { type: String, default: "" },
      languagePreference: { type: String, default: "" },
      emojiUsage: { type: String, default: "" },
      formality: { type: String, default: "" },
      additionalInstructions: { type: String, default: "" },
    },

    // Privacy & Boundaries (Optional)
    privacy: {
      topicsToDiscuss: { type: [String], default: [] },
      topicsToAvoid: { type: [String], default: [] },
      thingsNeverToSay: { type: String, default: "" },

      canSharePersonalInformation: { type: Boolean, default: false },
      canMakeCommitments: { type: Boolean, default: false },

      unknownAnswerBehavior: {
        type: String,
        enum: ["respond_honestly", "ask_me", "ask_before_replying", "cautious_response"],
        default: "respond_honestly",
      },

      guardrails: {
        autoReplyWhenUncertain: { type: Boolean, default: false },
        summarizeLongThreads: { type: Boolean, default: true },
        confirmFinancialDetails: { type: Boolean, default: true },
      },
    },

    // Recent Activity (Optional)
    recentActivity: {
      currentlyWorkingOn: { type: String, default: "" },

      recentActivities: [
        {
          id: { type: String, default: "" },
          title: { type: String, default: "" },
          details: { type: String, default: "" },
        },
      ],

      priorities: { type: [String], default: [] },
      lookingFor: { type: [String], default: [] },
      upcomingPlans: { type: String, default: "" },
    },

    // Contact-Specific Settings (Mandatory)
    contactSettings: {
      useDefaultForAllContacts: { type: Boolean, default: false },

      rules: [
        {
          id: { type: String, default: "" },
          contactId: { type: String, default: "" },
          relationship: { type: String, default: "" },
          otherRelationship: { type: String, default: "" },
          preferredTone: { type: String, default: "" },
          replyLength: { type: String, default: "" },
          customInstructions: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
    },

    // Profile Completion
    isCompleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

module.exports = mongoose.model("AiInstructions", AiInstructionsSchema);
