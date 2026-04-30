# Smart Tutor Live - Frontend

Plateforme collaborative de tutorat en temps réel.

## Prérequis

- Node.js 18+
- npm ou yarn
- Backend Smart Tutor Live en cours d'exécution

## Installation

1. Installer les dépendances :
```bash
npm install
```

2. Copier le fichier de configuration :
```bash
cp .env.example .env
```

3. Modifier `.env` selon votre configuration :
```
REACT_APP_API_URL=http://localhost:3001/api
REACT_APP_SOCKET_URL=http://localhost:3001
```

## Démarrage

```bash
npm start
```

L'application sera accessible sur http://localhost:3000

## Fonctionnalités

### Pour les Étudiants
- Créer et rejoindre des salles d'étude
- Chat en temps réel
- Tableau blanc collaboratif
- Emploi du temps des séances
- Évaluer les tuteurs

### Pour les Tuteurs
- Devenir co-admin de salles
- Planifier des séances
- Gérer le tableau blanc (bloquer/débloquer)
- Lancer des appels audio/vidéo
- Recevoir des évaluations

### Pour les Administrateurs
- Valider les inscriptions des tuteurs
- Gérer les utilisateurs (bloquer/supprimer)
- Voir les statistiques globales
- Fermer des salles

## Architecture

```
src/
├── components/
│   ├── common/        # Composants réutilisables (Toast)
│   └── layout/        # Layout (Sidebar)
├── contexts/
│   └── AuthContext.js # Gestion de l'authentification
├── hooks/
│   └── useSocket.js   # Hook Socket.IO
├── pages/
│   ├── AuthPage.js         # Connexion/Inscription
│   ├── Dashboard.js        # Redirection selon rôle
│   ├── EtudiantDashboard.js # Dashboard étudiant
│   ├── TuteurDashboard.js   # Dashboard tuteur
│   ├── AdminDashboard.js    # Dashboard admin
│   └── SallePage.js        # Page de salle (chat, tableau blanc)
├── services/
│   └── api.js         # Services API
└── App.js             # Router et routes
```

## Technologies

- React 19
- React Router DOM 7
- Socket.IO Client
- CSS Modules

## Build Production

```bash
npm run build
```

Les fichiers seront générés dans le dossier `build/`.
