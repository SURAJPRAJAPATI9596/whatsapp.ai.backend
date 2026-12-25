const { authenticateToken } = require("../services/auth.service");

const optionalAuth = async (req, res, next) => {
  const authorization = req.get("authorization") || "";
  if (!authorization) {
    return next();
  }
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);
  if (!match) {
    return res.status(401).json({
      success: false,
      message: "The access token is invalid or expired.",
    });
  }

  try {
    const user = await authenticateToken(match[1]);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "The access token is invalid or expired.",
      });
    }
    req.user = user;
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "The access token is invalid or expired.",
      });
    }
    return next(error);
  }
};

module.exports = { optionalAuth };
