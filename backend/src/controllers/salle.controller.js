const salleService = require('../services/salle.service');
const pool = require('../config/database');

/**
 * Contrôleur de gestion des salles
 */

exports.creerSalle = async (req, res, next) => {
  const { nom, description, type, capacite_max, matiere } = req.body;
  const createurId = req.user.id;

  try {
    // Vérifier que l'utilisateur est un étudiant
    if (req.user.role !== 'etudiant') {
      return res.status(403).json({ message: 'Seuls les étudiants peuvent créer des salles' });
    }

    const salle = await salleService.creerSalle(
      nom, description, type || 'PUBLIQUE', 
      capacite_max, matiere, createurId
    );

    res.status(201).json({
      message: 'Salle créée avec succès',
      salle
    });
  } catch (err) {
    next(err);
  }
};

exports.getSallesDisponibles = async (req, res, next) => {
  try {
    const salles = await salleService.getSallesDisponibles(req.user.id);
    res.json(salles);
  } catch (err) {
    next(err);
  }
};

exports.getMesSalles = async (req, res, next) => {
  try {
    const salles = await salleService.getMesSalles(req.user.id);
    res.json(salles);
  } catch (err) {
    next(err);
  }
};

exports.getSalleById = async (req, res, next) => {
  const { id } = req.params;
  
  try {
    const result = await pool.query(
      `SELECT s.*, 
              u.prenom as createur_prenom, u.nom as createur_nom,
              tu.prenom as tuteur_prenom, tu.nom as tuteur_nom
       FROM salle s
       JOIN utilisateur u ON s.createur_id = u.id
       LEFT JOIN utilisateur tu ON s.tuteur_id = tu.id
       WHERE s.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Salle non trouvée' });
    }

    const salle = result.rows[0];

    // Vérifier si l'utilisateur est membre pour les salles privées
    if (salle.type === 'PRIVEE') {
      const membreCheck = await pool.query(
        'SELECT id FROM participation WHERE utilisateur_id = $1 AND salle_id = $2',
        [req.user.id, id]
      );
      
      if (membreCheck.rows.length === 0 && salle.createur_id !== req.user.id) {
        return res.status(403).json({ message: 'Accès refusé à cette salle privée' });
      }
    }

    // Récupérer les membres
    const membres = await pool.query(
      `SELECT u.id, u.prenom, u.nom, u.role, p.role as role_salle
       FROM participation p
       JOIN utilisateur u ON p.utilisateur_id = u.id
       WHERE p.salle_id = $1`,
      [id]
    );

    res.json({
      ...salle,
      membres: membres.rows
    });
  } catch (err) {
    next(err);
  }
};

exports.rejoindreSalle = async (req, res, next) => {
  const { id } = req.params;
  const utilisateurId = req.user.id;

  try {
    // Vérifier si c'est une salle publique
    const salleCheck = await pool.query(
      'SELECT type, capacite_max FROM salle WHERE id = $1',
      [id]
    );

    if (salleCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Salle non trouvée' });
    }

    const salle = salleCheck.rows[0];

    if (salle.type === 'PUBLIQUE') {
      const result = await salleService.rejoindreSallePublique(id, utilisateurId);
      res.json({ message: 'Vous avez rejoint la salle', ...result });
    } else {
      // Pour les salles privées, créer une demande
      return res.status(403).json({ 
        message: 'Cette salle est privée. Envoyez une demande pour la rejoindre.' 
      });
    }
  } catch (err) {
    next(err);
  }
};

exports.quitterSalle = async (req, res, next) => {
  const { id } = req.params;
  const utilisateurId = req.user.id;

  try {
    const result = await salleService.quitterSalleDefinitivement(id, utilisateurId);
    
    if (result.salleSupprimee) {
      res.json({ message: 'Vous avez quitté la salle. La salle a été supprimée.' });
    } else {
      res.json({ message: 'Vous avez quitté la salle' });
    }
  } catch (err) {
    next(err);
  }
};

exports.fermerSalle = async (req, res, next) => {
  const { id } = req.params;
  
  try {
    // Seul l'admin ou un admin général peut fermer une salle
    const roleCheck = await pool.query(
      `SELECT role FROM participation WHERE utilisateur_id = $1 AND salle_id = $2`,
      [req.user.id, id]
    );

    const isAdmin = roleCheck.rows[0]?.role === 'ADMIN' || req.user.role === 'admin';

    if (!isAdmin) {
      return res.status(403).json({ message: 'Seul l\'admin peut fermer la salle' });
    }

    await pool.query(
      "UPDATE salle SET statut = 'FERMEE' WHERE id = $1",
      [id]
    );

    res.json({ message: 'Salle fermée avec succès' });
  } catch (err) {
    next(err);
  }
};
