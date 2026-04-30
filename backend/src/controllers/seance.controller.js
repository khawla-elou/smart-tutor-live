const seanceService = require('../services/seance.service');
const pool = require('../config/database');

/**
 * Contrôleur de gestion des séances
 */

exports.planifierSeance = async (req, res, next) => {
  const { titre, description, matiere, date_debut, duree, salle_id } = req.body;
  const tuteurId = req.user.id;

  try {
    // Vérifier que le tuteur est co-admin de la salle
    const roleCheck = await pool.query(
      `SELECT role FROM participation WHERE utilisateur_id = $1 AND salle_id = $2`,
      [tuteurId, salle_id]
    );

    if (roleCheck.rows.length === 0 || roleCheck.rows[0].role === 'MEMBRE') {
      return res.status(403).json({ 
        message: 'Vous devez être co-admin de la salle pour planifier une séance' 
      });
    }

    const seance = await seanceService.planifierSeance(
      titre, description, matiere, date_debut, duree, salle_id, tuteurId
    );

    res.status(201).json({
      message: 'Séance planifiée avec succès',
      seance
    });
  } catch (err) {
    next(err);
  }
};

exports.getSeancesSalle = async (req, res, next) => {
  const { salleId } = req.params;

  try {
    // Vérifier que l'utilisateur est membre de la salle
    const membreCheck = await pool.query(
      'SELECT id FROM participation WHERE utilisateur_id = $1 AND salle_id = $2',
      [req.user.id, salleId]
    );

    if (membreCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    const seances = await seanceService.getSeancesBySalle(salleId);
    res.json(seances);
  } catch (err) {
    next(err);
  }
};

exports.getMesSeances = async (req, res, next) => {
  const { date_debut, date_fin } = req.query;
  
  try {
    const startDate = date_debut || new Date();
    const endDate = date_fin || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // +30 jours

    const seances = await seanceService.getSeancesUtilisateur(
      req.user.id, req.user.role, startDate, endDate
    );
    
    res.json(seances);
  } catch (err) {
    next(err);
  }
};

exports.getCreneauxDisponibles = async (req, res, next) => {
  const { tuteurId, date } = req.query;
  
  try {
    const creneaux = await seanceService.getCreneauxDisponibles(tuteurId, date);
    res.json(creneaux);
  } catch (err) {
    next(err);
  }
};

exports.reporterSeance = async (req, res, next) => {
  const { id } = req.params;
  const { date_debut, duree } = req.body;
  
  try {
    await seanceService.reporterSeance(id, req.user.id, date_debut, duree);
    res.json({ message: 'Séance reportée avec succès' });
  } catch (err) {
    next(err);
  }
};

exports.annulerSeance = async (req, res, next) => {
  const { id } = req.params;
  
  try {
    await seanceService.annulerSeance(id, req.user.id);
    res.json({ message: 'Séance annulée avec succès' });
  } catch (err) {
    next(err);
  }
};

exports.demarrerSeance = async (req, res, next) => {
  const { id } = req.params;
  
  try {
    const seance = await seanceService.demarrerSeance(id, req.user.id);
    res.json({ message: 'Séance démarrée', seance });
  } catch (err) {
    next(err);
  }
};

exports.terminerSeance = async (req, res, next) => {
  const { id } = req.params;
  
  try {
    const seance = await seanceService.terminerSeance(id, req.user.id);
    res.json({ message: 'Séance terminée', seance });
  } catch (err) {
    next(err);
  }
};
