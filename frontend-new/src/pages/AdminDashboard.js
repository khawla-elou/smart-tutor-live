import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { adminAPI, salleAPI, seanceAPI } from '../services/api';
import './Dashboard.css';
import './AdminDashboard.css';

const TABS = [
  { id: 'users', label: 'Utilisateurs', icon: '👥' },
  { id: 'tuteurs', label: 'Tuteurs en attente', icon: '⏳' },
  { id: 'salles', label: 'Salles', icon: '🏠' },
  { id: 'stats', label: 'Statistiques', icon: '📊' },
];

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('stats');
  const [users, setUsers] = useState([]);
  const [pendingTuteurs, setPendingTuteurs] = useState([]);
  const [salles, setSalles] = useState([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalSalles: 0,
    totalSeances: 0,
    pendingTuteurs: 0
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const { user, logout } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    if (activeTab === 'users') loadUsers();
    if (activeTab === 'tuteurs') loadPendingTuteurs();
    if (activeTab === 'salles') loadSalles();
  }, [activeTab]);

  const loadStats = async () => {
    try {
      const data = await adminAPI.getStats();
      setStats(data);
    } catch (err) {
      console.error('Error loading stats:', err);
    }
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await adminAPI.getUsers();
      setUsers(data);
    } catch (err) {
      error('Erreur lors du chargement des utilisateurs');
    } finally {
      setLoading(false);
    }
  };

  const loadPendingTuteurs = async () => {
    setLoading(true);
    try {
      const data = await adminAPI.getPendingTuteurs();
      setPendingTuteurs(data);
    } catch (err) {
      error('Erreur lors du chargement des tuteurs');
    } finally {
      setLoading(false);
    }
  };

  const loadSalles = async () => {
    setLoading(true);
    try {
      const data = await salleAPI.getAll();
      setSalles(data);
    } catch (err) {
      error('Erreur lors du chargement des salles');
    } finally {
      setLoading(false);
    }
  };

  const handleValidateTuteur = async (id, statut) => {
    try {
      await adminAPI.validateTuteur(id, statut);
      success(statut === 'ACTIVE' ? 'Tuteur validé !' : 'Tuteur rejeté');
      loadPendingTuteurs();
      loadStats();
    } catch (err) {
      error(err.message);
    }
  };

  const handleToggleBlock = async (id) => {
    try {
      await adminAPI.toggleUserBlock(id);
      success('Statut mis à jour');
      loadUsers();
    } catch (err) {
      error(err.message);
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Voulez-vous vraiment supprimer cet utilisateur ?')) return;
    try {
      await adminAPI.deleteUser(id);
      success('Utilisateur supprimé');
      loadUsers();
      loadStats();
    } catch (err) {
      error(err.message);
    }
  };

  const handleFermerSalle = async (id) => {
    if (!window.confirm('Voulez-vous vraiment fermer cette salle ?')) return;
    try {
      await salleAPI.fermer(id);
      success('Salle fermée');
      loadSalles();
      loadStats();
    } catch (err) {
      error(err.message);
    }
  };

  const filteredUsers = users.filter(u =>
    u.prenom?.toLowerCase().includes(search.toLowerCase()) ||
    u.nom?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="admin-dashboard">
      {/* Header */}
      <header className="admin-header">
        <div className="admin-logo">
          <span>Smart Tutor Live</span>
          <span className="admin-badge">Administration</span>
        </div>
        <div className="admin-user">
          <span>Bienvenue {user?.prenom}</span>
          <button className="logout-btn" onClick={logout}>
            Déconnexion
          </button>
        </div>
      </header>

      {/* Stats Cards */}
      <div className="stats-cards">
        <div className="stat-card-large">
          <div className="stat-icon-large">👥</div>
          <div className="stat-content">
            <div className="stat-number">{stats.totalUsers}</div>
            <div className="stat-label">Utilisateurs</div>
          </div>
        </div>
        <div className="stat-card-large">
          <div className="stat-icon-large">🏠</div>
          <div className="stat-content">
            <div className="stat-number">{stats.totalSalles}</div>
            <div className="stat-label">Salles actives</div>
          </div>
        </div>
        <div className="stat-card-large">
          <div className="stat-icon-large">📅</div>
          <div className="stat-content">
            <div className="stat-number">{stats.totalSeances}</div>
            <div className="stat-label">Séances</div>
          </div>
        </div>
        <div className="stat-card-large alert">
          <div className="stat-icon-large">⏳</div>
          <div className="stat-content">
            <div className="stat-number">{stats.pendingTuteurs}</div>
            <div className="stat-label">Tuteurs en attente</div>
          </div>
        </div>
      </div>

      {/* Alert si tuteurs en attente */}
      {stats.pendingTuteurs > 0 && (
        <div className="admin-alert">
          <span>⚠️</span>
          <span>{stats.pendingTuteurs} tuteur{stats.pendingTuteurs > 1 ? 's' : ''} en attente de validation</span>
          <button onClick={() => setActiveTab('tuteurs')}>Voir</button>
        </div>
      )}

      {/* Tabs */}
      <div className="admin-tabs">
        {TABS.map(tab => (
          <button
            key={tab.id}
            className={activeTab === tab.id ? 'active' : ''}
            onClick={() => setActiveTab(tab.id)}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
            {tab.id === 'tuteurs' && stats.pendingTuteurs > 0 && (
              <span className="tab-badge">{stats.pendingTuteurs}</span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="admin-content">
        {loading && <div className="loading">Chargement...</div>}

        {!loading && activeTab === 'stats' && (
          <div className="stats-detail">
            <h3>Vue d'ensemble</h3>
            <p>Utilisez les onglets ci-dessus pour gérer les utilisateurs, tuteurs et salles.</p>
            <div className="quick-actions">
              <button onClick={() => setActiveTab('tuteurs')}>
                Valider les tuteurs ({stats.pendingTuteurs})
              </button>
              <button onClick={() => setActiveTab('users')}>
                Gérer les utilisateurs
              </button>
              <button onClick={() => setActiveTab('salles')}>
                Voir les salles
              </button>
            </div>
          </div>
        )}

        {!loading && activeTab === 'users' && (
          <div className="users-section">
            <div className="section-header">
              <input
                type="text"
                className="search-input"
                placeholder="Rechercher un utilisateur..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>Email</th>
                    <th>Rôle</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(u => (
                    <tr key={u.id}>
                      <td>{u.prenom} {u.nom}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`role-tag ${u.role}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        {u.est_bloque ? (
                          <span className="status-blocked">Bloqué</span>
                        ) : (
                          <span className="status-active">Actif</span>
                        )}
                      </td>
                      <td>
                        <button
                          className="btn-small"
                          onClick={() => handleToggleBlock(u.id)}
                        >
                          {u.est_bloque ? 'Débloquer' : 'Bloquer'}
                        </button>
                        <button
                          className="btn-small btn-danger"
                          onClick={() => handleDeleteUser(u.id)}
                          disabled={u.role === 'admin'}
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && activeTab === 'tuteurs' && (
          <div className="tuteurs-section">
            {pendingTuteurs.length === 0 ? (
              <div className="empty-state">
                <p>Aucun tuteur en attente de validation</p>
              </div>
            ) : (
              <div className="tuteurs-grid">
                {pendingTuteurs.map(t => (
                  <div key={t.id} className="tuteur-card">
                    <div className="tuteur-info">
                      <h4>{t.prenom} {t.nom}</h4>
                      <p>{t.email}</p>
                      <p className="specialites">
                        <strong>Spécialités:</strong> {t.specialites?.join(', ')}
                      </p>
                      <p className="biographie">{t.biographie}</p>
                      {t.cv_url && (
                        <a href={t.cv_url} target="_blank" rel="noopener noreferrer">
                          📄 Voir le CV
                        </a>
                      )}
                    </div>
                    <div className="tuteur-actions">
                      <button
                        className="btn-success"
                        onClick={() => handleValidateTuteur(t.id, 'ACTIVE')}
                      >
                        ✅ Valider
                      </button>
                      <button
                        className="btn-danger"
                        onClick={() => handleValidateTuteur(t.id, 'REJECTED')}
                      >
                        ❌ Rejeter
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!loading && activeTab === 'salles' && (
          <div className="salles-section">
            <div className="salles-grid-admin">
              {salles.map(s => (
                <div key={s.id} className="salle-card-admin">
                  <h4>{s.nom}</h4>
                  <p>Type: {s.type}</p>
                  <p>Créateur: {s.createur_prenom} {s.createur_nom}</p>
                  <p>Membres: {s.nb_membres || 0}</p>
                  <span className={`status-badge ${s.statut.toLowerCase()}`}>
                    {s.statut}
                  </span>
                  <button
                    className="btn-danger"
                    onClick={() => handleFermerSalle(s.id)}
                    disabled={s.statut === 'FERMEE'}
                  >
                    Fermer
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
