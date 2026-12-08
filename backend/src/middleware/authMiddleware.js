const jwt = require('jsonwebtoken');

// Returns the secret key used to sign and verify JWT tokens.
function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0) {
    return process.env.JWT_SECRET.trim();
  }

  return 'sudu-local-dev-jwt-secret-change-in-production';
}


// Express middleware that checks for a valid "Authorization: Bearer <token>" header.
// Blocks missing, fake, or expired tokens with HTTP 401.
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || typeof authHeader !== 'string') {
    return res.status(401).json({
      error: 'Authentication required. Please sign in.',
    });
  }

  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Invalid authorization header format. Expected "Bearer <token>".',
    });
  }

  const token = authHeader.slice(7).trim();

  if (token.length === 0) {
    return res.status(401).json({
      error: 'Authentication token is missing.',
    });
  }

  try {
    const decodedUser = jwt.verify(token, getJwtSecret());
    req.user = decodedUser;
    return next();
  } catch (error) {
    return res.status(401).json({
      error: 'Invalid or expired session token. Please sign in again.',
    });
  }
}

module.exports = {
  getJwtSecret,
  requireAuth,
};