// =====================================================
// Service API - Gestion des requêtes HTTP
// =====================================================

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/**
 * Effectuer une requête API
 */
async function apiCall(endpoint, method = 'GET', body = null, token = null) {
  const authToken = token || localStorage.getItem('token');
  
  const headers = {
    'Content-Type': 'application/json',
  };
  
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const options = {
    method,
    headers,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${API_URL}${endpoint}`, options);

    // Gérer les erreurs d'authentification
    if (response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      throw new ApiError('Session expirée', 401);
    }

    if (response.status === 403) {
      const data = await response.json().catch(() => ({}));
      throw new ApiError(data.message || 'Accès refusé', 403, data);
    }

    // Pour les réponses sans contenu
    if (response.status === 204) {
      return null;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new ApiError(
        data.message || `Erreur ${response.status}`,
        response.status,
        data
      );
    }

    return data;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    
    // Erreur réseau
    if (err.name === 'TypeError' && err.message.includes('fetch')) {
      throw new ApiError('Impossible de contacter le serveur. Vérifiez votre connexion.', 0);
    }
    
    throw new ApiError(err.message || 'Erreur inconnue', 500);
  }
}

// =====================================================
// Services API par domaine
// =====================================================

export const authAPI = {
  login: (email, password) => apiCall('/auth/connexion', 'POST', { email, mot_de_passe: password }),
  register: (userData) => apiCall('/auth/inscription', 'POST', userData),
  getMe: () => apiCall('/auth/me'),
  getTuteurs: () => apiCall('/auth/tuteurs'),
};

export const adminAPI = {
  getUsers: () => apiCall('/auth/users'),
  getPendingTuteurs: () => apiCall('/auth/tuteurs/pending'),
  validateTuteur: (id, statut, motif) => apiCall(`/auth/tuteurs/${id}/validate`, 'PUT', { statut, motif }),
  toggleUserBlock: (id) => apiCall(`/auth/users/${id}/toggle`, 'PUT'),
  deleteUser: (id) => apiCall(`/auth/users/${id}`, 'DELETE'),
  getStats: () => apiCall('/auth/stats'),
};

export const salleAPI = {
  getAll: () => apiCall('/salles'),
  getMesSalles: () => apiCall('/salles/mes-salles'),
  getById: (id) => apiCall(`/salles/${id}`),
  create: (data) => apiCall('/salles', 'POST', data),
  rejoindre: (id) => apiCall(`/salles/${id}/rejoindre`, 'POST'),
  quitter: (id) => apiCall(`/salles/${id}/quitter`, 'DELETE'),
  fermer: (id) => apiCall(`/salles/${id}/fermer`, 'PUT'),
};

export const seanceAPI = {
  getMesSeances: (params) => {
    const query = params ? `?${new URLSearchParams(params)}` : '';
    return apiCall(`/seances/mes-seances${query}`);
  },
  getBySalle: (salleId) => apiCall(`/seances/salle/${salleId}`),
  create: (data) => apiCall('/seances', 'POST', data),
  reporter: (id, data) => apiCall(`/seances/${id}/reporter`, 'PUT', data),
  annuler: (id) => apiCall(`/seances/${id}/annuler`, 'PUT'),
  demarrer: (id) => apiCall(`/seances/${id}/demarrer`, 'PUT'),
  terminer: (id) => apiCall(`/seances/${id}/terminer`, 'PUT'),
  getCreneaux: (tuteurId, date) => apiCall(`/seances/creneaux-disponibles?tuteurId=${tuteurId}&date=${date}`),
};

export const invitationAPI = {
  getRecues: () => apiCall('/invitations/recues'),
  getEnvoyees: () => apiCall('/invitations/envoyees'),
  getDemandes: () => apiCall('/invitations/demandes'),
  inviterTuteur: (salleId, tuteurId) => apiCall('/invitations/tuteur', 'POST', { salle_id: salleId, tuteur_id: tuteurId }),
  inviterEtudiant: (salleId, etudiantId) => apiCall('/invitations/etudiant', 'POST', { salle_id: salleId, etudiant_id: etudiantId }),
  demanderRejoindre: (salleId) => apiCall('/invitations/demander', 'POST', { salle_id: salleId }),
  accepter: (id, confirmReplacement) => apiCall(`/invitations/${id}/accepter`, 'PUT', { confirm_replacement: confirmReplacement }),
  refuser: (id) => apiCall(`/invitations/${id}/refuser`, 'PUT'),
  traiterDemande: (id, action) => apiCall(`/invitations/${id}/traiter`, 'PUT', { action }),
};

export { apiCall, ApiError };
export default apiCall;
