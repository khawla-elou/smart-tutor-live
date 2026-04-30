const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
require('dotenv').config();

const { apiLimiter, authLimiter } = require('./middlewares/rateLimit.middleware');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler.middleware');
const { socketAuth } = require('./middlewares/auth.middleware');
const pool = require('./config/database');

// Routes
const authRoutes = require('./routes/auth.routes');
const sallesRoutes = require('./routes/salles.routes');
const seancesRoutes = require('./routes/seances.routes');
const invitationsRoutes = require('./routes/invitations.routes');

const app = express();
const server = http.createServer(app);

// Configuration CORS sécurisée
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

// Middlewares de sécurité
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:"],
    },
  },
}));

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting global
app.use('/api', apiLimiter);

// ============================================
// ROUTES API
// ============================================
app.use('/api/auth', authRoutes);
app.use('/api/salles', sallesRoutes);
app.use('/api/seances', seancesRoutes);
app.use('/api/invitations', invitationsRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// ============================================
// SOCKET.IO - Configuration sécurisée
// ============================================
const io = new Server(server, {
  cors: corsOptions,
  pingTimeout: 60000,
  pingInterval: 25000
});

// Authentification Socket.IO
io.use(socketAuth);

// Gestion des connexions Socket.IO
io.on('connection', (socket) => {
  console.log(`Utilisateur connecté: ${socket.user.prenom} ${socket.user.nom} (${socket.user.id})`);

  // Rejoindre une salle
  socket.on('join-room', async (salleId) => {
    try {
      // Vérifier que l'utilisateur est membre de la salle
      const membreCheck = await pool.query(
        'SELECT role FROM participation WHERE utilisateur_id = $1 AND salle_id = $2',
        [socket.user.id, salleId]
      );

      if (membreCheck.rows.length === 0) {
        socket.emit('error', { message: 'Accès refusé à cette salle' });
        return;
      }

      const roomName = `salle-${salleId}`;
      socket.join(roomName);
      socket.currentRoom = roomName;
      socket.salleId = salleId;
      socket.roleSalle = membreCheck.rows[0].role;

      // Notifier les autres membres
      socket.to(roomName).emit('user-joined', {
        userId: socket.user.id,
        prenom: socket.user.prenom,
        nom: socket.user.nom,
        role: socket.user.role,
        roleSalle: membreCheck.rows[0].role
      });

      console.log(`Socket ${socket.id} a rejoint ${roomName}`);
    } catch (err) {
      console.error('Error joining room:', err);
      socket.emit('error', { message: 'Erreur lors de la connexion à la salle' });
    }
  });

  // Quitter une salle
  socket.on('leave-room', (salleId) => {
    const roomName = `salle-${salleId}`;
    socket.leave(roomName);
    socket.to(roomName).emit('user-left', {
      userId: socket.user.id,
      prenom: socket.user.prenom
    });
    console.log(`Socket ${socket.id} a quitté ${roomName}`);
  });

  // Chat - Envoyer un message
  socket.on('send-message', async (data) => {
    const { salleId, contenu } = data;
    const roomName = `salle-${salleId}`;

    try {
      // Sauvegarder le message en base
      const result = await pool.query(
        `INSERT INTO message (contenu, utilisateur_id, salle_id)
         VALUES ($1, $2, $3)
         RETURNING id, horodatage`,
        [contenu, socket.user.id, salleId]
      );

      const message = {
        id: result.rows[0].id,
        contenu,
        horodatage: result.rows[0].horodatage,
        utilisateur: {
          id: socket.user.id,
          prenom: socket.user.prenom,
          nom: socket.user.nom,
          role: socket.user.role
        }
      };

      // Diffuser à tous les membres de la salle
      io.to(roomName).emit('new-message', message);
    } catch (err) {
      console.error('Error saving message:', err);
      socket.emit('error', { message: 'Erreur lors de l\'envoi du message' });
    }
  });

  // Tableau blanc - Dessiner
  socket.on('draw', (data) => {
    const { salleId, drawingData } = data;
    const roomName = `salle-${salleId}`;
    
    // Vérifier si l'utilisateur est co-admin (tuteur) ou admin
    const canDraw = socket.roleSalle === 'CO_ADMIN' || socket.roleSalle === 'ADMIN';
    
    if (canDraw) {
      socket.to(roomName).emit('drawing', drawingData);
    }
  });

  // Tableau blanc - Bloquer écriture (tuteur uniquement)
  socket.on('lock-board', (salleId) => {
    const roomName = `salle-${salleId}`;
    
    // Seul le co-admin (tuteur) peut bloquer
    if (socket.roleSalle === 'CO_ADMIN') {
      io.to(roomName).emit('board-locked', {
        lockedBy: socket.user.id,
        lockedByName: `${socket.user.prenom} ${socket.user.nom}`
      });
    }
  });

  // Tableau blanc - Débloquer écriture (tuteur uniquement)
  socket.on('unlock-board', (salleId) => {
    const roomName = `salle-${salleId}`;
    
    if (socket.roleSalle === 'CO_ADMIN') {
      io.to(roomName).emit('board-unlocked', {
        unlockedBy: socket.user.id
      });
    }
  });

  // Tableau blanc - Effacer (tuteur uniquement)
  socket.on('clear-board', (salleId) => {
    const roomName = `salle-${salleId}`;
    
    if (socket.roleSalle === 'CO_ADMIN') {
      io.to(roomName).emit('board-cleared', {
        clearedBy: socket.user.id
      });
    }
  });

  // Appel audio/vidéo - Signal WebRTC
  socket.on('call-offer', (data) => {
    const { targetUserId, offer } = data;
    // Trouver le socket de l'utilisateur cible
    const targetSocket = Array.from(io.sockets.sockets.values()).find(
      s => s.user?.id === targetUserId
    );
    
    if (targetSocket) {
      targetSocket.emit('call-offer', {
        from: socket.user.id,
        fromName: `${socket.user.prenom} ${socket.user.nom}`,
        offer
      });
    }
  });

  socket.on('call-answer', (data) => {
    const { targetUserId, answer } = data;
    const targetSocket = Array.from(io.sockets.sockets.values()).find(
      s => s.user?.id === targetUserId
    );
    
    if (targetSocket) {
      targetSocket.emit('call-answer', {
        from: socket.user.id,
        answer
      });
    }
  });

  socket.on('ice-candidate', (data) => {
    const { targetUserId, candidate } = data;
    const targetSocket = Array.from(io.sockets.sockets.values()).find(
      s => s.user?.id === targetUserId
    );
    
    if (targetSocket) {
      targetSocket.emit('ice-candidate', {
        from: socket.user.id,
        candidate
      });
    }
  });

  // Lancer un appel dans la salle
  socket.on('start-call', async (salleId) => {
    const roomName = `salle-${salleId}`;
    
    // Seul l'admin ou le co-admin peut lancer un appel
    if (socket.roleSalle === 'ADMIN' || socket.roleSalle === 'CO_ADMIN') {
      try {
        // Créer une session d'appel
        const result = await pool.query(
          `INSERT INTO session_appel (salle_id, initiateur_id)
           VALUES ($1, $2)
           RETURNING uuid`,
          [salleId, socket.user.id]
        );

        const callSession = {
          uuid: result.rows[0].uuid,
          salleId,
          initiateurId: socket.user.id,
          initiateurName: `${socket.user.prenom} ${socket.user.nom}`
        };

        io.to(roomName).emit('call-started', callSession);
      } catch (err) {
        console.error('Error starting call:', err);
        socket.emit('error', { message: 'Erreur lors du démarrage de l\'appel' });
      }
    }
  });

  // Terminer un appel
  socket.on('end-call', async (data) => {
    const { salleId, sessionUuid } = data;
    const roomName = `salle-${salleId}`;
    
    try {
      // Mettre à jour la session d'appel
      await pool.query(
        `UPDATE session_appel 
         SET date_fin = CURRENT_TIMESTAMP, actif = FALSE
         WHERE uuid = $1`,
        [sessionUuid]
      );

      io.to(roomName).emit('call-ended', {
        endedBy: socket.user.id,
        sessionUuid
      });
    } catch (err) {
      console.error('Error ending call:', err);
    }
  });

  // Déconnexion
  socket.on('disconnect', () => {
    console.log(`Déconnecté: ${socket.user?.prenom || 'Unknown'} (${socket.id})`);
    
    // Notifier la salle si l'utilisateur était dans une salle
    if (socket.currentRoom) {
      socket.to(socket.currentRoom).emit('user-disconnected', {
        userId: socket.user?.id,
        prenom: socket.user?.prenom
      });
    }
  });
});

// ============================================
// ERROR HANDLING
// ============================================
app.use(notFoundHandler);
app.use(errorHandler);

// ============================================
// DÉMARRAGE
// ============================================
const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`
🚀 =========================================
   Smart Tutor Live - Backend
   Port: ${PORT}
   Environnement: ${process.env.NODE_ENV || 'development'}
=========================================
  `);
});

// Gestion des erreurs non capturées
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

module.exports = { app, server, io };
