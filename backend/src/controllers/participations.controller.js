const pool = require('../config/database');

// Rejoindre une salle publique
const rejoindreSalle = async (req, res) => {
  const { salle_id } = req.body;
  const utilisateur_id = req.user.id;
  try {
    // Vérifier si la salle existe et est publique
    const salle = await pool.query(
      `SELECT * FROM salles WHERE id = $1`, [salle_id]
    );
    if (salle.rows.length === 0)
      return res.status(404).json({ message: 'Salle non trouvée' });

    if (salle.rows[0].type === 'PRIVEE')
      return res.status(403).json({ message: 'Cette salle est privée. Vous devez faire une demande.' });

    // Vérifier capacité
    const count = await pool.query(
      `SELECT COUNT(*) FROM participations WHERE salle_id = $1`, [salle_id]
    );
    if (parseInt(count.rows[0].count) >= salle.rows[0].capacite_max)
      return res.status(400).json({ message: 'Salle pleine' });

    // Vérifier si déjà membre
    const exist = await pool.query(
      `SELECT * FROM participations WHERE utilisateur_id = $1 AND salle_id = $2`,
      [utilisateur_id, salle_id]
    );
    if (exist.rows.length > 0)
      return res.status(400).json({ message: 'Vous êtes déjà membre de cette salle' });

    // Ajouter participation
    const result = await pool.query(
      `INSERT INTO participations (utilisateur_id, salle_id, role) VALUES ($1, $2, 'MEMBRE') RETURNING *`,
      [utilisateur_id, salle_id]
    );

    // Mettre à jour statut salle
    await pool.query(
      `UPDATE salles SET statut = 'ACTIVE_SANS_TUTEUR' WHERE id = $1 AND statut = 'HORS_LIGNE'`,
      [salle_id]
    );

    res.status(201).json({ message: 'Vous avez rejoint la salle', participation: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Quitter une salle (temporaire)
const quitterSalle = async (req, res) => {
  const { salle_id } = req.params;
  const utilisateur_id = req.user.id;
  try {
    await pool.query(
      `DELETE FROM participations WHERE utilisateur_id = $1 AND salle_id = $2`,
      [utilisateur_id, salle_id]
    );

    // Si plus personne → hors ligne
    const count = await pool.query(
      `SELECT COUNT(*) FROM participations WHERE salle_id = $1`, [salle_id]
    );
    if (parseInt(count.rows[0].count) === 0) {
      await pool.query(`UPDATE salles SET statut = 'HORS_LIGNE' WHERE id = $1`, [salle_id]);
    }

    res.json({ message: 'Vous avez quitté la salle' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Exit définitif (admin = supprime la salle)
const exitSalle = async (req, res) => {
  const { salle_id } = req.params;
  const utilisateur_id = req.user.id;
  try {
    const participation = await pool.query(
      `SELECT * FROM participations WHERE utilisateur_id = $1 AND salle_id = $2`,
      [utilisateur_id, salle_id]
    );

    if (participation.rows.length === 0)
      return res.status(404).json({ message: 'Vous n\'êtes pas membre de cette salle' });

    const roleUser = participation.rows[0].role;

    if (roleUser === 'ADMIN') {
      // Supprimer la salle complètement
      await pool.query(`DELETE FROM salles WHERE id = $1`, [salle_id]);
      return res.json({ message: 'Salle supprimée', salle_supprimee: true });
    }

    // Supprimer participation
    await pool.query(
      `DELETE FROM participations WHERE utilisateur_id = $1 AND salle_id = $2`,
      [utilisateur_id, salle_id]
    );

    // Si tuteur → salle perd co-admin
    if (roleUser === 'CO_ADMIN') {
      await pool.query(
        `UPDATE salles SET statut = 'ACTIVE_SANS_TUTEUR' WHERE id = $1`, [salle_id]
      );
    }

    res.json({ message: 'Vous avez quitté définitivement la salle' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Lister les membres d'une salle
const getMembres = async (req, res) => {
  const { salle_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT u.id, u.prenom, u.nom, u.role as type_compte, p.role, p.date_join
       FROM participations p
       JOIN utilisateurs u ON u.id = p.utilisateur_id
       WHERE p.salle_id = $1
       ORDER BY p.date_join ASC`,
      [salle_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Obtenir les participations par salle (pour salle.html)
const getParticipationsParSalle = async (req, res) => {
  const { salle_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT u.id, u.prenom, u.nom, u.role as type_compte, p.role, p.date_join
       FROM participations p
       JOIN utilisateurs u ON u.id = p.utilisateur_id
       WHERE p.salle_id = $1
       ORDER BY p.date_join ASC`,
      [salle_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// Obtenir toutes les participations de l'utilisateur (pour "Mes salles")
const getMesParticipations = async (req, res) => {
  const utilisateur_id = req.user.id;
  try {
    const result = await pool.query(
      `SELECT s.*, p.role, p.date_join
       FROM participations p
       JOIN salles s ON s.id = p.salle_id
       WHERE p.utilisateur_id = $1
       ORDER BY p.date_join DESC`,
      [utilisateur_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

module.exports = { rejoindreSalle, quitterSalle, exitSalle, getMembres, getParticipationsParSalle, getMesParticipations };
