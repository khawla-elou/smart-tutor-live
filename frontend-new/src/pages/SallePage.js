import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../contexts/ToastContext';
import { salleAPI, invitationAPI, seanceAPI } from '../services/api';
import './SallePage.css';

export function SallePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { success, error } = useToast();
  
  // Socket
  const {
    connect,
    joinRoom,
    leaveRoom,
    sendMessage,
    sendDrawing,
    lockBoard,
    unlockBoard,
    clearBoard,
    startCall,
    endCall,
    connected
  } = useSocket();

  // State
  const [salle, setSalle] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [participants, setParticipants] = useState([]);
  const [isBoardLocked, setIsBoardLocked] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [tuteurs, setTuteurs] = useState([]);
  const [selectedTuteur, setSelectedTuteur] = useState('');
  const [seances, setSeances] = useState([]);
  const [inCall, setInCall] = useState(false);
  const [callSession, setCallSession] = useState(null);
  const [isCoAdmin, setIsCoAdmin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Charger la salle
  useEffect(() => {
    loadSalle();
    loadSeances();
  }, [id]);

  // Connexion socket
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      connect(token);
    }
  }, [connect]);

  // Rejoindre la room quand connecté
  useEffect(() => {
    if (connected && id) {
      joinRoom(id);
    }
    
    return () => {
      if (id) {
        leaveRoom(id);
      }
    };
  }, [connected, id, joinRoom, leaveRoom]);

  const loadSalle = async () => {
    try {
      const data = await salleAPI.getById(id);
      setSalle(data);
      setParticipants(data.membres || []);
      
      // Vérifier les rôles
      const myParticipation = data.membres?.find(m => m.id === user?.id);
      setIsCoAdmin(myParticipation?.role === 'CO_ADMIN');
      setIsAdmin(myParticipation?.role === 'ADMIN' || user?.role === 'admin');
    } catch (err) {
      error('Erreur lors du chargement de la salle');
      navigate('/dashboard');
    }
  };

  const loadSeances = async () => {
    try {
      const data = await seanceAPI.getBySalle(id);
      setSeances(data);
    } catch (err) {
      console.error('Error loading seances:', err);
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    
    sendMessage(id, newMessage);
    
    // Ajouter localement pour feedback immédiat
    const msg = {
      id: Date.now(),
      contenu: newMessage,
      horodatage: new Date().toISOString(),
      utilisateur: {
        id: user.id,
        prenom: user.prenom,
        nom: user.nom,
        role: user.role
      }
    };
    setMessages(prev => [...prev, msg]);
    setNewMessage('');
  };

  const handleInviteTuteur = async () => {
    if (!selectedTuteur) {
      error('Veuillez sélectionner un tuteur');
      return;
    }
    
    try {
      await invitationAPI.inviterTuteur(id, selectedTuteur);
      success('Invitation envoyée au tuteur');
      setShowInviteModal(false);
      setSelectedTuteur('');
    } catch (err) {
      error(err.message);
    }
  };

  // Canvas drawing
  const startDrawing = (e) => {
    if (isBoardLocked && !isCoAdmin) return;
    
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setIsDrawing(true);
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    if (isBoardLocked && !isCoAdmin) return;
    
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const ctx = canvas.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
    
    // Envoyer via socket
    sendDrawing(id, { x, y, type: 'draw' });
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const handleClearBoard = () => {
    if (!isCoAdmin) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    clearBoard(id);
  };

  const handleLockBoard = () => {
    if (!isCoAdmin) return;
    
    if (isBoardLocked) {
      unlockBoard(id);
      setIsBoardLocked(false);
    } else {
      lockBoard(id);
      setIsBoardLocked(true);
    }
  };

  const handleStartCall = () => {
    if (!isAdmin && !isCoAdmin) {
      error('Seul l\'admin ou le tuteur peut lancer un appel');
      return;
    }
    
    startCall(id);
    setInCall(true);
  };

  const handleEndCall = () => {
    endCall(id, callSession?.uuid);
    setInCall(false);
    setCallSession(null);
  };

  const handleQuitter = async () => {
    if (!window.confirm('Voulez-vous vraiment quitter cette salle ?')) return;
    
    try {
      await salleAPI.quitter(id);
      success('Vous avez quitté la salle');
      navigate('/dashboard');
    } catch (err) {
      error(err.message);
    }
  };

  if (!salle) {
    return <div className="loading-screen">Chargement...</div>;
  }

  return (
    <div className="salle-page">
      {/* Header */}
      <header className="salle-header">
        <div className="salle-title">
          <h1>{salle.nom}</h1>
          <span className={`status-badge ${salle.statut.toLowerCase()}`}>
            {salle.statut}
          </span>
        </div>
        <div className="salle-actions">
          {(isAdmin || isCoAdmin) && (
            <button className="btn-icon" onClick={() => setShowInviteModal(true)} title="Inviter">
              👤+
            </button>
          )}
          <button 
            className={`btn-icon ${inCall ? 'active' : ''}`} 
            onClick={inCall ? handleEndCall : handleStartCall}
            title={inCall ? 'Terminer l\'appel' : 'Lancer un appel'}
          >
            📞
          </button>
          <button className="btn-icon btn-danger" onClick={handleQuitter} title="Quitter">
            🚪
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="salle-content">
        {/* Left: Whiteboard */}
        <div className="whiteboard-section">
          <div className="whiteboard-toolbar">
            <span>Tableau blanc</span>
            {isCoAdmin && (
              <>
                <button 
                  className={isBoardLocked ? 'active' : ''}
                  onClick={handleLockBoard}
                >
                  {isBoardLocked ? '🔓 Débloquer' : '🔒 Bloquer'}
                </button>
                <button onClick={handleClearBoard}>🗑️ Effacer</button>
              </>
            )}
            {isBoardLocked && <span className="locked-indicator">🔒 Verrouillé</span>}
          </div>
          <canvas
            ref={canvasRef}
            className="whiteboard-canvas"
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            width={800}
            height={500}
          />
        </div>

        {/* Right: Sidebar */}
        <div className="salle-sidebar">
          {/* Tabs */}
          <div className="sidebar-tabs">
            <button 
              className={activeTab === 'chat' ? 'active' : ''}
              onClick={() => setActiveTab('chat')}
            >
              💬 Chat
            </button>
            <button 
              className={activeTab === 'participants' ? 'active' : ''}
              onClick={() => setActiveTab('participants')}
            >
              👥 ({participants.length})
            </button>
            <button 
              className={activeTab === 'seances' ? 'active' : ''}
              onClick={() => setActiveTab('seances')}
            >
              📅 ({seances.length})
            </button>
          </div>

          {/* Tab Content */}
          <div className="sidebar-content">
            {activeTab === 'chat' && (
              <>
                <div className="chat-messages">
                  {messages.length === 0 ? (
                    <p className="empty">Aucun message encore</p>
                  ) : (
                    messages.map(msg => (
                      <div 
                        key={msg.id} 
                        className={`message ${msg.utilisateur?.id === user?.id ? 'own' : ''}`}
                      >
                        <div className="message-header">
                          <span className="author">
                            {msg.utilisateur?.prenom} {msg.utilisateur?.nom}
                          </span>
                          <span className="time">
                            {new Date(msg.horodatage).toLocaleTimeString('fr-FR', { 
                              hour: '2-digit', 
                              minute: '2-digit' 
                            })}
                          </span>
                        </div>
                        <p className="message-content">{msg.contenu}</p>
                      </div>
                    ))
                  )}
                </div>
                <form className="chat-input" onSubmit={handleSendMessage}>
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Votre message..."
                  />
                  <button type="submit">➤</button>
                </form>
              </>
            )}

            {activeTab === 'participants' && (
              <div className="participants-list">
                {participants.map(p => (
                  <div key={p.id} className="participant">
                    <div className="participant-avatar">
                      {p.prenom?.charAt(0).toUpperCase()}
                    </div>
                    <div className="participant-info">
                      <span className="name">{p.prenom} {p.nom}</span>
                      <span className={`role ${p.role_salle?.toLowerCase()}`}>
                        {p.role_salle}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'seances' && (
              <div className="seances-list-compact">
                {seances.length === 0 ? (
                  <p className="empty">Aucune séance planifiée</p>
                ) : (
                  seances.map(s => (
                    <div key={s.id} className="seance-compact">
                      <h5>{s.titre}</h5>
                      <p>{new Date(s.date_debut).toLocaleString('fr-FR')}</p>
                      <span className={`status ${s.statut.toLowerCase()}`}>
                        {s.statut}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Inviter Tuteur */}
      {showInviteModal && (
        <div className="modal-overlay" onClick={() => setShowInviteModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Inviter un tuteur</h3>
            <p>Sélectionnez un tuteur à inviter dans cette salle.</p>
            <div className="form-group">
              <label>Tuteur</label>
              <select
                value={selectedTuteur}
                onChange={(e) => setSelectedTuteur(e.target.value)}
              >
                <option value="">Choisir un tuteur...</option>
                {tuteurs.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.prenom} {t.nom} - {t.specialites?.join(', ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowInviteModal(false)}>
                Annuler
              </button>
              <button className="btn-primary" onClick={handleInviteTuteur}>
                Inviter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
