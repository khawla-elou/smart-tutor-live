const express = require('express');
const router = express.Router();
const invitationController = require('../controllers/invitation.controller');
const { verifyToken, verifyTuteur } = require('../middlewares/auth.middleware');
const { validateInvitation } = require('../middlewares/validation.middleware');

// Invitations
router.get('/recues', verifyToken, invitationController.getInvitationsRecues);
router.get('/envoyees', verifyToken, invitationController.getInvitationsEnvoyees);
router.get('/demandes', verifyToken, invitationController.getDemandesEnAttente);

// Envoyer des invitations
router.post('/tuteur', verifyToken, validateInvitation, invitationController.inviterTuteur);
router.post('/etudiant', verifyToken, validateInvitation, invitationController.inviterEtudiant);

// Faire une demande
router.post('/demander', verifyToken, invitationController.demanderRejoindre);

// Répondre à une invitation/demande
router.put('/:id/accepter', verifyToken, invitationController.accepterInvitation);
router.put('/:id/refuser', verifyToken, invitationController.refuserInvitation);
router.put('/:id/traiter', verifyToken, invitationController.traiterDemande);

module.exports = router;
