const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token)
    return res.status(401).json({ message: 'Token manquant' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ message: 'Token invalide ou expiré' });
  }
};

const verifyAdmin = (req, res, next) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
  next();
};

const verifyTuteur = async (req, res, next) => {
  if (req.user.role !== 'tuteur')
    return res.status(403).json({ message: 'Accès réservé aux tuteurs' });
  
  // Vérifier que le tuteur est actif (statut = ACTIVE)
  try {
    const tuteur = await pool.query(
      'SELECT statut FROM tuteurs WHERE id = $1',
      [req.user.id]
    );
    if (tuteur.rows.length === 0)
      return res.status(403).json({ message: 'Profil tuteur non trouvé' });
    if (tuteur.rows[0].statut !== 'ACTIVE')
      return res.status(403).json({ message: 'Compte en attente de validation' });
    next();
  } catch (err) {
    return res.status(500).json({ message: 'Erreur de vérification' });
  }
};

const verifyRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role))
      return res.status(403).json({ message: 'Accès refusé' });
    next();
  };
};

module.exports = { verifyToken, verifyAdmin, verifyTuteur, verifyRole };
