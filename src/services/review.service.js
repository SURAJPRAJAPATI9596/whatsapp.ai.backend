const Review = require("../models/review.model");

const serializeReview = (review, currentUserId) => ({
  id: String(review._id),
  reviewer:
    typeof review.userId === "object"
      ? review.userId.displayName || "Conversa user"
      : "Conversa user",
  rating: review.rating,
  text: review.text,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
  isMine:
    Boolean(currentUserId) &&
    String(
      typeof review.userId === "object" ? review.userId._id : review.userId,
    ) === String(currentUserId),
});

const listReviews = async (currentUserId = null) => {
  const reviews = await Review.find()
    .populate({ path: "userId", select: "displayName" })
    .sort({ createdAt: -1 })
    .lean();
  reviews.sort((first, second) => {
    const firstMine = String(first.userId?._id || first.userId) === String(currentUserId);
    const secondMine =
      String(second.userId?._id || second.userId) === String(currentUserId);
    return Number(secondMine) - Number(firstMine);
  });
  return reviews.map((review) => serializeReview(review, currentUserId));
};

const createReview = async (userId, review) => {
  const created = await Review.create({ userId, ...review });
  await created.populate({ path: "userId", select: "displayName" });
  return serializeReview(created.toObject(), userId);
};

const updateReview = async (userId, reviewId, updates) => {
  const review = await Review.findOneAndUpdate(
    { _id: reviewId, userId },
    { $set: updates },
    { new: true, runValidators: true },
  )
    .populate({ path: "userId", select: "displayName" })
    .lean();
  return review ? serializeReview(review, userId) : null;
};

const deleteReview = async (userId, reviewId) =>
  Review.findOneAndDelete({ _id: reviewId, userId });

module.exports = { createReview, deleteReview, listReviews, updateReview };
