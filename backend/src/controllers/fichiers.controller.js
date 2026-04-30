const pool = require('../config/database');
const path = require('path');
const fs = require('fs');

// GET fichiers d'une salle
const getFichiers = async (req, res) => {
  const { salle_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT f.*, u.prenom as expediteur_prenom, u.nom as expediteur_nom
       FROM fichiers f
       JOIN utilisateurs u ON u.id = f.expediteur_id
       WHERE f.salle_id = $1
       ORDER BY f.date_envoi DESC`,
      [salle_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// POST uploader un fichier
const uploadFichier = async (req, res) => {
  const { salle_id, nom_fichier, url_telechargement, taille } = req.body;
  const expediteur_id = req.user.id;
  
  try {
    // Vérifier que l'utilisateur est membre de la salle
    const participation = await pool.query(
      `SELECT * FROM participations WHERE utilisateur_id = $1 AND salle_id = $2`,
      [expediteur_id, salle_id]
    );
    if (participation.rows.length === 0)
      return res.status(403).json({ message: 'Vous n\'êtes pas membre de cette salle' });

    const result = await pool.query(
      `INSERT INTO fichiers (salle_id, expediteur_id, nom_fichier, url_telechargement, taille)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [salle_id, expediteur_id, nom_fichier, url_telechargement, taille]
    );
    res.status(201).json({ message: 'Fichier uploadé', fichier: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// DELETE supprimer un fichier
const supprimerFichier = async (req, res) => {
  const { id } = req.params;
  const utilisateur_id = req.user.id;
  
  try {
    const fichier = await pool.query(`SELECT * FROM fichiers WHERE id = $1`, [id]);
    if (fichier.rows.length === 0)
      return res.status(404).json({ message: 'Fichier non trouvé' });
    
    // Seul l'expéditeur ou le co-admin peut supprimer
    if (fichier.rows[0].expediteur_id !== utilisateur_id) {
      // Vérifier si co-admin
      const participation = await pool.query(
        `SELECT * FROM participations WHERE utilisateur_id = $1 AND salle_id = $2 AND role = 'CO_ADMIN'`,
        [utilisateur_id, fichier.rows[0].salle_id]
      );
      if (participation.rows.length === 0)
        return res.status(403).json({ message: 'Non autorisé' });
    }
    
    await pool.query(`DELETE FROM fichiers WHERE id = $1`, [id]);
    res.json({ message: 'Fichier supprimé' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

module.exports = { getFichiers, uploadFichier, supprimerFichier };