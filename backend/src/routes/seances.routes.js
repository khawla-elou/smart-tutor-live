const express = require('express');
const router = express.Router();
const seanceController = require('../controllers/seance.controller');
const { verifyToken, verifyTuteur } = require('../middlewares/auth.middleware');
const { validateCreationSeance } = require('../middlewares/validation.middleware');

// Routes pour tuteurs
router.post('/', verifyToken, verifyTuteur, validateCreationSeance, seanceController.planifierSeance);
router.get('/creneaux-disponibles', verifyToken, seanceController.getCreneauxDisponibles);

// Routes pour tous les utilisateurs authentifiés
router.get('/mes-seances', verifyToken, seanceController.getMesSeances);
router.get('/salle/:salleId', verifyToken, seanceController.getSeancesSalle);

// Gestion des séances (tuteurs)
router.put('/:id/reporter', verifyToken, verifyTuteur, seanceController.reporterSeance);
router.put('/:id/annuler', verifyToken, verifyTuteur, seanceController.annulerSeance);
router.put('/:id/demarrer', verifyToken, verifyTuteur, seanceController.demarrerSeance);
router.put('/:id/terminer', verifyToken, verifyTuteur, seanceController.terminerSeance);

module.exports = router;
