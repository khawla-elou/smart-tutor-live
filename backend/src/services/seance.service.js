const pool = require('../config/database');

/**
 * Service de gestion des séances
 * Implémente les règles métier RM-10 et RM-11
 */

class SeanceService {
  /**
   * Vérifier les conflits de disponibilité pour un tuteur
   * RM-10: Un tuteur ne peut pas avoir deux séances en conflit horaire
   */
  async verifierConflitTuteur(tuteurId, dateDebut, duree, seanceId = null) {
    const dateFin = new Date(new Date(dateDebut).getTime() + duree * 60000);
    
    const query = `
      SELECT id, titre, date_debut, duree
      FROM seance
      WHERE tuteur_id = $1
        AND statut IN ('PLANIFIEE', 'EN_COURS')
        AND id != COALESCE($4, 0)
        AND (
          (date_debut <= $2 AND date_debut + (duree || ' minutes')::interval > $2)
          OR
          (date_debut < $3 AND date_debut + (duree || ' minutes')::interval >= $3)
          OR
          (date_debut >= $2 AND date_debut + (duree || ' minutes')::interval <= $3)
        )
    `;
    
    const result = await pool.query(query, [tuteurId, dateDebut, dateFin, seanceId]);
    return result.rows;
  }

  /**
   * Planifier une séance
   * RM-10: Vérification des conflits obligatoire
   */
  async planifierSeance(titre, description, matiere, dateDebut, duree, salleId, tuteurId) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Vérifier que le tuteur est bien co-admin de la salle
      const roleCheck = await client.query(
        `SELECT role FROM participation 
         WHERE utilisateur_id = $1 AND salle_id = $2`,
        [tuteurId, salleId]
      );

      if (roleCheck.rows.length === 0 || roleCheck.rows[0].role === 'MEMBRE') {
        throw new Error('Vous devez être co-admin de la salle pour planifier une séance');
      }

      // Vérifier les conflits RM-10
      const conflits = await this.verifierConflitTuteur(tuteurId, dateDebut, duree);
      if (conflits.length > 0) {
        throw new Error(`Conflit avec une autre séance: "${conflits[0].titre}"`);
      }

