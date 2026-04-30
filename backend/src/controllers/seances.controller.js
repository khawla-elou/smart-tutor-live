const pool = require('../config/database');

// GET séances d'une salle
const getSeances = async (req, res) => {
  const { salle_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT s.*, u.prenom as tuteur_prenom, u.nom as tuteur_nom
       FROM seances s
       JOIN utilisateurs u ON u.id = s.tuteur_id
       WHERE s.salle_id = $1
       ORDER BY s.date_debut ASC`,
      [salle_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// GET séances d'un tuteur (emploi du temps)
const getSeancesTuteur = async (req, res) => {
  const tuteur_id = req.user.id;
  try {
    const result = await pool.query(
      `SELECT s.*, sa.nom as salle_nom
       FROM seances s
       JOIN salles sa ON sa.id = s.salle_id
       WHERE s.tuteur_id = $1
       ORDER BY s.date_debut ASC`,
      [tuteur_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// POST créer une séance
const creerSeance = async (req, res) => {
  const { titre, description, matiere, date_debut, duree, salle_id } = req.body;
  const tuteur_id = req.user.id;
  try {
    if (!titre || !date_debut || !salle_id)
      return res.status(400).json({ message: 'Titre, date et salle obligatoires' });

    // Vérifier conflit horaire pour le tuteur
    const dateDebut = new Date(date_debut);
    const dateFin = new Date(dateDebut.getTime() + (duree || 60) * 60000);

    const conflit = await pool.query(
      `SELECT * FROM seances
       WHERE tuteur_id = $1
       AND (
         (date_debut <= $2 AND date_debut + (duree || 60) * interval '1 minute' > $2)
         OR (date_debut < $3 AND date_debut + (duree || 60) * interval '1 minute' >= $3)
         OR (date_debut >= $2 AND date_debut < $3)
       )`,
      [tuteur_id, dateDebut, dateFin]
    );

    if (conflit.rows.length > 0)
      return res.status(400).json({ message: 'Vous avez déjà une séance à ce créneau' });

    const result = await pool.query(
      `INSERT INTO seances (titre, description, matiere, date_debut, duree, salle_id, tuteur_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [titre, description, matiere, date_debut, duree || 60, salle_id, tuteur_id]
    );
    res.status(201).json({ message: 'Séance créée', seance: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// DELETE supprimer une séance
const supprimerSeance = async (req, res) => {
  const { id } = req.params;
  const tuteur_id = req.user.id;
  try {
    const seance = await pool.query(`SELECT * FROM seances WHERE id = $1`, [id]);
    if (seance.rows.length === 0)
      return res.status(404).json({ message: 'Séance non trouvée' });

    if (seance.rows[0].tuteur_id !== tuteur_id)
      return res.status(403).json({ message: 'Non autorisé' });

    await pool.query(`DELETE FROM seances WHERE id = $1`, [id]);
    res.json({ message: 'Séance supprimée' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

module.exports = { getSeances, getSeancesTuteur, creerSeance, supprimerSeance };
