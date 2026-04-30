const express = require('express');
const router = express.Router();
const salleController = require('../controllers/salle.controller');
const { verifyToken, verifyEtudiant, verifyAdmin } = require('../middlewares/auth.middleware');
const { validateCreationSalle } = require('../middlewares/validation.middleware');

// Routes publiques avec authentification
router.get('/', verifyToken, salleController.getSallesDisponibles);
router.get('/mes-salles', verifyToken, salleController.getMesSalles);
router.get('/:id', verifyToken, salleController.getSalleById);

// Création de salle (étudiants uniquement)
router.post('/', verifyToken, verifyEtudiant, validateCreationSalle, salleController.creerSalle);

// Actions sur une salle
router.post('/:id/rejoindre', verifyToken, salleController.rejoindreSalle);
router.delete('/:id/quitter', verifyToken, salleController.quitterSalle);
router.put('/:id/fermer', verifyToken, salleController.fermerSalle);

module.exports = router;
