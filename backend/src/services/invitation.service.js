const pool = require('../config/database');
const salleService = require('./salle.service');

/**
 * Service de gestion des invitations
 * Implémente les règles métier d'invitation et de remplacement de tuteur
 */

class InvitationService {
  /**
   * Envoyer une invitation à un tuteur
   * Vérifie RM-02 (un seul tuteur par salle) et gère le remplacement RM-07
   */
  async inviterTuteur(salleId, expediteurId, tuteurId) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Vérifier que l'expéditeur est admin de la salle
      const roleCheck = await client.query(
        `SELECT role FROM participation WHERE utilisateur_id = $1 AND salle_id = $2`,
        [expediteurId, salleId]
      );

      if (roleCheck.rows.length === 0 || roleCheck.rows[0].role !== 'ADMIN') {
        throw new Error('Seul l\'admin de la salle peut inviter un tuteur');
      }

      // Vérifier que le tuteur existe et est actif
      const tuteurCheck = await client.query(
        `SELECT t.statut, u.prenom, u.nom 
         FROM tuteur t
         JOIN utilisateur u ON t.id = u.id
         WHERE t.id = $1`,
        [tuteurId]
      );

      if (tuteurCheck.rows.length === 0) {
        throw new Error('Tuteur non trouvé');
      }

      if (tuteurCheck.rows[0].statut !== 'ACTIVE') {
        throw new Error('Ce tuteur n\'est pas encore validé par un administrateur');
      }

      // Vérifier si un tuteur existe déjà (RM-02)
      const currentTuteur = await salleService.hasTuteur(salleId);
      const hasExistingTuteur = !!currentTuteur;

      // Créer l'invitation
      const invitation = await client.query(
        `INSERT INTO invitation (expediteur_id, destinataire_id, salle_id, type_invitation, statut)
         VALUES ($1, $2, $3, 'VERS_TUTEUR', 'EN_ATTENTE')
         RETURNING *`,
        [expediteurId, tuteurId, salleId]
      );

      await client.query('COMMIT');

