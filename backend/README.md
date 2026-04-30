# Smart Tutor Live - Backend

API REST et serveur WebSocket pour la plateforme de tutorat Smart Tutor Live.

## Prérequis

- Node.js 18+
- PostgreSQL 14+
- npm ou yarn

## Installation

1. Installer les dépendances :
```bash
npm install
```

2. Copier et configurer le fichier d'environnement :
```bash
cp .env.example .env
# Modifier .env avec vos paramètres
```

3. Créer la base de données :
```bash
# Se connecter à PostgreSQL
psql -U postgres

# Créer la base de données
CREATE DATABASE smarttutor_db;
```

4. Initialiser le schéma :
```bash
# Exécuter le script SQL
psql -U postgres -d smarttutor_db -f src/config/database.sql
```

## Démarrage

Mode développement (avec auto-reload) :
```bash
npm run dev
```

Mode production :
```bash
npm start
```

## Architecture

```
src/
├── config/
│   ├── database.js      # Configuration PostgreSQL
│   └── database.sql     # Schéma SQL complet
├── controllers/         # Contrôleurs HTTP
│   ├── auth.controller.js
│   ├── salle.controller.js
│   ├── seance.controller.js
│   └── invitation.controller.js
├── middlewares/          # Middlewares Express
│   ├── auth.middleware.js      # Authentification JWT
│   ├── validation.middleware.js # Validation des entrées
│   ├── rateLimit.middleware.js  # Rate limiting
│   └── errorHandler.middleware.js # Gestion des erreurs
├── routes/             # Routes API
│   ├── auth.routes.js
│   ├── salles.routes.js
│   ├── seances.routes.js
│   └── invitations.routes.js
├── services/           # Logique métier
│   ├── salle.service.js
│   ├── seance.service.js
│   └── invitation.service.js
└── server.js           # Point d'entrée
```

## API Endpoints

### Authentification
- `POST /api/auth/inscription` - Inscription
- `POST /api/auth/connexion` - Connexion
- `GET /api/auth/me` - Profil utilisateur
- `GET /api/auth/tuteurs` - Liste des tuteurs actifs

### Admin
- `GET /api/auth/users` - Liste des utilisateurs
- `GET /api/auth/tuteurs/pending` - Tuteurs en attente
- `PUT /api/auth/tuteurs/:id/validate` - Valider/rejeter tuteur
- `PUT /api/auth/users/:id/toggle` - Bloquer/débloquer
- `DELETE /api/auth/users/:id` - Supprimer utilisateur
- `GET /api/auth/stats` - Statistiques globales

### Salles
- `GET /api/salles` - Liste des salles disponibles
- `GET /api/salles/mes-salles` - Mes salles
- `GET /api/salles/:id` - Détail d'une salle
- `POST /api/salles` - Créer une salle
- `POST /api/salles/:id/rejoindre` - Rejoindre une salle
- `DELETE /api/salles/:id/quitter` - Quitter une salle
- `PUT /api/salles/:id/fermer` - Fermer une salle

### Séances
- `GET /api/seances/mes-seances` - Mes séances
- `GET /api/seances/salle/:salleId` - Séances d'une salle
- `POST /api/seances` - Planifier une séance
- `PUT /api/seances/:id/reporter` - Reporter
- `PUT /api/seances/:id/annuler` - Annuler
- `PUT /api/seances/:id/demarrer` - Démarrer
- `PUT /api/seances/:id/terminer` - Terminer

### Invitations
- `GET /api/invitations/recues` - Invitations reçues
- `GET /api/invitations/envoyees` - Invitations envoyées
- `POST /api/invitations/tuteur` - Inviter un tuteur
- `POST /api/invitations/etudiant` - Inviter un étudiant
- `POST /api/invitations/demander` - Demander à rejoindre
- `PUT /api/invitations/:id/accepter` - Accepter
- `PUT /api/invitations/:id/refuser` - Refuser

## Socket.IO Events

### Client → Serveur
- `join-room` - Rejoindre une salle
- `leave-room` - Quitter une salle
- `send-message` - Envoyer un message
- `draw` - Dessiner sur le tableau
- `lock-board` - Verrouiller le tableau
- `unlock-board` - Déverrouiller le tableau
- `clear-board` - Effacer le tableau
- `start-call` - Lancer un appel
- `end-call` - Terminer un appel

### Serveur → Client
- `new-message` - Nouveau message
- `drawing` - Dessin reçu
- `board-locked` - Tableau verrouillé
- `board-unlocked` - Tableau déverrouillé
- `board-cleared` - Tableau effacé
- `call-started` - Appel démarré
- `call-ended` - Appel terminé
- `user-joined` - Utilisateur rejoint
- `user-left` - Utilisateur parti

## Règles Métier Implémentées

- **RM-01**: Validation obligatoire des tuteurs par admin
- **RM-02**: Une seule salle par tuteur
- **RM-04/05**: Gestion des salles publiques/privées
- **RM-07**: Remplacement automatique du tuteur
- **RM-08**: Suppression auto si admin quitte
- **RM-09**: Suppression auto si dernier membre quitte
- **RM-10**: Conflits de séances pour les tuteurs
- **RM-11**: Pas de conflits pour les étudiants
- **RM-12**: Permissions d'appel selon rôle
- **RM-13**: Permissions tableau blanc selon rôle

## Sécurité

- Authentification JWT avec expiration 24h
- Rate limiting sur les endpoints sensibles
- Validation des entrées avec express-validator
- CORS configuré
- Helmet pour les headers de sécurité
- Hashage bcrypt des mots de passe
- Protection contre les injections SQL (requêtes paramétrées)

## License

ISC
