const { promisify } = require("node:util");
const { randomBytes, scrypt: scryptCallback, timingSafeEqual } = require("node:crypto");

const scrypt = promisify(scryptCallback);
const SALT_BYTES = 16;
const KEY_BYTES = 64;

const hashPassword = async (password) => {
  const salt = randomBytes(SALT_BYTES);
  const key = await scrypt(password, salt, KEY_BYTES);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
};

const verifyPassword = async (password, encodedHash) => {
  const [algorithm, saltHex, keyHex] = String(encodedHash || "").split("$");
  if (algorithm !== "scrypt" || !saltHex || !keyHex) {
    return false;
  }

  const expected = Buffer.from(keyHex, "hex");
  if (expected.length !== KEY_BYTES) {
    return false;
  }

  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), KEY_BYTES);
  return timingSafeEqual(expected, actual);
};

module.exports = { hashPassword, verifyPassword };
