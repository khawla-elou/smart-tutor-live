// ============================================
// INIT — vérification token
// ============================================
const token = localStorage.getItem('token');
const prenom = localStorage.getItem('prenom');
const role   = localStorage.getItem('role');

// Si pas de token ou mauvais rôle → retour login
if (!token || role !== 'tuteur') {
  window.location.href = 'index.html';
}

// Afficher le prénom dans la sidebar
document.getElementById('user-prenom').textContent = prenom || 'Tuteur';
document.getElementById('avatar-initiale').textContent = (prenom || 'T')[0].toUpperCase();

// Charger les salles au démarrage
chargerSalles();

// ============================================
// NAVIGATION
// ============================================
const sections = ['explorer', 'mes-salles', 'demandes', 'emploi-temps', 'profil'];
const titres = {
  'explorer'    : 'Explorer les salles',
  'mes-salles'  : 'Mes salles',
  'demandes'    : 'Mes demandes',
  'emploi-temps': 'Emploi du temps',
  'profil'      : 'Mon profil'
};

function showSection(nom, el) {
  sections.forEach(s => {
    document.getElementById('section-' + s).style.display = s === nom ? 'block' : 'none';
  });
  document.getElementById('section-title').textContent = titres[nom] || nom;
  document.querySelectorAll('.sidebar-menu a').forEach(a => a.classList.remove('active'));
  if (el) el.classList.add('active');

  if (nom === 'mes-salles')  chargerMesSalles();
  if (nom === 'demandes')    chargerDemandes();
  if (nom === 'profil')      chargerProfil();
}

// ============================================
// EXPLORER — Toutes les salles
// ============================================
let toutesLesSalles = [];
let salleSelectionneeId = null;

async function chargerSalles() {
  try {
    const salles = await apiCall('/salles');
    toutesLesSalles = salles;
    afficherSalles(salles);
  } catch (err) {
    document.getElementById('salles-grid').innerHTML =
      `<div style="color:var(--accent2);grid-column:1/-1;text-align:center;padding:40px">${err.message}</div>`;
  }
}

