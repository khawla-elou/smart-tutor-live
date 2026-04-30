-- =====================================================
-- SMART TUTOR LIVE - Schéma SQL Complet
-- =====================================================

-- Suppression des tables existantes (ordre inverse des dépendances)
DROP TABLE IF EXISTS evaluation CASCADE;
DROP TABLE IF EXISTS participation_appel CASCADE;
DROP TABLE IF EXISTS session_appel CASCADE;
DROP TABLE IF EXISTS disponibilite_tuteur CASCADE;
DROP TABLE IF EXISTS fichier_partage CASCADE;
DROP TABLE IF EXISTS message CASCADE;
DROP TABLE IF EXISTS seance CASCADE;
DROP TABLE IF EXISTS invitation CASCADE;
DROP TABLE IF EXISTS participation CASCADE;
DROP TABLE IF EXISTS salle CASCADE;
DROP TABLE IF EXISTS administrateur CASCADE;
DROP TABLE IF EXISTS tuteur CASCADE;
DROP TABLE IF EXISTS etudiant CASCADE;
DROP TABLE IF EXISTS utilisateur CASCADE;

-- =====================================================
-- TYPES ENUMÉRÉS
-- =====================================================
DROP TYPE IF EXISTS statut_tuteur CASCADE;
DROP TYPE IF EXISTS type_salle CASCADE;
DROP TYPE IF EXISTS statut_salle CASCADE;
DROP TYPE IF EXISTS role_salle CASCADE;
DROP TYPE IF EXISTS statut_invitation CASCADE;
DROP TYPE IF EXISTS type_invitation CASCADE;
DROP TYPE IF EXISTS statut_seance CASCADE;

CREATE TYPE statut_tuteur AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED');
CREATE TYPE type_salle AS ENUM ('PUBLIQUE', 'PRIVEE');
CREATE TYPE statut_salle AS ENUM ('ACTIVE_AVEC_TUTEUR', 'ACTIVE_SANS_TUTEUR', 'HORS_LIGNE', 'FERMEE');
CREATE TYPE role_salle AS ENUM ('ADMIN', 'CO_ADMIN', 'MEMBRE');
CREATE TYPE statut_invitation AS ENUM ('EN_ATTENTE', 'ACCEPTEE', 'REFUSEE', 'EXPIREE');
CREATE TYPE type_invitation AS ENUM ('VERS_ETUDIANT', 'VERS_TUTEUR');
CREATE TYPE statut_seance AS ENUM ('PLANIFIEE', 'EN_COURS', 'REALISEE', 'ANNULEE');

-- =====================================================
-- TABLE UTILISATEUR (classe parent)
-- =====================================================
CREATE TABLE utilisateur (
    id SERIAL PRIMARY KEY,
    prenom VARCHAR(100) NOT NULL,
    nom VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    photo_profil VARCHAR(500),
    date_inscription TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    derniere_connexion TIMESTAMP,
    est_bloque BOOLEAN DEFAULT FALSE,
    tentatives_connexion INTEGER DEFAULT 0,
    role VARCHAR(20) NOT NULL CHECK (role IN ('etudiant', 'tuteur', 'admin'))
);

-- =====================================================
-- TABLE ETUDIANT (hérite de Utilisateur)
-- =====================================================
CREATE TABLE etudiant (
    id INTEGER PRIMARY KEY REFERENCES utilisateur(id) ON DELETE CASCADE,
    niveau_etude VARCHAR(20),
    filiere VARCHAR(100),
    etablissement VARCHAR(200)
);

-- =====================================================
-- TABLE TUTEUR (hérite de Utilisateur)
-- =====================================================
CREATE TABLE tuteur (
    id INTEGER PRIMARY KEY REFERENCES utilisateur(id) ON DELETE CASCADE,
    specialites TEXT[], -- Array de strings PostgreSQL
    biographie TEXT,
    cv_url VARCHAR(500),
    note_moyenne DECIMAL(2,1) DEFAULT 0.0 CHECK (note_moyenne >= 0 AND note_moyenne <= 5),
    statut statut_tuteur DEFAULT 'PENDING'
);

