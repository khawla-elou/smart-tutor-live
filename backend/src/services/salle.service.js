const pool = require('../config/database');

/**
 * Service de gestion des salles
 * Implémente les règles métier RM-02, RM-04, RM-05, RM-07, RM-08, RM-09
 */

class SalleService {
  /**
   * Créer une nouvelle salle
   * RM-08: L'étudiant devient automatiquement ADMIN
   */
  async creerSalle(nom, description, type, capaciteMax, matiere, createurId) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Vérifier le nombre de salles créées par cet étudiant (limitation optionnelle)
      const salleCount = await client.query(
        'SELECT COUNT(*) FROM salle WHERE createur_id = $1',
        [createurId]
      );

      const maxSalles = process.env.MAX_SALLES_PAR_ETUDIANT || 5;
      if (parseInt(salleCount.rows[0].count) >= maxSalles) {
        throw new Error(`Vous avez atteint la limite de ${maxSalles} salles créées`);
      }

      // Créer la salle
      const salleResult = await client.query(
        `INSERT INTO salle (nom, description, type, capacite_max, matiere, createur_id, statut)
         VALUES ($1, $2, $3, $4, $5, $6, 'HORS_LIGNE')
         RETURNING *`,
        [nom, description, type, capaciteMax || (type === 'PRIVEE' ? 15 : 30), matiere, createurId]
      );

      const salle = salleResult.rows[0];

      // Créer la participation avec rôle ADMIN
      await client.query(
        `INSERT INTO participation (utilisateur_id, salle_id, role)
         VALUES ($1, $2, 'ADMIN')`,
        [createurId, salle.id]
      );

      await client.query('COMMIT');
      return salle;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Vérifier si une salle a déjà un tuteur
   * RM-02: Une salle ne peut avoir qu'un seul tuteur
   */
  async hasTuteur(salleId) {
    const result = await pool.query(
      'SELECT tuteur_id FROM salle WHERE id = $1',
      [salleId]
    );
    return result.rows[0]?.tuteur_id || null;
  }

