const pool = require('../config/database');

// GET messages d'une salle
const getMessages = async (req, res) => {
  const { salle_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT m.id, m.contenu, m.horodatage,
              u.id as expediteur_id, u.prenom, u.nom, u.role as type_compte,
              p.role as role_salle
       FROM messages m
       JOIN utilisateurs u ON u.id = m.expediteur_id
       LEFT JOIN participations p ON p.utilisateur_id = u.id AND p.salle_id = m.salle_id
       WHERE m.salle_id = $1
       ORDER BY m.horodatage ASC`,
      [salle_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// POST envoyer un message
const envoyerMessage = async (req, res) => {
  const { salle_id, contenu } = req.body;
  const expediteur_id = req.user.id;
  try {
    if (!contenu || contenu.trim() === '')
      return res.status(400).json({ message: 'Message vide' });

    const result = await pool.query(
      `INSERT INTO messages (contenu, salle_id, expediteur_id) VALUES ($1, $2, $3) RETURNING *`,
      [contenu.trim(), salle_id, expediteur_id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// DELETE supprimer un message (admin ou auteur)
const supprimerMessage = async (req, res) => {
  const { id } = req.params;
  const utilisateur_id = req.user.id;
  try {
    const msg = await pool.query(`SELECT * FROM messages WHERE id = $1`, [id]);
    if (msg.rows.length === 0)
      return res.status(404).json({ message: 'Message non trouvé' });

    if (msg.rows[0].expediteur_id !== utilisateur_id && req.user.role !== 'admin')
      return res.status(403).json({ message: 'Non autorisé' });

    await pool.query(`DELETE FROM messages WHERE id = $1`, [id]);
    res.json({ message: 'Message supprimé' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

module.exports = { getMessages, envoyerMessage, supprimerMessage };
