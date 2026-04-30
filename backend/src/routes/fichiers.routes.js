const express = require('express');
const router = express.Router();
const { getFichiers, uploadFichier, supprimerFichier } = require('../controllers/fichiers.controller');
const authMiddleware = require('../middleware/auth.middleware');

router.use(authMiddleware.verifyToken);

router.get('/salle/:salle_id', getFichiers);
router.post('/', uploadFichier);
router.delete('/:id', supprimerFichier);

module.exports = router;