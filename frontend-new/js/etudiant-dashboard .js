// ============================================
// INIT
// ============================================
const token = localStorage.getItem('token');
const prenom = localStorage.getItem('prenom');
const role = localStorage.getItem('role');

if (!token || role !== 'etudiant') window.location.href = 'index.html';

document.getElementById('user-prenom').textContent = prenom || 'Étudiant';
document.getElementById('avatar-initiale').textContent = (prenom || 'E')[0].toUpperCase();

chargerSalles();

// ============================================
// NAVIGATION
// ============================================
const sections = ['salles', 'mes-salles', 'tuteurs', 'invitations', 'emploi-temps', 'profil'];
const titres = {
  'salles': 'Salles disponibles', 'mes-salles': 'Mes salles',
  'tuteurs': 'Tuteurs', 'invitations': 'Invitations',
  'emploi-temps': 'Emploi du temps', 'profil': 'Mon profil'
};

function showSection(nom, el) {
  sections.forEach(s => {
    document.getElementById('section-' + s).style.display = s === nom ? 'block' : 'none';
  });
  document.getElementById('section-title').textContent = titres[nom];
  document.querySelectorAll('.sidebar-menu a').forEach(a => a.classList.remove('active'));
  if (el) el.classList.add('active');
  if (nom === 'mes-salles') chargerMesSalles();
  if (nom === 'invitations') chargerInvitations();
}

