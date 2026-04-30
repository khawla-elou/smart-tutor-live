const express = require('express');
const router = express.Router();
const { getMessages, envoyerMessage, supprimerMessage } = require('../controllers/messages.controller');
const authMiddleware = require('../middleware/auth.middleware');

router.use(authMiddleware.verifyToken);

router.get('/:salle_id', getMessages);
router.post('/', envoyerMessage);
router.delete('/:id', supprimerMessage);

module.exports = router;
