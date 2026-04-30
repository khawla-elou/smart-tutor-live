/**
 * Middleware de gestion des erreurs centralisé
 */
const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  // Erreur de syntaxe JSON
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      message: 'JSON invalide dans le corps de la requête'
    });
  }

  // Erreur JWT
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      message: 'Token invalide ou expiré'
    });
  }

  // Erreur PostgreSQL
  if (err.code && err.code.startsWith('23')) {
    // Violation de contrainte
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'Conflit: cette ressource existe déjà'
      });
    }
    if (err.code === '23503') {
      return res.status(400).json({
        message: 'Référence invalide: l\'élément référencé n\'existe pas'
      });
    }
    if (err.code === '23514') {
      return res.status(400).json({
        message: 'Violation de contrainte de validation'
      });
    }
  }

  // Erreur personnalisée
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      message: err.message
    });
  }

  // Erreur par défaut (ne pas exposer les détails en production)
  const isDev = process.env.NODE_ENV === 'development';
  
  res.status(500).json({
    message: 'Erreur serveur interne',
    ...(isDev && { error: err.message, stack: err.stack })
  });
};

/**
 * Middleware pour capturer les routes non trouvées
 */
const notFoundHandler = (req, res) => {
  res.status(404).json({
    message: 'Route non trouvée',
    path: req.path,
    method: req.method
  });
};

module.exports = {
  errorHandler,
  notFoundHandler
};
