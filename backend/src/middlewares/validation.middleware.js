const { body, validationResult } = require('express-validator');

/**
 * Middleware pour traiter les erreurs de validation
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Données invalides',
      errors: errors.array().map(e => ({
        field: e.path,
        message: e.msg
      }))
    });
  }
  next();
};

/**
 * Validation pour l'inscription
 */
const validateInscription = [
  body('prenom')
    .trim()
    .notEmpty().withMessage('Le prénom est requis')
    .isLength({ min: 2, max: 100 }).withMessage('Le prénom doit faire entre 2 et 100 caractères'),
  body('nom')
    .trim()
    .notEmpty().withMessage('Le nom est requis')
    .isLength({ min: 2, max: 100 }).withMessage('Le nom doit faire entre 2 et 100 caractères'),
  body('email')
    .trim()
    .notEmpty().withMessage('L\'email est requis')
    .isEmail().withMessage('Email invalide')
    .normalizeEmail(),
  body('mot_de_passe')
    .notEmpty().withMessage('Le mot de passe est requis')
    .isLength({ min: 6 }).withMessage('Le mot de passe doit faire au moins 6 caractères'),
  body('role')
    .notEmpty().withMessage('Le rôle est requis')
    .isIn(['etudiant', 'tuteur']).withMessage('Rôle invalide'),
  // Champs spécifiques étudiant
  body('niveau_etude')
    .if(body('role').equals('etudiant'))
    .notEmpty().withMessage('Le niveau d\'étude est requis'),
  body('filiere')
    .if(body('role').equals('etudiant'))
    .trim()
    .notEmpty().withMessage('La filière est requise'),
  // Champs spécifiques tuteur
  body('specialites')
    .if(body('role').equals('tuteur'))
    .trim()
    .notEmpty().withMessage('Les spécialités sont requises'),
  body('biographie')
    .if(body('role').equals('tuteur'))
    .trim()
    .notEmpty().withMessage('La biographie est requise')
    .isLength({ min: 50 }).withMessage('La biographie doit faire au moins 50 caractères'),
  handleValidationErrors
];

/**
 * Validation pour la connexion
 */
const validateConnexion = [
  body('email')
    .trim()
    .notEmpty().withMessage('L\'email est requis')
    .isEmail().withMessage('Email invalide'),
  body('mot_de_passe')
    .notEmpty().withMessage('Le mot de passe est requis'),
  handleValidationErrors
];

/**
 * Validation pour la création de salle
 */
const validateCreationSalle = [
  body('nom')
    .trim()
    .notEmpty().withMessage('Le nom de la salle est requis')
    .isLength({ max: 200 }).withMessage('Le nom ne peut pas dépasser 200 caractères'),
  body('type')
    .optional()
    .isIn(['PUBLIQUE', 'PRIVEE']).withMessage('Type invalide'),
  body('capacite_max')
    .optional()
    .isInt({ min: 1, max: 100 }).withMessage('La capacité doit être entre 1 et 100'),
  handleValidationErrors
];

/**
 * Validation pour la création de séance
 */
const validateCreationSeance = [
  body('titre')
    .trim()
    .notEmpty().withMessage('Le titre est requis'),
  body('date_debut')
    .notEmpty().withMessage('La date de début est requise')
    .isISO8601().withMessage('Format de date invalide'),
  body('duree')
    .notEmpty().withMessage('La durée est requise')
    .isInt({ min: 15, max: 480 }).withMessage('La durée doit être entre 15 et 480 minutes'),
  handleValidationErrors
];

/**
 * Validation pour l'envoi d'invitation
 */
const validateInvitation = [
  body('destinataire_id')
    .notEmpty().withMessage('L\'ID du destinataire est requis')
    .isInt().withMessage('ID invalide'),
  body('salle_id')
    .notEmpty().withMessage('L\'ID de la salle est requis')
    .isInt().withMessage('ID de salle invalide'),
  body('type_invitation')
    .notEmpty().withMessage('Le type d\'invitation est requis')
    .isIn(['VERS_ETUDIANT', 'VERS_TUTEUR']).withMessage('Type d\'invitation invalide'),
  handleValidationErrors
];

/**
 * Validation pour l'évaluation
 */
const validateEvaluation = [
  body('note')
    .notEmpty().withMessage('La note est requise')
    .isInt({ min: 1, max: 5 }).withMessage('La note doit être entre 1 et 5'),
  body('commentaire')
    .optional()
    .trim()
    .isLength({ max: 1000 }).withMessage('Le commentaire ne peut pas dépasser 1000 caractères'),
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateInscription,
  validateConnexion,
  validateCreationSalle,
  validateCreationSeance,
  validateInvitation,
  validateEvaluation
};
