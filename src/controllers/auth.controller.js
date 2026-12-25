const authService = require("../services/auth.service");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sendAuthResult = (res, result, status = 200) =>
  res.status(status).json({ success: true, ...result });

const register = async (req, res, next) => {
  const { email, displayName, password } = req.body || {};
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !EMAIL_PATTERN.test(email.trim()) ||
    typeof displayName !== "string" ||
    displayName.trim().length < 2 ||
    displayName.trim().length > 80 ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Provide a valid email, a 2–80 character display name, and a password of 12–128 characters.",
    });
  }

  try {
    const result = await authService.register({ email, displayName, password });
    return sendAuthResult(res, result, 201);
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }
    return next(error);
  }
};

const login = async (req, res, next) => {
  const { email, password } = req.body || {};
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    email.length > 254 ||
    password.length > 128
  ) {
    return res.status(400).json({
      success: false,
      message: "A valid email and password are required.",
    });
  }

  try {
    const result = await authService.login({ email, password });
    if (!result) {
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect.",
      });
    }
    return sendAuthResult(res, result);
  } catch (error) {
    return next(error);
  }
};

const getCurrentUser = (req, res) =>
  res.status(200).json({ success: true, user: req.user });

const logout = async (req, res, next) => {
  try {
    await authService.logout(req.user.id);
    return res.status(200).json({ success: true });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getCurrentUser, login, logout, register };