      return {
        invitation: invitation.rows[0],
        hasExistingTuteur,
        currentTuteurId: currentTuteur,
        tuteurInfo: tuteurCheck.rows[0]
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Envoyer une invitation à un étudiant
   */
  async inviterEtudiant(salleId, expediteurId, etudiantId) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Vérifier que l'expéditeur est admin
      const roleCheck = await client.query(
        `SELECT role, s.type, s.capacite_max,
                (SELECT COUNT(*) FROM participation WHERE salle_id = $2) as nb_membres
         FROM participation p
         JOIN salle s ON p.salle_id = s.id
         WHERE p.utilisateur_id = $1 AND p.salle_id = $2`,
        [expediteurId, salleId]
      );

      if (roleCheck.rows.length === 0 || roleCheck.rows[0].role !== 'ADMIN') {
        throw new Error('Seul l\'admin de la salle peut inviter');
      }

      const salleInfo = roleCheck.rows[0];

      // Vérifier la capacité
      if (parseInt(salleInfo.nb_membres) >= parseInt(salleInfo.capacite_max)) {
        throw new Error('La salle a atteint sa capacité maximale');
      }

      // Vérifier que l'étudiant existe
      const etudiantCheck = await client.query(
        `SELECT id FROM utilisateur WHERE id = $1 AND role = 'etudiant'`,
        [etudiantId]
      );

      if (etudiantCheck.rows.length === 0) {
        throw new Error('Étudiant non trouvé');
      }

      // Créer l'invitation
      const invitation = await client.query(
        `INSERT INTO invitation (expediteur_id, destinataire_id, salle_id, type_invitation, statut)
         VALUES ($1, $2, $3, 'VERS_ETUDIANT', 'EN_ATTENTE')
         RETURNING *`,
        [expediteurId, etudiantId, salleId]
      );

      await client.query('COMMIT');
      return { invitation: invitation.rows[0] };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Accepter une invitation
   * RM-07: Si c'est un tuteur et qu'il accepte, remplacer l'ancien
   */
  async accepterInvitation(invitationId, destinataireId, confirmReplacement = false) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Récupérer l'invitation
      const invCheck = await client.query(
        `SELECT i.*, s.tuteur_id as current_tuteur_id
         FROM invitation i
         JOIN salle s ON i.salle_id = s.id
         WHERE i.id = $1 AND i.destinataire_id = $2 AND i.statut = 'EN_ATTENTE'`,
        [invitationId, destinataireId]
      );

      if (invCheck.rows.length === 0) {
        throw new Error('Invitation non trouvée ou déjà traitée');
      }

      const invitation = invCheck.rows[0];

      if (invitation.type_invitation === 'VERS_TUTEUR') {
        // Vérifier si un tuteur existe déjà
        if (invitation.current_tuteur_id && !confirmReplacement) {
          await client.query('ROLLBACK');
          return {
            needsConfirmation: true,
            message: 'Un tuteur existe déjà. Confirmer le remplacement?',
            currentTuteurId: invitation.current_tuteur_id
          };
        }

        // Remplacer le tuteur (RM-07)
        await salleService.remplacerTuteur(
          invitation.salle_id,
          destinataireId,
          invitation.current_tuteur_id
        );

        // Notifier l'ancien tuteur s'il existe
        if (invitation.current_tuteur_id) {
          // Ici on pourrait créer une notification
          console.log(`Tuteur ${invitation.current_tuteur_id} remplacé par ${destinataireId}`);
        }
      } else {
        // Invitation vers étudiant - ajouter simplement à la participation
        await client.query(
          `INSERT INTO participation (utilisateur_id, salle_id, role)
           VALUES ($1, $2, 'MEMBRE')
           ON CONFLICT (utilisateur_id, salle_id) DO NOTHING`,
          [destinataireId, invitation.salle_id]
        );
      }

      // Mettre à jour l'invitation
      await client.query(
        `UPDATE invitation 
         SET statut = 'ACCEPTEE', date_reponse = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [invitationId]
      );

      await client.query('COMMIT');
      return { success: true, invitation };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Refuser une invitation
   */
  async refuserInvitation(invitationId, destinataireId) {
    const result = await pool.query(
      `UPDATE invitation 
       SET statut = 'REFUSEE', date_reponse = CURRENT_TIMESTAMP
       WHERE id = $1 AND destinataire_id = $2 AND statut = 'EN_ATTENTE'
       RETURNING *`,
      [invitationId, destinataireId]
    );

    if (result.rows.length === 0) {
      throw new Error('Invitation non trouvée ou déjà traitée');
    }

    return { success: true, invitation: result.rows[0] };
  }

  /**
   * Obtenir les invitations reçues
   */
  async getInvitationsRecues(destinataireId) {
    const result = await pool.query(
      `SELECT i.*, 
              s.nom as salle_nom,
              u.prenom as expediteur_prenom,
              u.nom as expediteur_nom
       FROM invitation i
       JOIN salle s ON i.salle_id = s.id
       JOIN utilisateur u ON i.expediteur_id = u.id
       WHERE i.destinataire_id = $1 AND i.statut = 'EN_ATTENTE'
       ORDER BY i.date_envoi DESC`,
      [destinataireId]
    );
    return result.rows;
  }

  /**
   * Obtenir les invitations envoyées
   */
  async getInvitationsEnvoyees(expediteurId) {
    const result = await pool.query(
      `SELECT i.*, 
              s.nom as salle_nom,
              u.prenom as destinataire_prenom,
              u.nom as destinataire_nom
       FROM invitation i
       JOIN salle s ON i.salle_id = s.id
       JOIN utilisateur u ON i.destinataire_id = u.id
       WHERE i.expediteur_id = $1
       ORDER BY i.date_envoi DESC`,
      [expediteurId]
    );
    return result.rows;
  }

  /**
   * Créer une demande pour rejoindre une salle privée (étudiant ou tuteur)
   */
  async demanderRejoindre(salleId, demandeurId) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Récupérer les infos de la salle
      const salleInfo = await client.query(
        `SELECT type, createur_id, tuteur_id, capacite_max,
                (SELECT COUNT(*) FROM participation WHERE salle_id = $1) as nb_membres
         FROM salle WHERE id = $1`,
        [salleId]
      );

      if (salleInfo.rows.length === 0) {
        throw new Error('Salle non trouvée');
      }

      const salle = salleInfo.rows[0];

      // Vérifier si salle publique
      if (salle.type === 'PUBLIQUE') {
        throw new Error('Cette salle est publique, vous pouvez la rejoindre directement');
      }

      // Vérifier la capacité
      if (parseInt(salle.nb_membres) >= parseInt(salle.capacite_max)) {
        throw new Error('Salle pleine');
      }

      // Déterminer le destinataire et le type d'invitation
      const demandeur = await client.query(
        'SELECT role FROM utilisateur WHERE id = $1',
        [demandeurId]
      );

      if (demandeur.rows.length === 0) {
        throw new Error('Utilisateur non trouvé');
      }

      const role = demandeur.rows[0].role;
      
      let destinataireId, typeInv;
      
      if (role === 'tuteur') {
        // Pour un tuteur: demande va à l'admin de la salle
        destinataireId = salle.createur_id;
        typeInv = 'VERS_TUTEUR';
      } else {
        // Pour un étudiant: demande va à l'admin
        destinataireId = salle.createur_id;
        typeInv = 'VERS_ETUDIANT';
      }

      // Vérifier si une invitation similaire existe déjà
      const existing = await client.query(
        `SELECT id FROM invitation 
         WHERE expediteur_id = $1 AND destinataire_id = $2 AND salle_id = $3 
           AND statut = 'EN_ATTENTE'`,
        [demandeurId, destinataireId, salleId]
      );

      if (existing.rows.length > 0) {
        throw new Error('Une demande est déjà en attente');
      }

      // Créer la demande
      const invitation = await client.query(
        `INSERT INTO invitation (expediteur_id, destinataire_id, salle_id, type_invitation, statut)
         VALUES ($1, $2, $3, $4, 'EN_ATTENTE')
         RETURNING *`,
        [demandeurId, destinataireId, salleId, typeInv]
      );

      await client.query('COMMIT');
      return { invitation: invitation.rows[0], destinataireId };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

module.exports = new InvitationService();
