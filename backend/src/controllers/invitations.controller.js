const pool = require('../config/database');

// Envoyer une invitation
const envoyerInvitation = async (req, res) => {
  const { destinataire_id, salle_id, type_invitation } = req.body;
  const expediteur_id = req.user.id;
  try {
    // Vérifier si l'expéditeur est un tuteur actif
    if (req.user.role === 'tuteur') {
      const tuteur = await pool.query(
        'SELECT statut FROM tuteurs WHERE id = $1',
        [expediteur_id]
      );
      if (tuteur.rows.length === 0 || tuteur.rows[0].statut !== 'ACTIVE')
        return res.status(403).json({ message: 'Votre compte doit être validé pour envoyer des invitations' });
    }

    // Vérifier si invitation déjà envoyée
    const exist = await pool.query(
      `SELECT * FROM invitations WHERE destinataire_id = $1 AND salle_id = $2 AND statut = 'EN_ATTENTE'`,
      [destinataire_id, salle_id]
    );
    if (exist.rows.length > 0)
      return res.status(400).json({ message: 'Une invitation est déjà en attente' });

    // Si tuteur → vérifier si salle a déjà un tuteur
    if (type_invitation === 'VERS_TUTEUR') {
      const tuteurExist = await pool.query(
        `SELECT * FROM participations WHERE salle_id = $1 AND role = 'CO_ADMIN'`,
        [salle_id]
      );
      if (tuteurExist.rows.length > 0)
        return res.status(400).json({ message: 'Un tuteur est déjà présent dans cette salle', tuteur_present: true });
    }

    const result = await pool.query(
      `INSERT INTO invitations (expediteur_id, destinataire_id, salle_id, type_invitation)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [expediteur_id, destinataire_id, salle_id, type_invitation]
    );
    res.status(201).json({ message: 'Invitation envoyée', invitation: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Répondre à une invitation (accepter/refuser)
const repondreInvitation = async (req, res) => {
  const { id } = req.params;
  const { statut } = req.body; // 'ACCEPTEE' ou 'REFUSEE'
  const utilisateur_id = req.user.id;
  try {
    const invitation = await pool.query(
      `SELECT * FROM invitations WHERE id = $1 AND destinataire_id = $2`,
      [id, utilisateur_id]
    );
    if (invitation.rows.length === 0)
      return res.status(404).json({ message: 'Invitation non trouvée' });

    const inv = invitation.rows[0];

    // Mettre à jour statut
    await pool.query(
      `UPDATE invitations SET statut = $1 WHERE id = $2`,
      [statut, id]
    );

    if (statut === 'ACCEPTEE') {
      const salle_id = inv.salle_id;

      // Si tuteur → remplacer ancien tuteur si besoin
      if (inv.type_invitation === 'VERS_TUTEUR') {
        // Retirer ancien co-admin
        await pool.query(
          `DELETE FROM participations WHERE salle_id = $1 AND role = 'CO_ADMIN'`,
          [salle_id]
        );
        // Ajouter nouveau tuteur comme co-admin
        await pool.query(
          `INSERT INTO participations (utilisateur_id, salle_id, role)
           VALUES ($1, $2, 'CO_ADMIN')
           ON CONFLICT (utilisateur_id, salle_id) DO UPDATE SET role = 'CO_ADMIN'`,
          [utilisateur_id, salle_id]
        );
        // Mettre à jour statut salle
        await pool.query(
          `UPDATE salles SET statut = 'ACTIVE_AVEC_TUTEUR' WHERE id = $1`, [salle_id]
        );
      } else {
        // Étudiant → membre
        await pool.query(
          `INSERT INTO participations (utilisateur_id, salle_id, role)
           VALUES ($1, $2, 'MEMBRE')
           ON CONFLICT (utilisateur_id, salle_id) DO NOTHING`,
          [utilisateur_id, salle_id]
        );
      }
    }

    res.json({ message: `Invitation ${statut === 'ACCEPTEE' ? 'acceptée' : 'refusée'}`, salle_id: inv.salle_id });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Mes invitations reçues
const getMesInvitations = async (req, res) => {
  const utilisateur_id = req.user.id;
  try {
    const result = await pool.query(
      `SELECT i.*, s.nom as salle_nom, u.prenom as expediteur_prenom, u.nom as expediteur_nom
       FROM invitations i
       JOIN salles s ON s.id = i.salle_id
       JOIN utilisateurs u ON u.id = i.expediteur_id
       WHERE i.destinataire_id = $1 AND i.statut = 'EN_ATTENTE'
       ORDER BY i.date_envoi DESC`,
      [utilisateur_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Invitations envoyées
const getInvitationsEnvoyees = async (req, res) => {
  const utilisateur_id = req.user.id;
  try {
    const result = await pool.query(
      `SELECT i.*, s.nom as salle_nom, u.prenom as destinataire_prenom, u.nom as destinataire_nom
       FROM invitations i
       JOIN salles s ON s.id = i.salle_id
       JOIN utilisateurs u ON u.id = i.destinataire_id
       WHERE i.expediteur_id = $1
       ORDER BY i.date_envoi DESC`,
      [utilisateur_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Demandes en attente pour une salle (pour les co-admin)
const getDemandesSalle = async (req, res) => {
  const { salle_id } = req.params;
  const utilisateur_id = req.user.id;
  try {
    // Vérifier que l'utilisateur est co-admin de la salle
    const participation = await pool.query(
      `SELECT * FROM participations WHERE utilisateur_id = $1 AND salle_id = $2 AND role IN ('CO_ADMIN', 'ADMIN')`,
      [utilisateur_id, salle_id]
    );
    if (participation.rows.length === 0)
      return res.status(403).json({ message: 'Accès refusé' });
    
    const result = await pool.query(
      `SELECT i.*, u.prenom as expediteur_prenom, u.nom as expediteur_nom
       FROM invitations i
       JOIN utilisateurs u ON u.id = i.expediteur_id
       WHERE i.salle_id = $1 AND i.statut = 'EN_ATTENTE'
       ORDER BY i.date_envoi DESC`,
      [salle_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

module.exports = { envoyerInvitation, repondreInvitation, getMesInvitations, getInvitationsEnvoyees, getDemandesSalle };
