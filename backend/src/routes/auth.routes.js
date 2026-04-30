const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { verifyToken, verifyAdmin } = require('../middlewares/auth.middleware');
const { validateInscription, validateConnexion } = require('../middlewares/validation.middleware');
const { authLimiter } = require('../middlewares/rateLimit.middleware');

// Routes publiques avec rate limiting
router.post('/inscription', authLimiter, validateInscription, authController.inscription);
router.post('/connexion', authLimiter, validateConnexion, authController.connexion);

// Routes protégées
router.get('/me', verifyToken, authController.getMe);

// Routes pour les tuteurs (accès aux tuteurs actifs)
router.get('/tuteurs', verifyToken, authController.getAllTuteurs);

// Routes admin uniquement
router.get('/users', verifyToken, verifyAdmin, authController.getAllUsers);
router.get('/tuteurs/pending', verifyToken, verifyAdmin, authController.getPendingTuteurs);
router.put('/tuteurs/:id/validate', verifyToken, verifyAdmin, authController.validateTuteur);
router.put('/users/:id/toggle', verifyToken, verifyAdmin, authController.toggleUserBlock);
router.delete('/users/:id', verifyToken, verifyAdmin, authController.deleteUser);
router.get('/stats', verifyToken, verifyAdmin, authController.getStats);

module.exports = router;
