const jwt = require("jsonwebtoken");

// Hard auth
const requireAuth = (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({
      error: "Login required",
    });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);

    next();
  } catch (err) {
    return res.status(401).json({
      error: "Invalid token",
    });
  }
};

// Soft auth
const optionalAuth = (req, res, next) => {
  const token = req.cookies.token;

  if (token) {
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {}
  }

  next();
};

module.exports = {
  requireAuth,
  optionalAuth,
};
