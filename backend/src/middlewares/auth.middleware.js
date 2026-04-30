const jwt = require('jsonwebtoken');
const pool = require('../config/database');

/**
 * Vérifie le token JWT dans le header Authorization
 */
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ message: 'Token manquant' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Vérifier si l'utilisateur existe toujours et n'est pas bloqué
    const userResult = await pool.query(
      'SELECT id, role, est_bloque FROM utilisateur WHERE id = $1',
      [decoded.id]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ message: 'Utilisateur non trouvé' });
    }

    const user = userResult.rows[0];

    if (user.est_bloque) {
      return res.status(403).json({ message: 'Compte bloqué. Contactez un administrateur.' });
    }

    req.user = {
      id: user.id,
      role: user.role,
      ...decoded
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expiré' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(403).json({ message: 'Token invalide' });
    }
    console.error('Auth middleware error:', err);
    return res.status(500).json({ message: 'Erreur d\'authentification' });
  }
};

/**
 * Vérifie que l'utilisateur est un administrateur général
 */
const verifyAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
  }
  next();
};

/**
 * Vérifie que l'utilisateur est un tuteur avec statut ACTIVE
 */
const verifyTuteur = async (req, res, next) => {
  if (req.user.role !== 'tuteur') {
    return res.status(403).json({ message: 'Accès réservé aux tuteurs' });
  }

  try {
    const tuteur = await pool.query(
      'SELECT statut FROM tuteur WHERE id = $1',
      [req.user.id]
    );

    if (tuteur.rows.length === 0) {
      return res.status(403).json({ message: 'Profil tuteur non trouvé' });
    }

    if (tuteur.rows[0].statut !== 'ACTIVE') {
      return res.status(403).json({ message: 'Compte en attente de validation' });
    }

    next();
  } catch (err) {
    console.error('Tuteur verification error:', err);
    return res.status(500).json({ message: 'Erreur de vérification' });
  }
};

/**
 * Vérifie que l'utilisateur est un étudiant
 */
const verifyEtudiant = (req, res, next) => {
  if (req.user.role !== 'etudiant') {
    return res.status(403).json({ message: 'Accès réservé aux étudiants' });
  }
  next();
};

/**
 * Vérifie que l'utilisateur a l'un des rôles spécifiés
 */
const verifyRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }
    next();
  };
};

/**
 * Middleware pour Socket.IO - Authentification via token
 */
const socketAuth = async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    
    if (!token) {
      return next(new Error('Token manquant'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const userResult = await pool.query(
      'SELECT id, role, est_bloque, prenom, nom FROM utilisateur WHERE id = $1',
      [decoded.id]
    );

    if (userResult.rows.length === 0) {
      return next(new Error('Utilisateur non trouvé'));
    }

    const user = userResult.rows[0];

    if (user.est_bloque) {
      return next(new Error('Compte bloqué'));
    }

    socket.user = {
      id: user.id,
      role: user.role,
      prenom: user.prenom,
      nom: user.nom
    };

    next();
  } catch (err) {
    console.error('Socket auth error:', err);
    next(new Error('Authentification échouée'));
  }
};

module.exports = {
  verifyToken,
  verifyAdmin,
  verifyTuteur,
  verifyEtudiant,
  verifyRole,
  socketAuth
};