  /**
   * Remplacer le tuteur d'une salle
   * RM-07: L'acceptation d'un nouveau tuteur remplace automatiquement l'ancien
   */
  async remplacerTuteur(salleId, nouveauTuteurId, ancienTuteurId) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Retirer l'ancien tuteur de la participation (s'il existe)
      if (ancienTuteurId) {
        await client.query(
          `UPDATE participation 
           SET role = 'MEMBRE'
           WHERE utilisateur_id = $1 AND salle_id = $2 AND role = 'CO_ADMIN'`,
          [ancienTuteurId, salleId]
        );
      }

      // Assigner le nouveau tuteur à la salle
      await client.query(
        'UPDATE salle SET tuteur_id = $1, statut = $2 WHERE id = $3',
        [nouveauTuteurId, 'ACTIVE_AVEC_TUTEUR', salleId]
      );

      // Mettre à jour ou créer la participation du nouveau tuteur
      const existingParticipation = await client.query(
        'SELECT id FROM participation WHERE utilisateur_id = $1 AND salle_id = $2',
        [nouveauTuteurId, salleId]
      );

      if (existingParticipation.rows.length > 0) {
        await client.query(
          'UPDATE participation SET role = $1 WHERE id = $2',
          ['CO_ADMIN', existingParticipation.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO participation (utilisateur_id, salle_id, role)
           VALUES ($1, $2, 'CO_ADMIN')`,
          [nouveauTuteurId, salleId]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Retirer le tuteur d'une salle (quand il quitte)
   */
  async retirerTuteur(salleId, tuteurId) {
    await pool.query(
      `UPDATE salle 
       SET tuteur_id = NULL, statut = 'ACTIVE_SANS_TUTEUR'
       WHERE id = $1`,
      [salleId]
    );

    await pool.query(
      `UPDATE participation 
       SET role = 'MEMBRE'
       WHERE utilisateur_id = $1 AND salle_id = $2`,
      [tuteurId, salleId]
    );
  }

  /**
   * RM-08: Si l'admin quitte définitivement, la salle est supprimée
   * RM-09: Si le dernier membre quitte définitivement, la salle est supprimée
   */
  async quitterSalleDefinitivement(salleId, utilisateurId) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Vérifier si l'utilisateur est l'admin
      const adminCheck = await client.query(
        `SELECT role FROM participation 
         WHERE utilisateur_id = $1 AND salle_id = $2`,
        [utilisateurId, salleId]
      );

      const isAdmin = adminCheck.rows[0]?.role === 'ADMIN';

      if (isAdmin) {
        // Supprimer la salle (les cascades supprimeront les participations, messages, etc.)
        await client.query('DELETE FROM salle WHERE id = $1', [salleId]);
        await client.query('COMMIT');
        return { salleSupprimee: true };
      } else {
        // Retirer simplement l'utilisateur
        await client.query(
          'DELETE FROM participation WHERE utilisateur_id = $1 AND salle_id = $2',
          [utilisateurId, salleId]
        );

        // Vérifier s'il reste des membres
        const remaining = await client.query(
          'SELECT COUNT(*) FROM participation WHERE salle_id = $1',
          [salleId]
        );

        if (parseInt(remaining.rows[0].count) === 0) {
          // Plus personne, supprimer la salle
          await client.query('DELETE FROM salle WHERE id = $1', [salleId]);
          await client.query('COMMIT');
          return { salleSupprimee: true };
        }

        await client.query('COMMIT');
        return { salleSupprimee: false };
      }
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Rejoindre une salle publique
   * RM-05: Dans une salle publique, étudiants rejoignent librement
   */
  async rejoindreSallePublique(salleId, utilisateurId) {
    // Vérifier la capacité
    const salleInfo = await pool.query(
      `SELECT s.capacite_max, COUNT(p.id) as nb_membres
       FROM salle s
       LEFT JOIN participation p ON s.id = p.salle_id
       WHERE s.id = $1 AND s.type = 'PUBLIQUE'
       GROUP BY s.id, s.capacite_max`,
      [salleId]
    );

    if (salleInfo.rows.length === 0) {
      throw new Error('Salle non trouvée ou privée');
    }

    const { capacite_max, nb_membres } = salleInfo.rows[0];
    
    if (parseInt(nb_membres) >= parseInt(capacite_max)) {
      throw new Error('Salle pleine');
    }

    // Vérifier si déjà membre
    const existing = await pool.query(
      'SELECT id FROM participation WHERE utilisateur_id = $1 AND salle_id = $2',
      [utilisateurId, salleId]
    );

    if (existing.rows.length > 0) {
      throw new Error('Déjà membre de cette salle');
    }

    await pool.query(
      `INSERT INTO participation (utilisateur_id, salle_id, role)
       VALUES ($1, $2, 'MEMBRE')`,
      [utilisateurId, salleId]
    );

    return { success: true };
  }

  /**
   * Obtenir les salles disponibles pour un utilisateur
   */
  async getSallesDisponibles(utilisateurId) {
    const result = await pool.query(
      `SELECT s.*, 
              u.prenom as createur_prenom, 
              u.nom as createur_nom,
              COUNT(p.id) as nb_membres,
              EXISTS(
                SELECT 1 FROM participation 
                WHERE salle_id = s.id AND utilisateur_id = $1
              ) as est_membre
       FROM salle s
       JOIN utilisateur u ON s.createur_id = u.id
       LEFT JOIN participation p ON s.id = p.salle_id
       WHERE s.statut != 'FERMEE'
       GROUP BY s.id, u.prenom, u.nom
       ORDER BY s.date_creation DESC`,
      [utilisateurId]
    );
    return result.rows;
  }

  /**
   * Obtenir les salles d'un utilisateur
   */
  async getMesSalles(utilisateurId) {
    const result = await pool.query(
      `SELECT s.*, p.role,
              (SELECT COUNT(*) FROM participation WHERE salle_id = s.id) as nb_membres
       FROM salle s
       JOIN participation p ON s.id = p.salle_id
       WHERE p.utilisateur_id = $1
       ORDER BY p.date_join DESC`,
      [utilisateurId]
    );
    return result.rows;
  }
}

module.exports = new SalleService();
