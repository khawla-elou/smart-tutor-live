const pool = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

/**
 * Inscription d'un nouvel utilisateur
 * RM-01: Validation tuteur obligatoire par l'admin
 */
exports.inscription = async (req, res, next) => {
  const { prenom, nom, email, mot_de_passe, role, photo_profil,
          niveau_etude, filiere, etablissement,
          specialites, biographie, cv_url } = req.body;
  
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Vérifier si l'email existe déjà
    const exist = await client.query(
      'SELECT id FROM utilisateur WHERE email = $1', [email]);
    if (exist.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Email déjà utilisé' });
    }

    // Hasher le mot de passe
    const hash = await bcrypt.hash(mot_de_passe, 10);
    
    // Créer l'utilisateur
    const result = await client.query(
      `INSERT INTO utilisateur (prenom, nom, email, mot_de_passe, role, photo_profil)
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING id, prenom, nom, email, role, date_inscription`,
      [prenom, nom, email, hash, role, photo_profil]);
    
    const userId = result.rows[0].id;

    // Créer les données spécifiques selon le rôle
    if (role === 'etudiant') {
      await client.query(
        `INSERT INTO etudiant (id, niveau_etude, filiere, etablissement)
         VALUES ($1, $2, $3, $4)`,
        [userId, niveau_etude, filiere, etablissement]);
    } else if (role === 'tuteur') {
      // Convertir les spécialités en tableau PostgreSQL
      const specialitesArray = specialites 
        ? specialites.split(',').map(s => s.trim()).filter(s => s)
        : [];
        
      await client.query(
        `INSERT INTO tuteur (id, specialites, biographie, cv_url, statut)
         VALUES ($1, $2, $3, $4, 'PENDING')`,
        [userId, specialitesArray, biographie, cv_url]);
    } else if (role === 'admin') {
      await client.query(
        'INSERT INTO administrateur (id) VALUES ($1)',
        [userId]);
    }

    await client.query('COMMIT');
    
    res.status(201).json({
      message: role === 'tuteur' 
        ? 'Compte créé avec succès ! Votre compte est en attente de validation par un administrateur.'
        : 'Compte créé avec succès !',
      user: {
        id: userId,
        prenom,
        nom,
        email,
        role
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

/**
 * Connexion utilisateur
 * Vérifie aussi que le tuteur est validé (RM-01)
 */
exports.connexion = async (req, res, next) => {
  const { email, mot_de_passe } = req.body;
  
  try {
    // Récupérer l'utilisateur avec ses infos de rôle
    const result = await pool.query(
      `SELECT u.*, t.statut as tuteur_statut
       FROM utilisateur u
       LEFT JOIN tuteur t ON u.id = t.id
       WHERE u.email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    }

    const user = result.rows[0];

    // Vérifier si le compte est bloqué
    if (user.est_bloque) {
      return res.status(403).json({ 
        message: 'Compte bloqué. Veuillez contacter un administrateur.' 
      });
    }

    // Vérifier le mot de passe
    const valide = await bcrypt.compare(mot_de_passe, user.mot_de_passe);
    if (!valide) {
      // Incrémenter les tentatives de connexion
      await pool.query(
        'UPDATE utilisateur SET tentatives_connexion = tentatives_connexion + 1 WHERE id = $1',
        [user.id]
      );
      
      // Bloquer après 5 tentatives
      if (user.tentatives_connexion >= 4) {
        await pool.query(
          'UPDATE utilisateur SET est_bloque = TRUE WHERE id = $1',
          [user.id]
        );
        return res.status(403).json({ 
          message: 'Compte bloqué suite à 5 tentatives échouées. Contactez un administrateur.' 
        });
      }
      
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    }

    // Vérifier le statut du tuteur
    if (user.role === 'tuteur') {
      if (user.tuteur_statut === 'PENDING') {
        return res.status(403).json({ 
          message: 'Compte en attente de validation. Vous recevrez un email une fois validé.' 
        });
      }
      if (user.tuteur_statut === 'REJECTED') {
        return res.status(403).json({ 
          message: 'Compte refusé. Contactez un administrateur pour plus d\'informations.' 
        });
      }
      if (user.tuteur_statut === 'SUSPENDED') {
        return res.status(403).json({ 
          message: 'Compte suspendu. Contactez un administrateur.' 
        });
      }
    }

    // Générer le token JWT
    const token = jwt.sign(
      { 
        id: user.id, 
        role: user.role,
        email: user.email 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Mettre à jour la dernière connexion et réinitialiser les tentatives
    await pool.query(
      `UPDATE utilisateur 
       SET derniere_connexion = CURRENT_TIMESTAMP, tentatives_connexion = 0 
       WHERE id = $1`,
      [user.id]
    );

    res.json({
      token,
      user: {
        id: user.id,
        prenom: user.prenom,
        nom: user.nom,
        email: user.email,
        role: user.role,
        photo_profil: user.photo_profil
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Obtenir le profil de l'utilisateur connecté
 */
exports.getMe = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    const result = await pool.query(
      `SELECT u.id, u.prenom, u.nom, u.email, u.role, u.photo_profil,
              u.date_inscription, u.derniere_connexion,
              e.niveau_etude, e.filiere, e.etablissement,
              t.specialites, t.biographie, t.cv_url, t.statut as tuteur_statut,
              t.note_moyenne
       FROM utilisateur u
       LEFT JOIN etudiant e ON u.id = e.id
       LEFT JOIN tuteur t ON u.id = t.id
       WHERE u.id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Obtenir tous les utilisateurs
 */
exports.getAllUsers = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.prenom, u.nom, u.email, u.role, u.est_bloque,
              u.date_inscription, t.statut as tuteur_statut
       FROM utilisateur u
       LEFT JOIN tuteur t ON u.id = t.id
       ORDER BY u.date_inscription DESC`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Obtenir les tuteurs en attente de validation
 */
exports.getPendingTuteurs = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.prenom, u.nom, u.email, u.date_inscription,
              t.specialites, t.biographie, t.cv_url
       FROM utilisateur u
       JOIN tuteur t ON u.id = t.id
       WHERE t.statut = 'PENDING'
       ORDER BY u.date_inscription DESC`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Valider ou rejeter un tuteur
 */
exports.validateTuteur = async (req, res, next) => {
  const { id } = req.params;
  const { statut, motif } = req.body;
  
  try {
    if (!['ACTIVE', 'REJECTED', 'SUSPENDED'].includes(statut)) {
      return res.status(400).json({ message: 'Statut invalide' });
    }

    const result = await pool.query(
      `UPDATE tuteur 
       SET statut = $1 
       WHERE id = $2
       RETURNING *`,
      [statut, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Tuteur non trouvé' });
    }

    // TODO: Envoyer email de notification au tuteur
    
    res.json({
      message: statut === 'ACTIVE' 
        ? 'Tuteur validé avec succès' 
        : `Tuteur ${statut === 'REJECTED' ? 'rejeté' : 'suspendu'}`,
      tuteur: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Bloquer/Débloquer un utilisateur
 */
exports.toggleUserBlock = async (req, res, next) => {
  const { id } = req.params;
  
  try {
    const user = await pool.query(
      'SELECT est_bloque, role FROM utilisateur WHERE id = $1',
      [id]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }

    // Ne pas bloquer les admins
    if (user.rows[0].role === 'admin') {
      return res.status(403).json({ message: 'Impossible de bloquer un administrateur' });
    }

    const newStatus = !user.rows[0].est_bloque;
    
    await pool.query(
      'UPDATE utilisateur SET est_bloque = $1 WHERE id = $2',
      [newStatus, id]
    );

    res.json({
      message: newStatus ? 'Utilisateur bloqué' : 'Utilisateur débloqué',
      est_bloque: newStatus
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Supprimer un utilisateur
 */
exports.deleteUser = async (req, res, next) => {
  const { id } = req.params;
  
  try {
    const user = await pool.query(
      'SELECT role FROM utilisateur WHERE id = $1',
      [id]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }

    if (user.rows[0].role === 'admin') {
      return res.status(403).json({ message: 'Impossible de supprimer un administrateur' });
    }

    await pool.query('DELETE FROM utilisateur WHERE id = $1', [id]);
    
    res.json({ message: 'Utilisateur supprimé avec succès' });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Statistiques globales
 */
exports.getStats = async (req, res, next) => {
  try {
    const [totalUsers, totalSalles, totalSeances, pendingTuteurs] = await Promise.all([
      pool.query('SELECT COUNT(*) as count FROM utilisateur'),
      pool.query("SELECT COUNT(*) as count FROM salle WHERE statut != 'FERMEE'"),
      pool.query("SELECT COUNT(*) as count FROM seance WHERE statut IN ('PLANIFIEE', 'EN_COURS')"),
      pool.query("SELECT COUNT(*) as count FROM tuteur WHERE statut = 'PENDING'")
    ]);

    res.json({
      totalUsers: parseInt(totalUsers.rows[0].count),
      totalSalles: parseInt(totalSalles.rows[0].count),
      totalSeances: parseInt(totalSeances.rows[0].count),
      pendingTuteurs: parseInt(pendingTuteurs.rows[0].count)
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Obtenir tous les tuteurs actifs (pour invitations)
 */
exports.getAllTuteurs = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.prenom, u.nom, u.email,
              t.specialites, t.biographie, t.note_moyenne
       FROM utilisateur u
       JOIN tuteur t ON u.id = t.id
       WHERE t.statut = 'ACTIVE'
       ORDER BY t.note_moyenne DESC NULLS LAST, u.prenom`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};
