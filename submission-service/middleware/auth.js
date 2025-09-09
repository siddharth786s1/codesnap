const jwt = require('jsonwebtoken');

// JWT Secret from environment variables
const JWT_SECRET = process.env.JWT_SECRET;

// Error messages
const ERROR_MESSAGES = {
  NO_TOKEN: 'Authentication required. No token provided.',
  INVALID_FORMAT: 'Invalid token format. Use "Bearer <token>".',
  EXPIRED: 'Your session has expired. Please log in again.',
  INVALID: 'Invalid authentication token.',
  MALFORMED: 'Malformed authentication token.'
};

/**
 * Authentication middleware to verify JWT tokens
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
function authenticateJWT(req, res, next) {
  // Get authorization header
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: ERROR_MESSAGES.NO_TOKEN });
  }

  // Check format
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: ERROR_MESSAGES.INVALID_FORMAT });
  }

  const token = parts[1];

  try {
    // Verify token
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'], // Only allow HS256 algorithm
      maxAge: '1d'          // Fail if token is older than 1 day
    });
    
    // Check required claims
    if (!decoded.id || !decoded.username) {
      return res.status(401).json({ error: ERROR_MESSAGES.MALFORMED });
    }
    
    // Attach user info to request object
    req.user = {
      id: decoded.id,
      username: decoded.username,
      email: decoded.email
    };
    
    next();
  } catch (error) {
    console.error('JWT verification error:', error.name);
    
    // Handle specific errors
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: ERROR_MESSAGES.EXPIRED });
    } else if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: ERROR_MESSAGES.INVALID });
    }
    
    // Generic error
    return res.status(401).json({ error: ERROR_MESSAGES.INVALID });
  }
}

/**
 * Optional authentication middleware - doesn't require authentication
 * but will parse and attach user info if token is present and valid
 */
function optionalAuthenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    req.user = null;
    return next();
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    req.user = null;
    return next();
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: decoded.id,
      username: decoded.username,
      email: decoded.email
    };
  } catch (error) {
    req.user = null;
  }
  
  next();
}

module.exports = {
  authenticateJWT,
  optionalAuthenticateJWT,
  JWT_SECRET
};
