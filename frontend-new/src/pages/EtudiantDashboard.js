import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { salleAPI, invitationAPI, seanceAPI } from '../services/api';
import './Dashboard.css';

const SIDEBAR_ITEMS = [
  { id: 'salles', icon: '🏠', label: 'Salles', path: '/dashboard' },
  { id: 'mes-salles', icon: '📚', label: 'Mes salles' },
  { id: 'invitations', icon: '✉️', label: 'Invitations' },
  { id: 'emploi-temps', icon: '📅', label: 'Emploi du temps' },
  { id: 'profil', icon: '👤', label: 'Mon profil' },
];

export function EtudiantDashboard() {
  const [activeSection, setActiveSection] = useState('salles');
  const [salles, setSalles] = useState([]);
  const [mesSalles, setMesSalles] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [seances, setSeances] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSalle, setNewSalle] = useState({
    nom: '',
    description: '',
    matiere: '',
    type: 'PUBLIQUE',
    capacite_max: 30,
  });

  const { user } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    loadSalles();
  }, []);

  useEffect(() => {
    if (activeSection === 'mes-salles') loadMesSalles();
    if (activeSection === 'invitations') loadInvitations();
    if (activeSection === 'emploi-temps') loadSeances();
  }, [activeSection]);

  const loadSalles = async () => {
    try {
      const data = await salleAPI.getAll();
      setSalles(data);
    } catch (err) {
      console.error('Error loading salles:', err);
    }
  };

  const loadMesSalles = async () => {
    try {
      const data = await salleAPI.getMesSalles();
      setMesSalles(data);
    } catch (err) {
      console.error('Error loading mes salles:', err);
    }
  };

  const loadInvitations = async () => {
    try {
      const data = await invitationAPI.getRecues();
      setInvitations(data);
    } catch (err) {
      console.error('Error loading invitations:', err);
    }
  };

  const loadSeances = async () => {
    try {
      const data = await seanceAPI.getMesSeances();
      setSeances(data);
    } catch (err) {
      console.error('Error loading seances:', err);
    }
  };

  const handleCreateSalle = async () => {
    if (!newSalle.nom) {
      error('Le nom de la salle est obligatoire');
      return;
    }

    try {
      const result = await salleAPI.create(newSalle);
      success('Salle créée avec succès !');
      setShowCreateModal(false);
      setNewSalle({
        nom: '',
        description: '',
        matiere: '',
        type: 'PUBLIQUE',
        capacite_max: 30,
      });
      loadSalles();
      navigate(`/salle/${result.salle.id}`);
    } catch (err) {
      error(err.message || 'Erreur lors de la création');
    }
  };

  const handleRejoindre = async (salle) => {
    if (salle.type === 'PRIVEE') {
      try {
        await invitationAPI.demanderRejoindre(salle.id);
        success('Demande envoyée à l\'administrateur');
      } catch (err) {
        error(err.message);
      }
      return;
    }

    try {
      await salleAPI.rejoindre(salle.id);
      success('Vous avez rejoint la salle');
      navigate(`/salle/${salle.id}`);
    } catch (err) {
      if (!err.message?.toLowerCase().includes('déjà membre')) {
        error(err.message);
      } else {
        navigate(`/salle/${salle.id}`);
      }
    }
  };

  const handleRepondreInv = async (id, statut) => {
    try {
      if (statut === 'ACCEPTEE') {
        await invitationAPI.accepter(id);
        success('Invitation acceptée !');
      } else {
        await invitationAPI.refuser(id);
        success('Invitation refusée');
      }
      loadInvitations();
      loadSalles();
    } catch (err) {
      error(err.message);
    }
  };

  const filteredSalles = salles.filter(s =>
    s.nom.toLowerCase().includes(search.toLowerCase()) ||
    (s.matiere || '').toLowerCase().includes(search.toLowerCase())
  );

  const renderContent = () => {
    switch (activeSection) {
      case 'salles':
        return (
          <>
            <div className="dashboard-header">
              <h2>Salles disponibles</h2>
              <div className="header-actions">
                <input
                  type="text"
                  className="search-input"
                  placeholder="🔍 Rechercher..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button
                  className="btn-primary"
                  onClick={() => setShowCreateModal(true)}
                >
                  + Créer une salle
                </button>
              </div>
            </div>
            <div className="salles-grid">
              {filteredSalles.length === 0 ? (
                <div className="empty-state">
                  <p>Aucune salle disponible</p>
                </div>
              ) : (
                filteredSalles.map(salle => (
                  <SalleCard
                    key={salle.id}
                    salle={salle}
                    onJoin={() => handleRejoindre(salle)}
                    isMember={salle.est_membre}
                  />
                ))
              )}
            </div>
          </>
        );

      case 'mes-salles':
        return (
          <>
            <h2>Mes salles</h2>
            <div className="salles-grid">
              {mesSalles.length === 0 ? (
                <div className="empty-state">
                  <p>Vous n'avez pas encore créé de salle</p>
                </div>
              ) : (
                mesSalles.map(salle => (
                  <SalleCard
                    key={salle.id}
                    salle={salle}
                    isOwner={salle.role === 'ADMIN'}
                    onEnter={() => navigate(`/salle/${salle.id}`)}
                  />
                ))
              )}
            </div>
          </>
        );

      case 'invitations':
        return (
          <>
            <h2>Invitations</h2>
            <div className="invitations-list">
              {invitations.length === 0 ? (
                <div className="empty-state">
                  <p>Aucune invitation en attente</p>
                </div>
              ) : (
                invitations.map(inv => (
                  <div key={inv.id} className="invitation-card">
                    <div className="invitation-info">
                      <h4>📩 {inv.salle_nom}</h4>
                      <p>De: {inv.expediteur_prenom} {inv.expediteur_nom}</p>
                    </div>
                    <div className="invitation-actions">
                      <button
                        className="btn-success"
                        onClick={() => handleRepondreInv(inv.id, 'ACCEPTEE')}
                      >
                        ✅ Accepter
                      </button>
                      <button
                        className="btn-danger"
                        onClick={() => handleRepondreInv(inv.id, 'REFUSEE')}
                      >
                        ❌ Refuser
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        );

      case 'emploi-temps':
        return (
          <>
            <h2>Emploi du temps</h2>
            <div className="seances-list">
              {seances.length === 0 ? (
                <div className="empty-state">
                  <p>Aucune séance planifiée</p>
                </div>
              ) : (
                seances.map(seance => (
                  <div key={seance.id} className="seance-card">
                    <h4>{seance.titre}</h4>
                    <p>📅 {new Date(seance.date_debut).toLocaleString('fr-FR')}</p>
                    <p>⏱️ {seance.duree} minutes</p>
                    <p>🏠 {seance.salle_nom}</p>
                  </div>
                ))
              )}
            </div>
          </>
        );

      case 'profil':
        return (
          <>
            <h2>Mon profil</h2>
            <div className="profil-card">
              <div className="profil-header">
                <div className="profil-avatar">
                  {user?.prenom?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3>{user?.prenom} {user?.nom}</h3>
                  <p>{user?.email}</p>
                </div>
              </div>
              <div className="profil-details">
                <p><strong>Rôle:</strong> Étudiant</p>
                {user?.niveau_etude && <p><strong>Niveau:</strong> {user.niveau_etude}</p>}
                {user?.filiere && <p><strong>Filière:</strong> {user.filiere}</p>}
              </div>
            </div>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <div className="dashboard">
      <Sidebar
        items={SIDEBAR_ITEMS.map(item => ({
          ...item,
          badge: item.id === 'invitations' ? invitations.length : 0
        }))}
        activeItem={activeSection}
        onItemClick={setActiveSection}
      />
      <main className="dashboard-main">
        {renderContent()}
      </main>

      {/* Modal créer salle */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Créer une nouvelle salle</h3>
            <div className="form-group">
              <label>Nom *</label>
              <input
                value={newSalle.nom}
                onChange={e => setNewSalle(prev => ({ ...prev, nom: e.target.value }))}
                placeholder="Ex: Maths Bac+2"
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <input
                value={newSalle.description}
                onChange={e => setNewSalle(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Optionnel"
              />
            </div>
            <div className="form-group">
              <label>Matière</label>
              <input
                value={newSalle.matiere}
                onChange={e => setNewSalle(prev => ({ ...prev, matiere: e.target.value }))}
                placeholder="Ex: Algèbre, Python..."
              />
            </div>
            <div className="form-group">
              <label>Type</label>
              <select
                value={newSalle.type}
                onChange={e => setNewSalle(prev => ({ ...prev, type: e.target.value }))}
              >
                <option value="PUBLIQUE">Publique</option>
                <option value="PRIVEE">Privée</option>
              </select>
            </div>
            {newSalle.type === 'PRIVEE' && (
              <div className="form-group">
                <label>Capacité max</label>
                <input
                  type="number"
                  value={newSalle.capacite_max}
                  onChange={e => setNewSalle(prev => ({ ...prev, capacite_max: parseInt(e.target.value) || 15 }))}
                />
              </div>
            )}
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowCreateModal(false)}>
                Annuler
              </button>
              <button className="btn-primary" onClick={handleCreateSalle}>
                Créer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SalleCard({ salle, onJoin, isMember, isOwner, onEnter }) {
  const statutLabel = {
    'ACTIVE_AVEC_TUTEUR': { text: '● Avec tuteur', color: '#22c55e' },
    'ACTIVE_SANS_TUTEUR': { text: '● Sans tuteur', color: '#f59e0b' },
    'HORS_LIGNE': { text: '○ Hors ligne', color: '#6b7280' },
    'FERMEE': { text: '✕ Fermée', color: '#ef4444' },
  }[salle.statut] || { text: salle.statut, color: '#666' };

  return (
    <div className="salle-card">
      <div className="salle-header">
        <h4>{salle.nom}</h4>
        <span className={`type-badge ${salle.type.toLowerCase()}`}>
          {salle.type}
        </span>
      </div>
      <p className="salle-statut" style={{ color: statutLabel.color }}>
        {statutLabel.text}
      </p>
      <p className="salle-matiere">📚 {salle.matiere || 'Matière non précisée'}</p>
      {salle.description && <p className="salle-desc">{salle.description}</p>}
      <div className="salle-footer">
        <span>👥 {salle.nb_membres || 0} / {salle.capacite_max}</span>
        {isOwner && (
          <button className="btn-primary" onClick={onEnter}>
            ▶ Gérer
          </button>
        )}
        {isMember && !isOwner && (
          <button className="btn-primary" onClick={onEnter}>
            ▶ Entrer
          </button>
        )}
        {!isMember && !isOwner && (
          <button className="btn-primary" onClick={onJoin}>
            {salle.type === 'PUBLIQUE' ? '▶ Rejoindre' : '📩 Demander'}
          </button>
        )}
      </div>
    </div>
  );
}