// ============================================
// CHARGER SALLES DISPONIBLES
// ============================================
let toutesLesSalles = [];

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
  if (salles.length === 0) {
    grid.innerHTML = `<div style="color:var(--text3);grid-column:1/-1;text-align:center;padding:40px">Aucune salle disponible.</div>`;
    return;
  }

  grid.innerHTML = salles.map(s => {
    const estPublique = s.type === 'PUBLIQUE';
    const btnLabel = estPublique ? '▶ Rejoindre' : '📩 Demander';
    const btnClass = estPublique ? 'btn-success' : 'btn-secondary';
    const statutBadge =
      s.statut === 'ACTIVE_AVEC_TUTEUR' ? `<span class="badge" style="background:#22c55e20;color:#22c55e;font-size:10px">● Avec tuteur</span>` :
      s.statut === 'ACTIVE_SANS_TUTEUR' ? `<span class="badge" style="background:#f59e0b20;color:#f59e0b;font-size:10px">● Sans tuteur</span>` :
      `<span class="badge" style="background:#6b728020;color:#6b7280;font-size:10px">○ Hors ligne</span>`;

    return `
      <div class="salle-card">
        <div class="salle-card-header">
          <div class="salle-card-title">${s.nom}</div>
          <span class="badge badge-${estPublique ? 'public' : 'prive'}">${s.type}</span>
        </div>
        <div style="margin:4px 0">${statutBadge}</div>
        <div class="salle-card-meta">📚 ${s.matiere || 'Matière non précisée'}</div>
        <div class="salle-card-meta" style="color:var(--text3)">${s.description || ''}</div>
        <div class="salle-card-footer">
          <div class="capacite">👥 <span>${s.capacite_max}</span> max</div>
          <button class="${btnClass} btn-sm" onclick="rejoindreSalle(${s.id}, '${s.type}', ${s.createur_id})">${btnLabel}</button>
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
// ✅ REJOINDRE UNE SALLE — CORRIGÉ
// ============================================
async function rejoindreSalle(salleId, type, createurId) {
  // Salle PRIVÉE → demande
  if (type === 'PRIVEE') {
    if (!confirm('Salle privée — envoyer une demande à l\'admin pour rejoindre ?')) return;
    try {
      await apiCall('/invitations', 'POST', {
        destinataire_id: createurId,
        salle_id: salleId,
        type_invitation: 'VERS_ETUDIANT'
      });
      afficherNotif('✅ Demande envoyée ! L\'admin doit l\'accepter.', 'succes');
    } catch (err) { afficherNotif('❌ ' + err.message, 'erreur'); }
    return;
  }

  // Salle PUBLIQUE → enregistrer la participation puis entrer
  try {
    await apiCall('/participations', 'POST', { salle_id: salleId });
    // Succès → rediriger vers la salle
    window.location.href = 'salle.html?id=' + salleId;
  } catch (err) {
    // Déjà membre → entrer quand même
    if (err.message && err.message.toLowerCase().includes('déjà membre')) {
      window.location.href = 'salle.html?id=' + salleId;
    } else {
      afficherNotif('❌ ' + err.message, 'erreur');
    }
  }
}

// Toast notification
function afficherNotif(texte, type) {
  let notif = document.getElementById('notif-toast');
  if (!notif) {
    notif = document.createElement('div');
    notif.id = 'notif-toast';
    notif.style.cssText = `
      position:fixed;bottom:24px;left:50%;transform:translateX(-50%);
      padding:12px 24px;border-radius:12px;font-size:0.9rem;font-weight:500;
      z-index:9999;transition:opacity 0.3s;white-space:nowrap;
      box-shadow:0 4px 20px rgba(0,0,0,0.3);
    `;
    document.body.appendChild(notif);
  }
  notif.style.background = type === 'succes' ? '#22c55e' : '#ef4444';
  notif.style.color = '#fff';
  notif.textContent = texte;
  notif.style.opacity = '1';
  setTimeout(() => { notif.style.opacity = '0'; }, 3500);
}

// ============================================
// MES SALLES
// ============================================
async function chargerMesSalles() {
  try {
    const toutes = await apiCall('/salles');
    const userId = parseJwt(token).id;
    const mesSalles = toutes.filter(s => s.createur_id === userId);
    const grid = document.getElementById('mes-salles-grid');
    if (mesSalles.length === 0) {
      grid.innerHTML = `<div style="color:var(--text3);grid-column:1/-1;text-align:center;padding:40px">Tu n'as pas encore créé de salle.</div>`;
      return;
    }
    grid.innerHTML = mesSalles.map(s => `
      <div class="salle-card">
        <div class="salle-card-header">
          <div class="salle-card-title">${s.nom}</div>
          <span class="badge badge-${s.type === 'PUBLIQUE' ? 'public' : 'prive'}">${s.type}</span>
        </div>
        <div class="salle-card-meta">📚 ${s.matiere || 'Matière non précisée'}</div>
        <div class="salle-card-footer">
          <div class="capacite">👥 <span>${s.capacite_max}</span> max</div>
          <button class="btn-success btn-sm" onclick="window.location.href='salle.html?id=${s.id}'">▶ Entrer</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    document.getElementById('mes-salles-grid').innerHTML =
      `<div style="color:var(--accent2);grid-column:1/-1;text-align:center;padding:40px">${err.message}</div>`;
  }
}

// ============================================
// INVITATIONS
// ============================================
async function chargerInvitations() {
  const section = document.getElementById('section-invitations');
  try {
    const invitations = await apiCall('/invitations/recues');
    if (invitations.length === 0) {
      section.innerHTML = `<div style="color:var(--text3);text-align:center;padding:60px">Aucune invitation en attente.</div>`;
      return;
    }
    section.innerHTML = `<div style="display:flex;flex-direction:column;gap:12px;max-width:600px">` +
      invitations.map(inv => `
        <div class="salle-card">
          <div class="salle-card-header">
            <div class="salle-card-title">📩 ${inv.salle_nom}</div>
          </div>
          <div class="salle-card-meta">De : ${inv.expediteur_prenom} ${inv.expediteur_nom}</div>
          <div class="salle-card-footer" style="gap:8px">
            <button class="btn-success btn-sm" onclick="repondreInvitation(${inv.id},'ACCEPTEE')">✅ Accepter</button>
            <button class="btn-danger btn-sm" onclick="repondreInvitation(${inv.id},'REFUSEE')">❌ Refuser</button>
          </div>
        </div>
      `).join('') + `</div>`;
  } catch (err) {
    section.innerHTML = `<div style="color:var(--accent2);text-align:center;padding:60px">${err.message}</div>`;
  }
}

async function repondreInvitation(id, statut) {
  try {
    const res = await apiCall('/invitations/' + id + '/repondre', 'PUT', { statut });
    afficherNotif(statut === 'ACCEPTEE' ? '✅ Invitation acceptée !' : 'Invitation refusée', statut === 'ACCEPTEE' ? 'succes' : 'erreur');
    chargerInvitations();
    if (statut === 'ACCEPTEE') chargerSalles();
  } catch (err) { afficherNotif('❌ ' + err.message, 'erreur'); }
}

// ============================================
// CRÉER UNE SALLE
// ============================================
function afficherModalCreerSalle() { document.getElementById('modal-creer').style.display = 'flex'; }
function fermerModal() { document.getElementById('modal-creer').style.display = 'none'; document.getElementById('msg-salle').textContent = ''; }
function toggleCapacite() {
  const type = document.getElementById('salle-type').value;
  document.getElementById('capacite-zone').style.display = type === 'PRIVEE' ? 'block' : 'none';
}

async function creerSalle() {
  const nom = document.getElementById('salle-nom').value.trim();
  const msg = document.getElementById('msg-salle');
  if (!nom) { msg.textContent = 'Le nom est obligatoire.'; return; }
  const data = {
    nom,
    description: document.getElementById('salle-desc').value,
    matiere: document.getElementById('salle-matiere').value,
    type: document.getElementById('salle-type').value,
    capacite_max: parseInt(document.getElementById('salle-capacite')?.value) || 30,
  };
  try {
    msg.textContent = 'Création en cours...';
    const res = await apiCall('/salles', 'POST', data);
    fermerModal();
    window.location.href = 'salle.html?id=' + res.salle.id;
  } catch (err) {
    msg.style.color = 'var(--accent2)';
    msg.textContent = err.message;
  }
}

// ============================================
// DÉCONNEXION
// ============================================
function seDeconnecter() { localStorage.clear(); window.location.href = 'index.html'; }

// ============================================
// UTILITAIRE JWT
// ============================================
function parseJwt(token) {
  try { return JSON.parse(atob(token.split('.')[1])); } catch { return {}; }
}
