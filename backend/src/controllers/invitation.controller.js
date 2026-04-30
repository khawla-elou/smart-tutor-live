const invitationService = require('../services/invitation.service');
const pool = require('../config/database');

/**
 * Contrôleur de gestion des invitations
 */

exports.inviterTuteur = async (req, res, next) => {
  const { salle_id, tuteur_id } = req.body;
  const expediteurId = req.user.id;

  try {
    const result = await invitationService.inviterTuteur(
      salle_id, expediteurId, tuteur_id
    );

    res.status(201).json({
      message: 'Invitation envoyée au tuteur',
      ...result
    });
  } catch (err) {
    next(err);
  }
};

exports.inviterEtudiant = async (req, res, next) => {
  const { salle_id, etudiant_id } = req.body;
  const expediteurId = req.user.id;

  try {
    const result = await invitationService.inviterEtudiant(
      salle_id, expediteurId, etudiant_id
    );

    res.status(201).json({
      message: 'Invitation envoyée à l\'étudiant',
      ...result
    });
  } catch (err) {
    next(err);
  }
};

exports.demanderRejoindre = async (req, res, next) => {
  const { salle_id } = req.body;
  const demandeurId = req.user.id;

  try {
    const result = await invitationService.demanderRejoindre(
      salle_id, demandeurId
    );

    res.status(201).json({
      message: 'Demande envoyée avec succès',
      ...result
    });
  } catch (err) {
    next(err);
  }
};

exports.accepterInvitation = async (req, res, next) => {
  const { id } = req.params;
  const { confirm_replacement } = req.body;
  const destinataireId = req.user.id;

  try {
    const result = await invitationService.accepterInvitation(
      id, destinataireId, confirm_replacement
    );

    if (result.needsConfirmation) {
      return res.status(200).json({
        needsConfirmation: true,
        message: result.message,
        currentTuteurId: result.currentTuteurId
      });
    }

    res.json({
      message: 'Invitation acceptée avec succès',
      ...result
    });
  } catch (err) {
    next(err);
  }
};

exports.refuserInvitation = async (req, res, next) => {
  const { id } = req.params;
  const destinataireId = req.user.id;

  try {
    const result = await invitationService.refuserInvitation(id, destinataireId);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.getInvitationsRecues = async (req, res, next) => {
  try {
    const invitations = await invitationService.getInvitationsRecues(req.user.id);
    res.json(invitations);
  } catch (err) {
    next(err);
  }
};

exports.getInvitationsEnvoyees = async (req, res, next) => {
  try {
    const invitations = await invitationService.getInvitationsEnvoyees(req.user.id);
    res.json(invitations);
  } catch (err) {
    next(err);
  }
};

exports.getDemandesEnAttente = async (req, res, next) => {
  // Pour les admins de salle: voir les demandes en attente pour leurs salles
  try {
    const result = await pool.query(
      `SELECT i.*, 
              s.nom as salle_nom,
              u.prenom as demandeur_prenom,
              u.nom as demandeur_nom,
              u.role as demandeur_role
       FROM invitation i
       JOIN salle s ON i.salle_id = s.id
       JOIN utilisateur u ON i.expediteur_id = u.id
       JOIN participation p ON s.id = p.salle_id
       WHERE i.destinataire_id = $1 
         AND i.statut = 'EN_ATTENTE'
         AND p.utilisateur_id = $1
         AND p.role = 'ADMIN'
       ORDER BY i.date_envoi DESC`,
      [req.user.id]
    );
    
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

exports.traiterDemande = async (req, res, next) => {
  // Accepter ou refuser une demande (pour les admins)
  const { id } = req.params;
  const { action } = req.body; // 'accept' ou 'reject'
  const adminId = req.user.id;

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    // Vérifier que l'utilisateur est admin de la salle concernée
    const demandeCheck = await client.query(
      `SELECT i.*, s.createur_id, p.role as user_role
       FROM invitation i
       JOIN salle s ON i.salle_id = s.id
       JOIN participation p ON s.id = p.salle_id AND p.utilisateur_id = $2
       WHERE i.id = $1 AND i.destinataire_id = $2`,
      [id, adminId]
    );

    if (demandeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Demande non trouvée' });
    }

    const demande = demandeCheck.rows[0];

    if (demande.user_role !== 'ADMIN') {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Seul l\'admin peut traiter les demandes' });
    }

    if (action === 'accept') {
      // Accepter la demande
      if (demande.type_invitation === 'VERS_TUTEUR') {
        // Vérifier si un tuteur existe déjà
        const tuteurCheck = await client.query(
          'SELECT tuteur_id FROM salle WHERE id = $1',
          [demande.salle_id]
        );
        
        const currentTuteur = tuteurCheck.rows[0]?.tuteur_id;
        
        // Remplacer ou assigner le tuteur
        await client.query(
          `UPDATE salle SET tuteur_id = $1, statut = 'ACTIVE_AVEC_TUTEUR' WHERE id = $2`,
          [demande.expediteur_id, demande.salle_id]
        );

        // Ajouter/mettre à jour la participation
        await client.query(
          `INSERT INTO participation (utilisateur_id, salle_id, role)
           VALUES ($1, $2, 'CO_ADMIN')
           ON CONFLICT (utilisateur_id, salle_id) 
           DO UPDATE SET role = 'CO_ADMIN'`,
          [demande.expediteur_id, demande.salle_id]
        );
      } else {
        // Pour un étudiant: ajouter simplement comme membre
        await client.query(
          `INSERT INTO participation (utilisateur_id, salle_id, role)
           VALUES ($1, $2, 'MEMBRE')
           ON CONFLICT DO NOTHING`,
          [demande.expediteur_id, demande.salle_id]
        );
      }

      // Mettre à jour l'invitation
      await client.query(
        `UPDATE invitation 
         SET statut = 'ACCEPTEE', date_reponse = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [id]
      );

      await client.query('COMMIT');
      res.json({ message: 'Demande acceptée' });
    } else {
      // Refuser la demande
      await client.query(
        `UPDATE invitation 
         SET statut = 'REFUSEE', date_reponse = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [id]
      );
      
      await client.query('COMMIT');
      res.json({ message: 'Demande refusée' });
    }
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};
