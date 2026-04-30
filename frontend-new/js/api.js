const API_URL = 'http://localhost:3001/api';

async function apiCall(endpoint, method = 'GET', body = null) {
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  let response;
  try {
    response = await fetch(API_URL + endpoint, options);
  } catch (networkErr) {
    throw new Error('Impossible de contacter le serveur. Vérifiez votre connexion.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Réponse invalide du serveur.');
  }

  if (!response.ok) {
    if (response.status === 401 && !endpoint.startsWith('/auth/')) {
      localStorage.clear();
      window.location.replace('index.html');
      return;
    }
    throw new Error(data.message || 'Erreur ' + response.status);
  }

  return data;
}

async function inscription(formData) {
  return await apiCall('/auth/inscription', 'POST', formData);
}

async function connexion(email, motDePasse) {
  const response = await fetch(API_URL + '/auth/connexion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, mot_de_passe: motDePasse })
  });
  
  const data = await response.json();
  
  if (!response.ok) {
    if (response.status === 403 && data.message.includes('validation')) {
      throw new Error('Votre compte est en attente de validation par l\'administrateur.');
    }
    if (response.status === 401) {
      throw new Error('Email ou mot de passe incorrect');
    }
    throw new Error(data.message || 'Erreur de connexion');
  }
  
  return data;
}

// Obtenir tous les tuteurs actifs
async function getTuteurs() {
  return await apiCall('/auth/tuteurs', 'GET');
}

// Obtenir les participations de l'utilisateur (ses salles)
async function getMesParticipations() {
  return await apiCall('/participations/mes-salles', 'GET');
}