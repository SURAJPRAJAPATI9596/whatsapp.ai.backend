const mongoose = require("mongoose");

const ReviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: Number.isInteger,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 1500,
    },
  },
  { timestamps: true, versionKey: false },
);

ReviewSchema.index({ userId: 1 }, { unique: true });
ReviewSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Review", ReviewSchema);
