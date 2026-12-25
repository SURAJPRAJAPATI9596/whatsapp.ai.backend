const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const { hashPassword, verifyPassword } = require("../utils/password.utils");

const TOKEN_ISSUER = "conversa-api";
const TOKEN_AUDIENCE = "conversa-app";
const TOKEN_LIFETIME = "12h";

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (typeof secret !== "string" || Buffer.byteLength(secret) < 32) {
    throw new Error("JWT_SECRET must contain at least 32 bytes.");
  }
  return secret;
};

const serializeUser = (user) => ({
  id: String(user._id),
  email: user.email,
  displayName: user.displayName,
});

const createAccessToken = (user) =>
  jwt.sign(
    {
      sub: String(user._id),
      ver: user.sessionVersion || 0,
    },
    getJwtSecret(),
    {
      audience: TOKEN_AUDIENCE,
      expiresIn: TOKEN_LIFETIME,
      issuer: TOKEN_ISSUER,
    },
  );

const register = async ({ email, displayName, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.create({
    email: normalizedEmail,
    displayName: displayName.trim(),
    passwordHash: await hashPassword(password),
  });

  return {
    token: createAccessToken(user),
    user: serializeUser(user),
  };
};

const login = async ({ email, password }) => {
  const user = await User.findOne({
    email: email.trim().toLowerCase(),
  }).select("+passwordHash +sessionVersion");

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return null;
  }

  return {
    token: createAccessToken(user),
    user: serializeUser(user),
  };
};

const authenticateToken = async (token) => {
  const claims = jwt.verify(token, getJwtSecret(), {
    audience: TOKEN_AUDIENCE,
    issuer: TOKEN_ISSUER,
  });
  if (
    !claims ||
    typeof claims !== "object" ||
    typeof claims.sub !== "string" ||
    !Number.isSafeInteger(claims.ver)
  ) {
    return null;
  }

  const user = await User.findById(claims.sub).select("+sessionVersion");
  if (!user || user.sessionVersion !== claims.ver) {
    return null;
  }

  return serializeUser(user);
};

const logout = async (userId) => {
  await User.updateOne({ _id: userId }, { $inc: { sessionVersion: 1 } });
};

module.exports = {
  authenticateToken,
  login,
  logout,
  register,
  serializeUser,
};
