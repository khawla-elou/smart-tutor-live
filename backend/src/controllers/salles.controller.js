const pool = require('../config/database');

// GET /api/salles
const getAllSalles = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM salles WHERE type = 'PUBLIQUE' AND statut != 'FERMEE'`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/salles
const createSalle = async (req, res) => {
  const { nom, description, type, capacite_max, matiere, createur_id } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO salles (nom, description, type, capacite_max, matiere, createur_id, statut, date_creation)
       VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE_SANS_TUTEUR', NOW())
       RETURNING *`,
      [nom, description, type, capacite_max || 30, matiere, createur_id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/salles/:id
const getSalleById = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM salles WHERE id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: 'Salle non trouvée' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/salles/:id
const updateSalle = async (req, res) => {
  const { nom, description, statut } = req.body;
  try {
    const result = await pool.query(
      `UPDATE salles SET nom=$1, description=$2, statut=$3 WHERE id=$4 RETURNING *`,
      [nom, description, statut, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/salles/:id
const deleteSalle = async (req, res) => {
  try {
    await pool.query(`UPDATE salles SET statut='FERMEE' WHERE id=$1`, [req.params.id]);
    res.json({ message: 'Salle fermée avec succès' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getAllSalles, createSalle, getSalleById, updateSalle, deleteSalle };