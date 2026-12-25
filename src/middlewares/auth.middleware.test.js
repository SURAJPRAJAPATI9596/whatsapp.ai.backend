const test = require("node:test");
const assert = require("node:assert/strict");
const { requireAuth } = require("./auth.middleware");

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

test("protected routes reject requests without a bearer token", async () => {
  const response = createResponse();
  let nextCalled = false;

  await requireAuth(
    { get: () => "" },
    response,
    () => {
      nextCalled = true;
    },
  );

  assert.equal(response.statusCode, 401);
  assert.equal(response.body.success, false);
  assert.equal(nextCalled, false);
});
