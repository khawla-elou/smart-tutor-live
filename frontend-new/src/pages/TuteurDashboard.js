import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { salleAPI, invitationAPI, seanceAPI } from '../services/api';
import './Dashboard.css';

const SIDEBAR_ITEMS = [
  { id: 'accueil', icon: '🏠', label: 'Accueil' },
  { id: 'salles', icon: '📚', label: 'Salles' },
  { id: 'mes-salles', icon: '🎯', label: 'Mes salles' },
  { id: 'seances', icon: '📅', label: 'Séances' },
  { id: 'invitations', icon: '✉️', label: 'Demandes' },
  { id: 'profil', icon: '👤', label: 'Mon profil' },
];

export function TuteurDashboard() {
  const [activeSection, setActiveSection] = useState('accueil');
  const [salles, setSalles] = useState([]);
  const [mesSalles, setMesSalles] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [seances, setSeances] = useState([]);
  const [stats, setStats] = useState({ eleves: 0, seances: 0, notes: 0 });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPlanifierModal, setShowPlanifierModal] = useState(false);
  const [newSalle, setNewSalle] = useState({
    nom: '',
    description: '',
    matiere: '',
  });
  const [newSeance, setNewSeance] = useState({
    titre: '',
    description: '',
    matiere: '',
    date_debut: '',
    duree: 60,
    salle_id: '',
  });

  const { user } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (activeSection === 'mes-salles') loadMesSalles();
    if (activeSection === 'invitations') loadInvitations();
    if (activeSection === 'seances') loadSeances();
  }, [activeSection]);

  const loadData = async () => {
    try {
      const [sallesData, statsData] = await Promise.all([
        salleAPI.getAll(),
        fetchStats()
      ]);
      setSalles(sallesData);
    } catch (err) {
      console.error('Error loading data:', err);
    }
  };

  const fetchStats = async () => {
    // Stats simplifiées pour le tuteur
    return { eleves: 0, seances: 0, notes: user?.note_moyenne || 0 };
  };

  const loadMesSalles = async () => {
    try {
      const data = await salleAPI.getMesSalles();
      // Filtrer les salles où il est co-admin
      const coAdminSalles = data.filter(s => s.role === 'CO_ADMIN');
      setMesSalles(coAdminSalles);
    } catch (err) {
      console.error('Error loading mes salles:', err);
    }
  };

  const loadInvitations = async () => {
    try {
      const [recues, envoyees] = await Promise.all([
        invitationAPI.getRecues(),
        invitationAPI.getEnvoyees()
      ]);
      setInvitations([...recues, ...envoyees]);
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
      const result = await salleAPI.create({
        ...newSalle,
        type: 'PUBLIQUE',
        capacite_max: 30
      });
      success('Salle créée avec succès !');
      setShowCreateModal(false);
      navigate(`/salle/${result.salle.id}`);
    } catch (err) {
      error(err.message || 'Erreur lors de la création');
    }
  };

  const handlePlanifierSeance = async () => {
    if (!newSeance.titre || !newSeance.date_debut || !newSeance.salle_id) {
      error('Tous les champs obligatoires doivent être remplis');
      return;
    }

    try {
      await seanceAPI.create(newSeance);
      success('Séance planifiée avec succès !');
      setShowPlanifierModal(false);
      loadSeances();
    } catch (err) {
      error(err.message || 'Erreur lors de la planification');
    }
  };

  const handleAccepterInvitation = async (id) => {
    try {
      await invitationAPI.accepter(id);
      success('Invitation acceptée ! Vous êtes maintenant co-admin de la salle.');
      loadInvitations();
      loadMesSalles();
    } catch (err) {
      error(err.message);
    }
  };

  const handleRefuserInvitation = async (id) => {
    try {
      await invitationAPI.refuser(id);
      success('Invitation refusée');
      loadInvitations();
    } catch (err) {
      error(err.message);
    }
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'accueil':
        return (
          <>
            <h2>Tableau de bord</h2>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon">👥</div>
                <div className="stat-value">{stats.eleves}</div>
                <div className="stat-label">Élèves</div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">📅</div>
                <div className="stat-value">{stats.seances}</div>
                <div className="stat-label">Séances</div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">⭐</div>
                <div className="stat-value">{stats.notes || '-'}</div>
                <div className="stat-label">Note moyenne</div>
              </div>
            </div>
            <div className="section-block">
              <h3>Prochaines séances</h3>
              {seances.length === 0 ? (
                <p className="empty-text">Aucune séance planifiée</p>
              ) : (
                <div className="mini-list">
                  {seances.slice(0, 3).map(seance => (
                    <div key={seance.id} className="mini-item">
                      <span>{seance.titre}</span>
                      <span>{new Date(seance.date_debut).toLocaleDateString('fr-FR')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        );

      case 'salles':
        return (
          <>
            <div className="dashboard-header">
              <h2>Explorer les salles</h2>
              <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
                + Créer une salle
              </button>
            </div>
            <div className="salles-grid">
              {salles.length === 0 ? (
                <div className="empty-state">Aucune salle disponible</div>
              ) : (
                salles.map(salle => (
                  <SalleCard
                    key={salle.id}
                    salle={salle}
                    onEnter={() => navigate(`/salle/${salle.id}`)}
                  />
                ))
              )}
            </div>
          </>
        );

      case 'mes-salles':
        return (
          <>
            <h2>Mes salles (Co-admin)</h2>
            <div className="salles-grid">
              {mesSalles.length === 0 ? (
                <div className="empty-state">
                  <p>Vous n'êtes co-admin d'aucune salle</p>
                  <p>Acceptez des invitations pour devenir co-admin</p>
                </div>
              ) : (
                mesSalles.map(salle => (
                  <SalleCard
                    key={salle.id}
                    salle={salle}
                    isCoAdmin
                    onEnter={() => navigate(`/salle/${salle.id}`)}
                  />
                ))
              )}
            </div>
          </>
        );

      case 'seances':
        return (
          <>
            <div className="dashboard-header">
              <h2>Mes séances</h2>
              <button className="btn-primary" onClick={() => setShowPlanifierModal(true)}>
                + Planifier une séance
              </button>
            </div>
            <div className="seances-list">
              {seances.length === 0 ? (
                <div className="empty-state">Aucune séance planifiée</div>
              ) : (
                seances.map(seance => (
                  <div key={seance.id} className="seance-card detailed">
                    <div className="seance-main">
                      <h4>{seance.titre}</h4>
                      <p>{seance.description}</p>
                    </div>
                    <div className="seance-meta">
                      <p>📅 {new Date(seance.date_debut).toLocaleString('fr-FR')}</p>
                      <p>⏱️ {seance.duree} min</p>
                      <p>🏠 {seance.salle_nom}</p>
                      <span className={`status-badge ${seance.statut.toLowerCase()}`}>
                        {seance.statut}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        );

      case 'invitations':
        return (
          <>
            <h2>Invitations et demandes</h2>
            <div className="invitations-list">
              {invitations.length === 0 ? (
                <div className="empty-state">Aucune invitation en attente</div>
              ) : (
                invitations.map(inv => (
                  <div key={inv.id} className="invitation-card">
                    <div className="invitation-info">
                      <h4>
                        {inv.type_invitation === 'VERS_TUTEUR' 
                          ? '📩 Invitation comme tuteur' 
                          : '📨 Demande envoyée'}
                      </h4>
                      <p>Salle: {inv.salle_nom}</p>
                      <p>De: {inv.expediteur_prenom} {inv.expediteur_nom}</p>
                      <span className={`status-badge ${inv.statut.toLowerCase()}`}>
                        {inv.statut}
                      </span>
                    </div>
                    {inv.statut === 'EN_ATTENTE' && inv.destinataire_id === user?.id && (
                      <div className="invitation-actions">
                        <button 
                          className="btn-success"
                          onClick={() => handleAccepterInvitation(inv.id)}
                        >
                          Accepter
                        </button>
                        <button 
                          className="btn-danger"
                          onClick={() => handleRefuserInvitation(inv.id)}
                        >
                          Refuser
                        </button>
                      </div>
                    )}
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
                <p><strong>Rôle:</strong> Tuteur</p>
                {user?.specialites && (
                  <p><strong>Spécialités:</strong> {user.specialites.join(', ')}</p>
                )}
                {user?.biographie && (
                  <p><strong>Biographie:</strong> {user.biographie}</p>
                )}
                {user?.note_moyenne > 0 && (
                  <p><strong>Note moyenne:</strong> ⭐ {user.note_moyenne}/5</p>
                )}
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
        items={SIDEBAR_ITEMS}
        activeItem={activeSection}
        onItemClick={setActiveSection}
      />
      <main className="dashboard-main tuteur">
        {renderContent()}
      </main>

      {/* Modal créer salle */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Créer une salle</h3>
            <div className="form-group">
              <label>Nom</label>
              <input
                value={newSalle.nom}
                onChange={e => setNewSalle(prev => ({ ...prev, nom: e.target.value }))}
                placeholder="Nom de la salle"
              />
            </div>
            <div className="form-group">
              <label>Matière</label>
              <input
                value={newSalle.matiere}
                onChange={e => setNewSalle(prev => ({ ...prev, matiere: e.target.value }))}
                placeholder="Ex: Mathématiques"
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea
                value={newSalle.description}
                onChange={e => setNewSalle(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
              />
            </div>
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

      {/* Modal planifier séance */}
      {showPlanifierModal && (
        <div className="modal-overlay" onClick={() => setShowPlanifierModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Planifier une séance</h3>
            <div className="form-group">
              <label>Titre *</label>
              <input
                value={newSeance.titre}
                onChange={e => setNewSeance(prev => ({ ...prev, titre: e.target.value }))}
                placeholder="Titre de la séance"
              />
            </div>
            <div className="form-group">
              <label>Salle *</label>
              <select
                value={newSeance.salle_id}
                onChange={e => setNewSeance(prev => ({ ...prev, salle_id: e.target.value }))}
              >
                <option value="">Choisir une salle</option>
                {mesSalles.map(s => (
                  <option key={s.id} value={s.id}>{s.nom}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Date et heure *</label>
              <input
                type="datetime-local"
                value={newSeance.date_debut}
                onChange={e => setNewSeance(prev => ({ ...prev, date_debut: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label>Durée (minutes)</label>
              <select
                value={newSeance.duree}
                onChange={e => setNewSeance(prev => ({ ...prev, duree: parseInt(e.target.value) }))}
              >
                <option value={30}>30 min</option>
                <option value={60}>1 heure</option>
                <option value={90}>1h 30min</option>
                <option value={120}>2 heures</option>
              </select>
            </div>
            <div className="form-group">
              <label>Matière</label>
              <input
                value={newSeance.matiere}
                onChange={e => setNewSeance(prev => ({ ...prev, matiere: e.target.value }))}
                placeholder="Ex: Algèbre linéaire"
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea
                value={newSeance.description}
                onChange={e => setNewSeance(prev => ({ ...prev, description: e.target.value }))}
                rows={2}
              />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowPlanifierModal(false)}>
                Annuler
              </button>
              <button className="btn-primary" onClick={handlePlanifierSeance}>
                Planifier
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SalleCard({ salle, isCoAdmin, onEnter }) {
  return (
    <div className="salle-card">
      <div className="salle-header">
        <h4>{salle.nom}</h4>
        <span className="type-badge">{salle.type}</span>
      </div>
      <p className="salle-matiere">📚 {salle.matiere || 'Non précisé'}</p>
      {isCoAdmin && (
        <span className="role-badge co-admin">Co-Admin</span>
      )}
      <div className="salle-footer">
        <span>👥 {salle.nb_membres || 0} membres</span>
        <button className="btn-primary" onClick={onEnter}>
          Entrer
        </button>
      </div>
    </div>
  );
}
