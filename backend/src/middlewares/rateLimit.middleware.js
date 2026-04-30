const rateLimit = require('express-rate-limit');

/**
 * Rate limiter pour l'authentification (prévention brute force)
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 tentatives par fenêtre
  skipSuccessfulRequests: true, // Ne pas compter les succès
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      message: 'Trop de tentatives. Réessayez dans 15 minutes.',
      retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
    });
  }
});

/**
 * Rate limiter général pour l'API
 */
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // 100 requêtes par minute
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      message: 'Trop de requêtes. Veuillez ralentir.'
    });
  }
});

/**
 * Rate limiter strict pour les opérations sensibles
 */
const strictLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 heure
  max: 10, // 10 requêtes par heure
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      message: 'Quota d\'opérations dépassé. Réessayez plus tard.'
    });
  }
});

module.exports = {
  authLimiter,
  apiLimiter,
  strictLimiter
};
