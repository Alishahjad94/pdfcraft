const jwt = require('jsonwebtoken');
const { prepareGet } = require('../db');

// Required auth - returns 401 if no valid token
const requireAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const user = prepareGet('SELECT id, email, name, plan FROM users WHERE id = ?', [decoded.userId]);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// Optional auth - attaches user if token present
const optionalAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = prepareGet('SELECT id, email, name, plan FROM users WHERE id = ?', [decoded.userId]);
      if (user) req.user = user;
    }
  } catch (error) {
    // Silently continue
  }
  next();
};

// Check premium
const requirePremium = (req, res, next) => {
  if (!req.user || req.user.plan === 'free') {
    return res.status(403).json({ error: 'Premium plan required' });
  }
  next();
};

module.exports = { requireAuth, optionalAuth, requirePremium };
