const test = require("node:test");
const assert = require("node:assert/strict");
const reviewController = require("./review.controller");

const createResponse = () => ({
  statusCode: null,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("review creation rejects invalid ratings and blank review text", async () => {
  const response = createResponse();
  await reviewController.createReview(
    { body: { rating: 6, text: "Useful product" } },
    response,
    (error) => {
      throw error;
    },
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.success, false);
});

test("review creation rejects whitespace-only text", async () => {
  const response = createResponse();
  await reviewController.createReview(
    { body: { rating: 5, text: "   " } },
    response,
    (error) => {
      throw error;
    },
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /review text/i);
});