      // Créer la séance
      const result = await client.query(
        `INSERT INTO seance (titre, description, matiere, date_debut, duree, salle_id, tuteur_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [titre, description, matiere, dateDebut, duree, salleId, tuteurId]
      );

      await client.query('COMMIT');
      return result.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Reporter une séance
   */
  async reporterSeance(seanceId, tuteurId, nouvelleDate, nouvelleDuree = null) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Vérifier l'ownership
      const seanceCheck = await client.query(
        'SELECT * FROM seance WHERE id = $1 AND tuteur_id = $2',
        [seanceId, tuteurId]
      );

      if (seanceCheck.rows.length === 0) {
        throw new Error('Séance non trouvée ou accès non autorisé');
      }

      const seance = seanceCheck.rows[0];
      const duree = nouvelleDuree || seance.duree;

      // Vérifier les conflits
      const conflits = await this.verifierConflitTuteur(tuteurId, nouvelleDate, duree, seanceId);
      if (conflits.length > 0) {
        throw new Error(`Conflit avec une autre séance: "${conflits[0].titre}"`);
      }

      await client.query(
        'UPDATE seance SET date_debut = $1, duree = $2 WHERE id = $3',
        [nouvelleDate, duree, seanceId]
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Annuler une séance
   */
  async annulerSeance(seanceId, tuteurId) {
    const result = await pool.query(
      `UPDATE seance 
       SET statut = 'ANNULEE'
       WHERE id = $1 AND tuteur_id = $2
       RETURNING *`,
      [seanceId, tuteurId]
    );

    if (result.rows.length === 0) {
      throw new Error('Séance non trouvée ou accès non autorisé');
    }

    return result.rows[0];
  }

  /**
   * Démarrer une séance
   */
  async demarrerSeance(seanceId, tuteurId) {
    const result = await pool.query(
      `UPDATE seance 
       SET statut = 'EN_COURS'
       WHERE id = $1 AND tuteur_id = $2 AND statut = 'PLANIFIEE'
       RETURNING *`,
      [seanceId, tuteurId]
    );

    if (result.rows.length === 0) {
      throw new Error('Séance non trouvée ou déjà démarrée/terminée');
    }

    return result.rows[0];
  }

  /**
   * Terminer une séance
   */
  async terminerSeance(seanceId, tuteurId) {
    const result = await pool.query(
      `UPDATE seance 
       SET statut = 'REALISEE'
       WHERE id = $1 AND tuteur_id = $2 AND statut = 'EN_COURS'
       RETURNING *`,
      [seanceId, tuteurId]
    );

    if (result.rows.length === 0) {
      throw new Error('Séance non trouvée ou non en cours');
    }

    return result.rows[0];
  }

  /**
   * Obtenir les séances d'une salle
   */
  async getSeancesBySalle(salleId) {
    const result = await pool.query(
      `SELECT s.*, u.prenom as tuteur_prenom, u.nom as tuteur_nom
       FROM seance s
       JOIN utilisateur u ON s.tuteur_id = u.id
       WHERE s.salle_id = $1
       ORDER BY s.date_debut DESC`,
      [salleId]
    );
    return result.rows;
  }

  /**
   * Obtenir les séances d'un utilisateur (pour l'emploi du temps)
   * RM-11: Un étudiant peut avoir plusieurs séances à la même heure
   */
  async getSeancesUtilisateur(utilisateurId, role, dateDebut, dateFin) {
    let query;
    let params;

    if (role === 'tuteur') {
      // Séances où il est tuteur
      query = `
        SELECT s.*, sal.nom as salle_nom
        FROM seance s
        JOIN salle sal ON s.salle_id = sal.id
        WHERE s.tuteur_id = $1
          AND s.date_debut BETWEEN $2 AND $3
          AND s.statut IN ('PLANIFIEE', 'EN_COURS')
        ORDER BY s.date_debut
      `;
      params = [utilisateurId, dateDebut, dateFin];
    } else {
      // Séances des salles où il est membre
      query = `
        SELECT s.*, sal.nom as salle_nom
        FROM seance s
        JOIN salle sal ON s.salle_id = sal.id
        JOIN participation p ON sal.id = p.salle_id
        WHERE p.utilisateur_id = $1
          AND s.date_debut BETWEEN $2 AND $3
          AND s.statut IN ('PLANIFIEE', 'EN_COURS')
        ORDER BY s.date_debut
      `;
      params = [utilisateurId, dateDebut, dateFin];
    }

    const result = await pool.query(query, params);
    return result.rows;
  }

  /**
   * Obtenir les créneaux disponibles d'un tuteur pour une date donnée
   */
  async getCreneauxDisponibles(tuteurId, date) {
    const jourSemaine = new Date(date).getDay(); // 0 = Dimanche

    // Récupérer les disponibilités déclarées du tuteur
    const dispos = await pool.query(
      `SELECT heure_debut, heure_fin
       FROM disponibilite_tuteur
       WHERE tuteur_id = $1 AND jour_semaine = $2`,
      [tuteurId, jourSemaine]
    );

    if (dispos.rows.length === 0) {
      return []; // Pas de disponibilité ce jour
    }

    // Récupérer les séances déjà planifiées ce jour
    const dateDebut = new Date(date);
    dateDebut.setHours(0, 0, 0, 0);
    const dateFin = new Date(date);
    dateFin.setHours(23, 59, 59, 999);

    const seances = await pool.query(
      `SELECT date_debut, duree
       FROM seance
       WHERE tuteur_id = $1
         AND date_debut BETWEEN $2 AND $3
         AND statut IN ('PLANIFIEE', 'EN_COURS')`,
      [tuteurId, dateDebut, dateFin]
    );

    // Construire les créneaux disponibles (simplifié)
    const creneauxOccupes = seances.rows.map(s => ({
      debut: new Date(s.date_debut),
      fin: new Date(new Date(s.date_debut).getTime() + s.duree * 60000)
    }));

    return {
      disponibilites: dispos.rows,
      occupes: creneauxOccupes
    };
  }
}

module.exports = new SeanceService();
