// Ce fichier n'est plus utilisé par index.html (qui a son propre script inline)
// Gardé pour compatibilité potentielle avec d'autres pages

// ============================================
// FONCTIONS DE CONNEXION (pour les pages qui utilisent ce fichier)
// Ces fonctions ne sont plus utilisées par index.html
// ============================================
function afficherConnexion() {
  const app = document.getElementById('app');
  if (!app) return;
  
  app.innerHTML = `
    <div class="card">
      <h1>Smart Tutor Live</h1>
      <h2>Bon retour 👋</h2>
      <label>Email</label>
      <input type="email" id="email" placeholder="votre@email.com" />
      <label>Mot de passe</label>
      <input type="password" id="mdp" placeholder="••••••••" />
      <button onclick="connexionLegacy()">Se connecter</button>
      <div id="msg-erreur" class="erreur"></div>
      <p>Pas encore de compte ? <a href="#" onclick="afficherInscription()">Créer un compte</a></p>
    </div>
  `;
}

async function connexionLegacy() {
  const email = document.getElementById('email').value;
  const mdp = document.getElementById('mdp').value;
  const erreur = document.getElementById('msg-erreur');

  if (!email || !mdp) {
    erreur.textContent = 'Veuillez remplir tous les champs.';
    return;
  }

  try {
    erreur.textContent = 'Connexion en cours...';
    const data = await connexion(email, mdp);
    localStorage.setItem('token', data.token);
    localStorage.setItem('role', data.role);
    localStorage.setItem('prenom', data.prenom);
    window.location.href = data.role + '-dashboard.html';
  } catch (err) {
    erreur.textContent = err.message;
  }
}

async function seConnecter() {
  const email = document.getElementById('email').value;
  const mdp = document.getElementById('mdp').value;
  const erreur = document.getElementById('msg-erreur');

  if (!email || !mdp) {
    erreur.textContent = 'Veuillez remplir tous les champs.';
    return;
  }

  try {
    erreur.textContent = 'Connexion en cours...';
    const data = await connexion(email, mdp);
    localStorage.setItem('token', data.token);
    localStorage.setItem('role', data.role);
    localStorage.setItem('prenom', data.prenom);
    window.location.href = data.role + '-dashboard.html';
  } catch (err) {
    erreur.textContent = err.message;
  }
}

// ============================================
// INSCRIPTION
// ============================================
function afficherInscription() {
  app.innerHTML = `
    <div class="card" style="max-width:500px">
      <h1>Smart Tutor Live</h1>
      <h2>Créer un compte</h2>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div>
          <label>Prénom</label>
          <input type="text" id="prenom" placeholder="Jean" />
        </div>
        <div>
          <label>Nom</label>
          <input type="text" id="nom" placeholder="Dupont" />
        </div>
      </div>

      <label>Email</label>
      <input type="email" id="email" placeholder="votre@email.com" />

      <label>Mot de passe</label>
      <input type="password" id="mdp" placeholder="••••••••" />

      <label>Rôle</label>
      <select id="role" onchange="toggleChamps()">
        <option value="etudiant">Étudiant</option>
        <option value="tuteur">Tuteur</option>
      </select>

      <!-- Champs étudiant -->
      <div id="champs-etudiant">
        <label>Niveau d'étude</label>
        <select id="niveau_etude">
          <option>Bac+1</option>
          <option>Bac+2</option>
          <option>Bac+3</option>
          <option>Bac+4</option>
          <option>Bac+5</option>
        </select>

        <label>Filière</label>
        <input type="text" id="filiere" placeholder="Informatique, Médecine..." />
      </div>

      <!-- Champs tuteur -->
      <div id="champs-tuteur" style="display:none">
        <label>Spécialité(s)</label>
        <input type="text" id="specialites" placeholder="Maths, Physique, Java..." />

        <label>Biographie</label>
        <textarea id="biographie" placeholder="Parlez de votre expérience..." rows="3" style="resize:vertical"></textarea>
      </div>

      <button onclick="sInscrire()">Créer mon compte</button>
      <div id="msg-erreur" class="erreur"></div>

      <p>Déjà un compte ? <a href="#" onclick="afficherConnexion()">Se connecter</a></p>
    </div>
  `;
}

function toggleChamps() {
  const role = document.getElementById('role').value;
  document.getElementById('champs-etudiant').style.display = role === 'etudiant' ? 'block' : 'none';
  document.getElementById('champs-tuteur').style.display = role === 'tuteur' ? 'block' : 'none';
}

async function sInscrire() {
  const erreur = document.getElementById('msg-erreur');
  const role = document.getElementById('role').value;

  const formData = {
    prenom: document.getElementById('prenom').value,
    nom: document.getElementById('nom').value,
    email: document.getElementById('email').value,
    mot_de_passe: document.getElementById('mdp').value,
    role,
  };

  if (role === 'etudiant') {
    formData.niveau_etude = document.getElementById('niveau_etude').value;
    formData.filiere = document.getElementById('filiere').value;
  } else {
    formData.specialites = document.getElementById('specialites').value;
    formData.biographie = document.getElementById('biographie').value;
  }

  if (!formData.prenom || !formData.nom || !formData.email || !formData.mot_de_passe) {
    erreur.textContent = 'Veuillez remplir tous les champs obligatoires.';
    return;
  }

  try {
    erreur.textContent = 'Création en cours...';
    await inscription(formData);
    erreur.style.color = 'var(--accent3)';
    erreur.textContent = '✅ Compte créé ! Vous pouvez vous connecter.';
    setTimeout(() => afficherConnexion(), 2000);
  } catch (err) {
    erreur.style.color = 'var(--accent2)';
    erreur.textContent = err.message;
  }
}

// ============================================
// INIT
// ============================================
if (localStorage.getItem('token')) {
  const role = localStorage.getItem('role');
  window.location.href = role + '-dashboard.html';
} else {
  afficherConnexion();
}
