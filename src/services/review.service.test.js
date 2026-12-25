const test = require("node:test");
const assert = require("node:assert/strict");
const Review = require("../models/review.model");
const reviewService = require("./review.service");

test("review updates are scoped to the authenticated owner", async (t) => {
  let updateFilter;
  t.mock.method(Review, "findOneAndUpdate", (filter) => {
    updateFilter = filter;
    return {
      populate() {
        return {
          lean: async () => ({
            _id: "review-1",
            userId: { _id: "user-1", displayName: "Taylor" },
            rating: 4,
            text: "Updated",
          }),
        };
      },
    };
  });

  const review = await reviewService.updateReview("user-1", "review-1", {
    rating: 4,
    text: "Updated",
  });

  assert.deepEqual(updateFilter, { _id: "review-1", userId: "user-1" });
  assert.equal(review.isMine, true);
});

test("review deletion is scoped to the authenticated owner", async (t) => {
  let deleteFilter;
  t.mock.method(Review, "findOneAndDelete", async (filter) => {
    deleteFilter = filter;
    return null;
  });

  await reviewService.deleteReview("user-2", "review-1");

  assert.deepEqual(deleteFilter, { _id: "review-1", userId: "user-2" });
});
