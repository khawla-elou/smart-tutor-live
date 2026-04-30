import { useEffect, useRef, useCallback, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:3001';

export function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);

  const connect = useCallback((token) => {
    if (socketRef.current?.connected) {
      return socketRef.current;
    }

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      console.log('Socket connecté:', socket.id);
      setConnected(true);
      setError(null);
    });

    socket.on('disconnect', (reason) => {
      console.log('Socket déconnecté:', reason);
      setConnected(false);
    });

    socket.on('connect_error', (err) => {
      console.error('Erreur de connexion socket:', err);
      setError(err.message);
      setConnected(false);
    });

    socket.on('error', (err) => {
      console.error('Socket error:', err);
      setError(err.message);
    });

    socketRef.current = socket;
    return socket;
  }, []);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setConnected(false);
    }
  }, []);

  const joinRoom = useCallback((salleId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('join-room', salleId);
    }
  }, []);

  const leaveRoom = useCallback((salleId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('leave-room', salleId);
    }
  }, []);

  const sendMessage = useCallback((salleId, contenu) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('send-message', { salleId, contenu });
    }
  }, []);

  const sendDrawing = useCallback((salleId, drawingData) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('draw', { salleId, drawingData });
    }
  }, []);

  const lockBoard = useCallback((salleId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('lock-board', salleId);
    }
  }, []);

  const unlockBoard = useCallback((salleId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('unlock-board', salleId);
    }
  }, []);

  const clearBoard = useCallback((salleId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('clear-board', salleId);
    }
  }, []);

  const startCall = useCallback((salleId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('start-call', salleId);
    }
  }, []);

  const endCall = useCallback((salleId, sessionUuid) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('end-call', { salleId, sessionUuid });
    }
  }, []);

  // Nettoyage au démontage
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    socket: socketRef.current,
    connected,
    error,
    connect,
    disconnect,
    joinRoom,
    leaveRoom,
    sendMessage,
    sendDrawing,
    lockBoard,
    unlockBoard,
    clearBoard,
    startCall,
    endCall,
  };
}

/**
 * Hook pour écouter les événements socket
 */
export function useSocketEvent(event, callback) {
  const socketRef = useRef(null);

  useEffect(() => {
    // Récupérer le socket global si disponible
    // Sinon, on suppose qu'il est passé via un contexte
    const token = localStorage.getItem('token');
    if (!token) return;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on(event, callback);

    return () => {
      socket.off(event, callback);
      socket.disconnect();
    };
  }, [event, callback]);
}
