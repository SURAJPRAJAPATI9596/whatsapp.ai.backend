const mongoose = require("mongoose");
const reviewService = require("../services/review.service");

const validateReview = (body) => {
  const rating = body?.rating;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Rating must be an integer from 1 to 5." };
  }
  if (!text || text.length > 1500) {
    return { error: "Review text must contain 1 to 1500 characters." };
  }
  return { review: { rating, text } };
};

const listReviews = async (req, res, next) => {
  try {
    const reviews = await reviewService.listReviews(req.user?.id || null);
    return res.status(200).json({ success: true, reviews });
  } catch (error) {
    return next(error);
  }
};

const createReview = async (req, res, next) => {
  const { review, error } = validateReview(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  try {
    const created = await reviewService.createReview(req.user.id, review);
    return res.status(201).json({ success: true, review: created });
  } catch (requestError) {
    if (requestError.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You already submitted a review. Edit your existing review.",
      });
    }
    return next(requestError);
  }
};

const updateReview = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.reviewId)) {
    return res.status(400).json({ success: false, message: "Invalid review ID." });
  }
  const { review, error } = validateReview(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  try {
    const updated = await reviewService.updateReview(
      req.user.id,
      req.params.reviewId,
      review,
    );
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Review not found.",
      });
    }
    return res.status(200).json({ success: true, review: updated });
  } catch (requestError) {
    return next(requestError);
  }
};

const deleteReview = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.reviewId)) {
    return res.status(400).json({ success: false, message: "Invalid review ID." });
  }
  try {
    const deleted = await reviewService.deleteReview(
      req.user.id,
      req.params.reviewId,
    );
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Review not found.",
      });
    }
    return res.status(200).json({ success: true });
  } catch (error) {
    return next(error);
  }
};

module.exports = { createReview, deleteReview, listReviews, updateReview };
