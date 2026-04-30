const express = require('express');
const router = express.Router();
const { rejoindreSalle, quitterSalle, exitSalle, getMembres, getParticipationsParSalle, getMesParticipations } = require('../controllers/participations.controller');
const authMiddleware = require('../middleware/auth.middleware');

router.use(authMiddleware.verifyToken);

router.post('/', rejoindreSalle);
router.get('/salle/:salle_id', getParticipationsParSalle);
router.get('/:salle_id/membres', getMembres);
router.get('/mes-salles', getMesParticipations);
router.delete('/:salle_id/quitter', quitterSalle);
router.delete('/:salle_id/exit', exitSalle);

module.exports = router;
