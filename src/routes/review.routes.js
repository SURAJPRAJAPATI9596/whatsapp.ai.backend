const express = require("express");
const reviewController = require("../controllers/review.controller");
const { requireAuth } = require("../middlewares/auth.middleware");
const { optionalAuth } = require("../middlewares/optional-auth.middleware");

const router = express.Router();

router.get("/", optionalAuth, reviewController.listReviews);
router.post("/", requireAuth, reviewController.createReview);
router.put("/:reviewId", requireAuth, reviewController.updateReview);
router.delete("/:reviewId", requireAuth, reviewController.deleteReview);

module.exports = router;
