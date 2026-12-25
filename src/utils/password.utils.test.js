const test = require("node:test");
const assert = require("node:assert/strict");
const { hashPassword, verifyPassword } = require("./password.utils");

test("password hashes verify only the original password", async () => {
  const password = "correct horse battery staple";
  const encoded = await hashPassword(password);

  assert.notEqual(encoded, password);
  assert.equal(await verifyPassword(password, encoded), true);
  assert.equal(await verifyPassword("different password", encoded), false);
});

test("malformed password hashes are rejected", async () => {
  assert.equal(await verifyPassword("password", "invalid"), false);
  assert.equal(await verifyPassword("password", "scrypt$not-hex$00"), false);
});
