const pool = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

exports.inscription = async (req, res) => {
  const { prenom, nom, email, mot_de_passe, role,
          niveau_etude, filiere, specialites, biographie } = req.body;
  try {
    const exist = await pool.query(
      'SELECT id FROM utilisateurs WHERE email = $1', [email]);
    if (exist.rows.length > 0)
      return res.status(400).json({ message: 'Email déjà utilisé' });

    const hash = await bcrypt.hash(mot_de_passe, 10);
    const result = await pool.query(
      'INSERT INTO utilisateurs (prenom,nom,email,mot_de_passe,role) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [prenom, nom, email, hash, role]);
    const userId = result.rows[0].id;

    if (role === 'etudiant') {
      await pool.query(
        'INSERT INTO etudiants (id,niveau_etude,filiere) VALUES ($1,$2,$3)',
        [userId, niveau_etude, filiere]);
    } else if (role === 'tuteur') {
      await pool.query(
        'INSERT INTO tuteurs (id,specialites,biographie) VALUES ($1,$2,$3)',
        [userId, specialites, biographie]);
    }
    res.json({ message: 'Compte créé avec succès !' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

exports.connexion = async (req, res) => {
  const { email, mot_de_passe } = req.body;
  try {
    const result = await pool.query(
      'SELECT * FROM utilisateurs WHERE email = $1', [email]);
    if (result.rows.length === 0)
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    
    const user = result.rows[0];
    const valide = await bcrypt.compare(mot_de_passe, user.mot_de_passe);
    if (!valide)
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    
    if (user.role === 'tuteur') {
      const tuteur = await pool.query(
        'SELECT statut FROM tuteurs WHERE id = $1', [user.id]);
      if (tuteur.rows[0]?.statut !== 'ACTIVE')
        return res.status(403).json({ message: 'Compte en attente de validation' });
    }
    
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.json({ token, role: user.role, prenom: user.prenom });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};