function afficherSalles(salles) {
  const grid = document.getElementById('salles-grid');
  if (!salles.length) {
    grid.innerHTML = `<div style="color:var(--text3);grid-column:1/-1;text-align:center;padding:60px">Aucune salle disponible.</div>`;
    return;
  }

  grid.innerHTML = salles.map(s => {
    const aUnTuteur = s.statut === 'ACTIVE_AVEC_TUTEUR';
    const statutBadge = aUnTuteur
      ? `<span class="badge" style="background:#22c55e20;color:#22c55e;font-size:10px">● Avec tuteur</span>`
      : `<span class="badge" style="background:#f59e0b20;color:#f59e0b;font-size:10px">● Sans tuteur</span>`;

    return `
      <div class="salle-card">
        <div class="salle-card-header">
          <div class="salle-card-title">${s.nom}</div>
          <span class="badge badge-${s.type === 'PUBLIQUE' ? 'public' : 'prive'}">${s.type}</span>
        </div>
        <div style="margin:4px 0">${statutBadge}</div>
        <div class="salle-card-meta">📚 ${s.matiere || 'Matière non précisée'}</div>
        <div class="salle-card-meta" style="color:var(--text3);font-size:0.78rem">${s.description || ''}</div>
        <div class="salle-card-footer">
          <div class="capacite">👥 ${s.capacite_max} max</div>
          <button class="btn-sm ${aUnTuteur ? 'btn-secondary' : 'btn-success'}"
            onclick="ouvrirModalDemande(${s.id}, '${s.nom.replace(/'/g, "\\'")}')">
            ${aUnTuteur ? '🔄 Remplacer' : '+ Rejoindre'}
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function rechercherSalles() {
  const q = document.getElementById('search-input').value.toLowerCase();
  const filtrees = toutesLesSalles.filter(s =>
    s.nom.toLowerCase().includes(q) || (s.matiere || '').toLowerCase().includes(q)
  );
  afficherSalles(filtrees);
}

// ============================================
// MES SALLES (où le tuteur est co-admin)
// ============================================
function parseJwt(t) { try { return JSON.parse(atob(t.split('.')[1])); } catch { return {}; } }
const moi = parseJwt(token);

async function chargerMesSalles() {
  try {
    const salles = await apiCall('/salles');
    // Filtrer les salles où ce tuteur est membre
    // On récupère les participations pour chaque salle — simplifié :
    // afficher toutes les salles où le tuteur apparaît comme CO_ADMIN
    const mesSalles = [];
    for (const s of salles) {
      try {
        const membres = await apiCall('/participations/' + s.id + '/membres');
        const meMembre = membres.find(m => m.id === moi.id && m.role === 'CO_ADMIN');
        if (meMembre) mesSalles.push(s);
      } catch {}
    }

    const grid = document.getElementById('mes-salles-grid');
    if (!mesSalles.length) {
      grid.innerHTML = `<div style="color:var(--text3);grid-column:1/-1;text-align:center;padding:60px">Tu n'es co-admin d'aucune salle pour l'instant.</div>`;
      return;
    }

    grid.innerHTML = mesSalles.map(s => `
      <div class="salle-card">
        <div class="salle-card-header">
          <div class="salle-card-title">${s.nom}</div>
          <span class="badge" style="background:#6c63ff20;color:#6c63ff;font-size:10px">CO-ADMIN</span>
        </div>
        <div class="salle-card-meta">📚 ${s.matiere || 'Matière non précisée'}</div>
        <div class="salle-card-footer">
          <div class="capacite">👥 ${s.capacite_max} max</div>
          <button class="btn-sm btn-success" onclick="window.location.href='salle.html?id=${s.id}'">▶ Entrer</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    document.getElementById('mes-salles-grid').innerHTML =
      `<div style="color:var(--accent2);grid-column:1/-1;text-align:center;padding:40px">${err.message}</div>`;
  }
}

// ============================================
// DEMANDES
// ============================================
async function chargerDemandes() {
  // Demandes reçues
  try {
    const recues = await apiCall('/invitations/recues');
    const el = document.getElementById('demandes-recues');
    if (!recues.length) {
      el.innerHTML = `<div style="color:var(--text3);font-size:0.88rem">Aucune demande reçue.</div>`;
    } else {
      el.innerHTML = recues.map(inv => `
        <div class="salle-card" style="margin-bottom:12px">
          <div class="salle-card-header">
            <div class="salle-card-title">📩 ${inv.salle_nom}</div>
          </div>
          <div class="salle-card-meta">De : ${inv.expediteur_prenom} ${inv.expediteur_nom}</div>
          <div class="salle-card-footer" style="gap:8px;margin-top:12px">
            <button class="btn-sm btn-success" onclick="repondreInvitation(${inv.id},'ACCEPTEE')">✅ Accepter</button>
            <button class="btn-sm btn-danger"  onclick="repondreInvitation(${inv.id},'REFUSEE')">❌ Refuser</button>
          </div>
        </div>
      `).join('');
    }
  } catch (err) {
    document.getElementById('demandes-recues').innerHTML =
      `<div style="color:var(--accent2);font-size:0.88rem">${err.message}</div>`;
  }

  // Demandes envoyées
  try {
    const envoyees = await apiCall('/invitations/envoyees');
    const el = document.getElementById('demandes-envoyees');
    if (!envoyees.length) {
      el.innerHTML = `<div style="color:var(--text3);font-size:0.88rem">Aucune demande envoyée.</div>`;
    } else {
      const statutLabel = { EN_ATTENTE: '⏳ En attente', ACCEPTEE: '✅ Acceptée', REFUSEE: '❌ Refusée' };
      const statutColor = { EN_ATTENTE: '#f59e0b', ACCEPTEE: '#22c55e', REFUSEE: '#ef4444' };
      el.innerHTML = envoyees.map(inv => `
        <div class="salle-card" style="margin-bottom:12px">
          <div class="salle-card-header">
            <div class="salle-card-title">${inv.salle_nom || 'Salle #' + inv.salle_id}</div>
            <span style="font-size:0.78rem;color:${statutColor[inv.statut] || '#9999cc'}">${statutLabel[inv.statut] || inv.statut}</span>
          </div>
          <div class="salle-card-meta" style="font-size:0.78rem">
            Envoyée le ${new Date(inv.date_envoi).toLocaleDateString('fr-FR')}
          </div>
        </div>
      `).join('');
    }
  } catch (err) {
    document.getElementById('demandes-envoyees').innerHTML =
      `<div style="color:var(--accent2);font-size:0.88rem">${err.message}</div>`;
  }
}

async function repondreInvitation(id, statut) {
  try {
    await apiCall('/invitations/' + id + '/repondre', 'PUT', { statut });
    afficherNotif(statut === 'ACCEPTEE' ? '✅ Invitation acceptée !' : 'Invitation refusée', statut === 'ACCEPTEE' ? 'succes' : 'erreur');
    chargerDemandes();
    if (statut === 'ACCEPTEE') chargerSalles();
  } catch (err) { afficherNotif('❌ ' + err.message, 'erreur'); }
}

// ============================================
// MODAL DEMANDE REJOINDRE
// ============================================
function ouvrirModalDemande(salleId, salleNom) {
  salleSelectionneeId = salleId;
  document.getElementById('modal-salle-nom').textContent = '📚 ' + salleNom;
  document.getElementById('msg-demande').textContent = '';
  document.getElementById('modal-demande').style.display = 'flex';
}
function fermerModalDemande() {
  document.getElementById('modal-demande').style.display = 'none';
  salleSelectionneeId = null;
}

async function confirmerDemande() {
  if (!salleSelectionneeId) return;
  const msg = document.getElementById('msg-demande');
  try {
    msg.style.color = 'var(--text2)';
    msg.textContent = 'Envoi en cours...';
    // Trouver l'admin de la salle
    const membres = await apiCall('/participations/' + salleSelectionneeId + '/membres');
    const admin = membres.find(m => m.role === 'ADMIN');
    if (!admin) { msg.style.color = 'var(--accent2)'; msg.textContent = 'Admin introuvable.'; return; }

    await apiCall('/invitations', 'POST', {
      destinataire_id: admin.id,
      salle_id: salleSelectionneeId,
      type_invitation: 'VERS_TUTEUR'
    });
    msg.style.color = 'var(--accent3)';
    msg.textContent = '✅ Demande envoyée !';
    setTimeout(fermerModalDemande, 1500);
  } catch (err) {
    msg.style.color = 'var(--accent2)';
    msg.textContent = '❌ ' + err.message;
  }
}

// ============================================
// PROFIL
// ============================================
async function chargerProfil() {
  const el = document.getElementById('profil-info');
  try {
    const profil = await apiCall('/utilisateurs/profil');
    el.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <div><strong>Prénom :</strong> ${profil.prenom}</div>
        <div><strong>Nom :</strong> ${profil.nom}</div>
        <div><strong>Email :</strong> ${profil.email}</div>
        <div><strong>Spécialités :</strong> ${Array.isArray(profil.specialites) ? profil.specialites.join(', ') : (profil.specialites || '–')}</div>
        <div><strong>Biographie :</strong> ${profil.biographie || '–'}</div>
        <div><strong>Note :</strong> ⭐ ${profil.note_moyenne || '–'}</div>
      </div>
    `;
  } catch {
    el.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <div><strong>Prénom :</strong> ${prenom || '–'}</div>
        <div><strong>Rôle :</strong> Tuteur</div>
      </div>
    `;
  }
}

// ============================================
// DÉCONNEXION
// ============================================
function seDeconnecter() {
  localStorage.clear();
  window.location.href = 'index.html';
}

// ============================================
// TOAST NOTIFICATION
// ============================================
function afficherNotif(texte, type) {
  let notif = document.getElementById('notif-toast');
  if (!notif) {
    notif = document.createElement('div');
    notif.id = 'notif-toast';
    notif.style.cssText = `
      position:fixed;bottom:24px;left:50%;transform:translateX(-50%);
      padding:12px 24px;border-radius:12px;font-size:0.88rem;font-weight:600;
      z-index:9999;transition:opacity 0.4s;white-space:nowrap;
      box-shadow:0 4px 20px rgba(0,0,0,0.4);
    `;
    document.body.appendChild(notif);
  }
  notif.style.background = type === 'succes' ? '#22c55e' : '#ef4444';
  notif.style.color = '#fff';
  notif.textContent = texte;
  notif.style.opacity = '1';
  setTimeout(() => { notif.style.opacity = '0'; }, 3500);
}