-- =====================================================
-- TABLE ADMINISTRATEUR (hérite de Utilisateur)
-- =====================================================
CREATE TABLE administrateur (
    id INTEGER PRIMARY KEY REFERENCES utilisateur(id) ON DELETE CASCADE,
    date_nomination TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE SALLE
-- =====================================================
CREATE TABLE salle (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(200) NOT NULL,
    description TEXT,
    type type_salle DEFAULT 'PUBLIQUE',
    statut statut_salle DEFAULT 'HORS_LIGNE',
    capacite_max INTEGER DEFAULT 30,
    matiere VARCHAR(100),
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    createur_id INTEGER NOT NULL REFERENCES utilisateur(id),
    tuteur_id INTEGER REFERENCES utilisateur(id), -- Tuteur actuel (co-admin)
    -- Contrainte: max 1 tuteur par salle
    CONSTRAINT unique_tuteur_per_salle UNIQUE (tuteur_id)
);

-- =====================================================
-- TABLE PARTICIPATION (association Utilisateur-Salle)
-- =====================================================
CREATE TABLE participation (
    id SERIAL PRIMARY KEY,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateur(id) ON DELETE CASCADE,
    salle_id INTEGER NOT NULL REFERENCES salle(id) ON DELETE CASCADE,
    role role_salle DEFAULT 'MEMBRE',
    date_join TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(utilisateur_id, salle_id) -- Un utilisateur ne participe qu'une fois à une salle
);

-- =====================================================
-- TABLE INVITATION
-- =====================================================
CREATE TABLE invitation (
    id SERIAL PRIMARY KEY,
    expediteur_id INTEGER NOT NULL REFERENCES utilisateur(id) ON DELETE CASCADE,
    destinataire_id INTEGER NOT NULL REFERENCES utilisateur(id) ON DELETE CASCADE,
    salle_id INTEGER NOT NULL REFERENCES salle(id) ON DELETE CASCADE,
    type_invitation type_invitation NOT NULL,
    statut statut_invitation DEFAULT 'EN_ATTENTE',
    date_envoi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_reponse TIMESTAMP,
    CONSTRAINT no_self_invite CHECK (expediteur_id != destinataire_id)
);

-- =====================================================
-- TABLE SEANCE
-- =====================================================
CREATE TABLE seance (
    id SERIAL PRIMARY KEY,
    titre VARCHAR(200) NOT NULL,
    description TEXT,
    matiere VARCHAR(100),
    date_debut TIMESTAMP NOT NULL,
    duree INTEGER NOT NULL, -- en minutes
    statut statut_seance DEFAULT 'PLANIFIEE',
    salle_id INTEGER NOT NULL REFERENCES salle(id) ON DELETE CASCADE,
    tuteur_id INTEGER NOT NULL REFERENCES utilisateur(id),
    session_appel_uuid UUID -- Référence optionnelle à la session d'appel
);

-- =====================================================
-- TABLE SESSION_APPEL
-- =====================================================
CREATE TABLE session_appel (
    uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    salle_id INTEGER NOT NULL REFERENCES salle(id) ON DELETE CASCADE,
    initiateur_id INTEGER NOT NULL REFERENCES utilisateur(id),
    date_debut TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_fin TIMESTAMP,
    actif BOOLEAN DEFAULT TRUE
);

-- =====================================================
-- TABLE PARTICIPATION_APPEL
-- =====================================================
CREATE TABLE participation_appel (
    id SERIAL PRIMARY KEY,
    session_uuid UUID NOT NULL REFERENCES session_appel(uuid) ON DELETE CASCADE,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateur(id) ON DELETE CASCADE,
    micro_coupe BOOLEAN DEFAULT FALSE,
    a_rejoint BOOLEAN DEFAULT FALSE,
    date_rejoint TIMESTAMP,
    UNIQUE(session_uuid, utilisateur_id)
);

-- =====================================================
-- TABLE MESSAGE
-- =====================================================
CREATE TABLE message (
    id SERIAL PRIMARY KEY,
    contenu TEXT NOT NULL,
    horodatage TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateur(id),
    salle_id INTEGER NOT NULL REFERENCES salle(id) ON DELETE CASCADE
);

-- =====================================================
-- TABLE FICHIER_PARTAGE
-- =====================================================
CREATE TABLE fichier_partage (
    id SERIAL PRIMARY KEY,
    nom_fichier VARCHAR(255) NOT NULL,
    url_telechargement VARCHAR(500) NOT NULL,
    taille BIGINT NOT NULL, -- en octets
    type_mime VARCHAR(100),
    date_upload TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateur(id),
    salle_id INTEGER NOT NULL REFERENCES salle(id) ON DELETE CASCADE
);

-- =====================================================
-- TABLE DISPONIBILITE_TUTEUR
-- =====================================================
CREATE TABLE disponibilite_tuteur (
    id SERIAL PRIMARY KEY,
    tuteur_id INTEGER NOT NULL REFERENCES utilisateur(id) ON DELETE CASCADE,
    jour_semaine INTEGER NOT NULL CHECK (jour_semaine BETWEEN 0 AND 6), -- 0=Dimanche, 6=Samedi
    heure_debut TIME NOT NULL,
    heure_fin TIME NOT NULL,
    CONSTRAINT valid_hours CHECK (heure_fin > heure_debut)
);

-- =====================================================
-- TABLE EVALUATION
-- =====================================================
CREATE TABLE evaluation (
    id SERIAL PRIMARY KEY,
    note INTEGER NOT NULL CHECK (note BETWEEN 1 AND 5),
    commentaire TEXT,
    date_evaluation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    etudiant_id INTEGER NOT NULL REFERENCES utilisateur(id),
    tuteur_id INTEGER NOT NULL REFERENCES utilisateur(id),
    seance_id INTEGER NOT NULL REFERENCES seance(id),
    UNIQUE(etudiant_id, seance_id) -- Un étudiant évalue une seule fois par séance
);

-- =====================================================
-- INDEXES POUR PERFORMANCE
-- =====================================================
CREATE INDEX idx_utilisateur_email ON utilisateur(email);
CREATE INDEX idx_utilisateur_role ON utilisateur(role);
CREATE INDEX idx_salle_createur ON salle(createur_id);
CREATE INDEX idx_salle_statut ON salle(statut);
CREATE INDEX idx_participation_salle ON participation(salle_id);
CREATE INDEX idx_participation_user ON participation(utilisateur_id);
CREATE INDEX idx_invitation_dest ON invitation(destinataire_id);
CREATE INDEX idx_invitation_statut ON invitation(statut);
CREATE INDEX idx_message_salle ON message(salle_id);
CREATE INDEX idx_seance_tuteur ON seance(tuteur_id);
CREATE INDEX idx_seance_date ON seance(date_debut);

-- =====================================================
-- FONCTIONS ET TRIGGERS
-- =====================================================

-- Fonction pour mettre à jour la note moyenne du tuteur après évaluation
CREATE OR REPLACE FUNCTION update_tuteur_note_moyenne()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE tuteur 
    SET note_moyenne = (
        SELECT ROUND(AVG(note)::numeric, 1) 
        FROM evaluation 
        WHERE tuteur_id = NEW.tuteur_id
    )
    WHERE id = NEW.tuteur_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_note_moyenne
AFTER INSERT ON evaluation
FOR EACH ROW
EXECUTE FUNCTION update_tuteur_note_moyenne();

-- Fonction pour nettoyer une salle quand l'admin quitte définitivement
CREATE OR REPLACE FUNCTION check_salle_admin_exit()
RETURNS TRIGGER AS $$
BEGIN
    -- Si l'admin (créateur) quitte la participation
    IF OLD.role = 'ADMIN' THEN
        -- Supprimer la salle entièrement
        DELETE FROM salle WHERE id = OLD.salle_id;
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_admin_exit
AFTER DELETE ON participation
FOR EACH ROW
WHEN (OLD.role = 'ADMIN')
EXECUTE FUNCTION check_salle_admin_exit();

-- =====================================================
-- DONNÉES DE TEST (optionnel)
-- =====================================================

-- Admin général par défaut
INSERT INTO utilisateur (prenom, nom, email, mot_de_passe, role) 
VALUES ('Admin', 'Général', 'admin@smarttutor.com', '$2a$10$YourHashedPasswordHere', 'admin');

INSERT INTO administrateur (id) VALUES (1);
