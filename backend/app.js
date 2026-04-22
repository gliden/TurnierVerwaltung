// ===================== STATE =====================
let state = {
  turniere: [],
  currentTurnier: null,
  editTurnierId: null,
  user: null,
  isAdmin: false,
};

// ===================== INIT =====================
async function init() {
  console.log('Initializing app...');
  // Zeige Login während wir prüfen
  showLogin();
  
  try {
    await checkLogin();
  } catch (e) {
    console.error('Init error:', e);
    showLogin();
  }
}

// ===================== AUTH =====================
async function checkLogin() {
  try {
    const res = await api('GET', 'backend/api_benutzer.php?action=me');
    console.log('Login check response:', res);
    // Wenn kein Benutzer eingeloggt ist, zeige Login
    if (!res || !res.logged_in) {
      showLogin();
      return;
    }
    state.user = res.user;
    state.isAdmin = res.user.is_admin == 1;
    showApp();
  } catch (e) {
    console.error('Login check failed:', e);
    showLogin();
  }
}

function showLogin() {
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('app').style.display = 'none';
  // Sidebar auch ausblenden
  document.querySelector('.sidebar').style.display = 'none';
}

function showApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  // Sidebar wieder einblenden
  document.querySelector('.sidebar').style.display = 'flex';
  updateUserUI();
  
  // Zeige Benutzer-Navigation nur für Admins
  if (state.isAdmin) {
    document.getElementById('nav-benutzer').style.display = 'flex';
  }
  
  showSection('turniere');
}

function updateUserUI() {
  const userInfo = document.getElementById('user-info');
  if (state.user) {
    userInfo.innerHTML = `
      <span style="margin-right:12px;font-size:0.85rem">${esc(state.user.name)}</span>
      <button class="btn btn-sm btn-secondary" onclick="openPasswordModal()">🔒 Passwort</button>
      <button class="btn btn-sm btn-secondary" onclick="logout()">Abmelden</button>
    `;
  }
}

async function login(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    email: form.email.value,
    passwort: form.passwort.value
  };
  const res = await api('POST', 'backend/api_benutzer.php?action=login', data);
  if (res.error) {
    notify(res.error, 'error');
  } else {
    state.user = res.user;
    state.isAdmin = res.user.is_admin == 1;
    showApp();
    notify('Willkommen, ' + res.user.name + '!', 'success');
  }
}

async function logout() {
  await api('GET', 'backend/api_benutzer.php?action=logout');
  state.user = null;
  state.isAdmin = false;
  showLogin();
}

async function changePassword(e) {
  e.preventDefault();
  const form = e.target;
  const userId = form.dataset.userId;
  const data = {
    passwort: form.passwort.value
  };
  if (userId) {
    data.user_id = userId;
  }
  const res = await api('PUT', 'backend/api_benutzer.php?action=password', data);
  if (res.error) {
    notify(res.error, 'error');
  } else {
    notify('Passwort geändert', 'success');
    closeModal('modal-password');
  }
}

// ===================== NAVIGATION =====================
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.style.display = 'none');
  document.querySelectorAll('nav a').forEach(a => a.classList.remove('active'));

  const titles = {
    'turniere': 'Turniere',
    'turnier-detail': state.currentTurnier?.name || 'Turnier-Detail',
    'anmeldungen': 'Anmeldungen',
    'anmeldung-detail': 'Anmeldung Details',
    'benutzer': 'Benutzer'
  };

  document.getElementById('section-' + name).style.display = 'block';
  document.getElementById('page-title').textContent = titles[name] || name;

  if (name === 'turniere') {
    document.getElementById('nav-turniere').classList.add('active');
    loadTurniere();
  } else if (name === 'anmeldungen') {
    document.getElementById('nav-anmeldungen').classList.add('active');
    loadAnmeldungen();
    loadTurniereForFilter();
  } else if (name === 'benutzer') {
    document.getElementById('nav-benutzer').classList.add('active');
    loadBenutzer();
  }
}

// ===================== TURNIERE =====================
async function loadTurniere() {
  const res = await api('GET', 'backend/api_turniere.php?action=list');
  state.turniere = res;
  renderTurniere(res);
}

function renderTurniere(turniere) {
  const el = document.getElementById('turniere-list');
  if (!turniere.length) {
    el.innerHTML = `<div class="empty-state"><div class="icon">🏆</div><p>Noch keine Turniere angelegt</p></div>`;
    return;
  }
  el.innerHTML = `
    <table>
      <thead><tr>
        <th>Turnier</th><th>Datum</th><th>Ort</th><th>Anmeldeschluss</th>
        <th>Pools</th><th>Anmeldungen</th><th>Status</th><th>Aktionen</th>
      </tr></thead>
      <tbody>
      ${turniere.map(t => `
        <tr>
          <td><strong>${esc(t.name)}</strong></td>
          <td>${formatDate(t.datum)}</td>
          <td>${esc(t.ort)}</td>
          <td>${t.anmeldeschluss ? formatDate(t.anmeldeschluss) : '–'}</td>
          <td><span class="badge badge-info">${t.pools_count}</span></td>
          <td><span class="badge badge-info">${t.anmeldungen_count}</span></td>
          <td>${t.aktiv == 1 ? '<span class="badge badge-success">Aktiv</span>' : '<span class="badge badge-warning">Inaktiv</span>'}</td>
          <td>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn btn-sm btn-secondary" onclick="openTurnierDetail(${t.id})">⚙ Verwalten</button>
              <button class="btn btn-sm btn-secondary" onclick="openTurnierModal(${t.id})">✏</button>
              <button class="btn btn-sm btn-secondary" onclick="copyTurnier(${t.id})" title="Kopieren">⧉</button>
              <button class="btn btn-sm btn-danger" onclick="deleteTurnier(${t.id})">✕</button>
            </div>
          </td>
        </tr>
      `).join('')}
      </tbody>
    </table>`;
}

async function openTurnierDetail(id) {
  const turnier = await api('GET', `backend/api_turniere.php?action=get&id=${id}`);
  state.currentTurnier = turnier;

  document.getElementById('section-turniere').style.display = 'none';
  document.getElementById('section-turnier-detail').style.display = 'block';
  document.getElementById('page-title').textContent = turnier.name;

  renderTurnierDetail(turnier);
}

function renderTurnierDetail(t) {
  document.getElementById('turnier-detail-content').innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>🏆 ${esc(t.name)}</h3>
        <div style="display:flex;gap:8px">
          <button class="btn btn-sm btn-secondary" onclick="exportCSV(${t.id})" title="CSV exportieren">📥 Export</button>
          <span class="badge ${t.aktiv ? 'badge-success' : 'badge-warning'}">${t.aktiv ? 'Aktiv' : 'Inaktiv'}</span>
        </div>
      </div>
      <div class="detail-grid" style="margin-bottom:20px">
        <div class="detail-item"><div class="label">Datum</div><div class="value">${formatDate(t.datum)}</div></div>
        <div class="detail-item"><div class="label">Ort</div><div class="value">${esc(t.ort)}</div></div>
        <div class="detail-item"><div class="label">Anmeldeschluss</div><div class="value">${t.anmeldeschluss ? formatDate(t.anmeldeschluss) : '–'}</div></div>
        ${t.beschreibung ? `<div class="detail-item full"><div class="label">Beschreibung</div><div class="value">${esc(t.beschreibung)}</div></div>` : ''}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>Pools</h3>
        <button class="btn btn-primary" onclick="openPoolModal(${t.id})">+ Pool hinzufügen</button>
      </div>
      <div id="pools-list">
        ${t.pools.length === 0 ? `<div class="empty-state"><div class="icon">📂</div><p>Noch keine Pools</p></div>` :
          t.pools.map(p => `
          <div class="pool-row">
            <div class="pool-name">${esc(p.name)}</div>
            <div class="pool-badges">
              ${p.ist_synchron == 1 ? '<span class="badge badge-sync">🔄 Synchron</span>' : ''}
              <span class="badge badge-info">Reihenfolge: ${p.reihenfolge}</span>
            </div>
            <div style="display:flex;gap:6px">
              <button class="btn btn-sm btn-secondary" onclick="openPoolModal(${t.id}, ${JSON.stringify(p).replace(/"/g, '&quot;')})">✏</button>
              <button class="btn btn-sm btn-danger" onclick="deletePool(${p.id})">✕</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>`;
}

function openTurnierModal(id = null) {
  state.editTurnierId = id;
  const form = document.getElementById('form-turnier');
  form.reset();
  if (id) {
    const t = state.turniere.find(x => x.id == id);
    if (t) {
      form.name.value = t.name;
      form.datum.value = t.datum;
      form.ort.value = t.ort;
      form.beschreibung.value = t.beschreibung || '';
      form.anmeldeschluss.value = t.anmeldeschluss || '';
      form.aktiv.value = t.aktiv;
    }
    document.getElementById('modal-turnier-title').textContent = 'Turnier bearbeiten';
  } else {
    document.getElementById('modal-turnier-title').textContent = 'Neues Turnier';
  }
  openModal('modal-turnier');
}

async function saveTurnier(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    name: form.name.value,
    datum: form.datum.value,
    ort: form.ort.value,
    beschreibung: form.beschreibung.value,
    anmeldeschluss: form.anmeldeschluss.value,
    aktiv: form.aktiv.value,
  };
  if (state.editTurnierId) {
    await api('PUT', `backend/api_turniere.php?id=${state.editTurnierId}`, data);
    notify('Turnier aktualisiert', 'success');
  } else {
    await api('POST', 'backend/api_turniere.php?action=create', data);
    notify('Turnier erstellt', 'success');
  }
  closeModal('modal-turnier');
  loadTurniere();
}

async function deleteTurnier(id) {
  if (!confirm('Turnier wirklich löschen? (Nur möglich wenn keine Anmeldungen vorhanden)')) return;
  const res = await api('DELETE', `backend/api_turniere.php?id=${id}`);
  if (res.error) { notify(res.error, 'error'); return; }
  notify('Turnier gelöscht', 'success');
  loadTurniere();
}

async function copyTurnier(id) {
  if (!confirm('Turnier mit allen Pools kopieren? (Anmeldungen werden NICHT übernommen)')) return;
  const res = await api('POST', `backend/api_turniere.php?action=copy&id=${id}`);
  if (res.error) { notify(res.error, 'error'); return; }
  notify('Turnier kopiert', 'success');
  loadTurniere();
}

// ===================== POOLS =====================
function openPoolModal(turnierId, pool = null) {
  const form = document.getElementById('form-pool');
  form.reset();
  form.turnier_id.value = turnierId;
  form.querySelector('[name="ist_synchron"]').checked = false;
  if (pool) {
    form.pool_id.value = pool.id;
    form.name.value = pool.name;
    form.beschreibung.value = pool.beschreibung || '';
    form.reihenfolge.value = pool.reihenfolge;
    form.querySelector('[name="ist_synchron"]').checked = pool.ist_synchron == 1;
    document.getElementById('modal-pool-title').textContent = 'Pool bearbeiten';
  } else {
    form.pool_id.value = '';
    document.getElementById('modal-pool-title').textContent = 'Neuer Pool';
  }
  openModal('modal-pool');
}

async function savePool(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    turnier_id: form.turnier_id.value,
    name: form.name.value,
    beschreibung: form.beschreibung.value,
    ist_synchron: form.querySelector('[name="ist_synchron"]').checked ? 1 : 0,
    reihenfolge: form.reihenfolge.value,
  };
  const poolId = form.pool_id.value;
  if (poolId) {
    await api('PUT', `backend/api_pools.php?id=${poolId}`, data);
    notify('Pool aktualisiert', 'success');
  } else {
    await api('POST', 'backend/api_pools.php', data);
    notify('Pool erstellt', 'success');
  }
  closeModal('modal-pool');
  openTurnierDetail(form.turnier_id.value);
}

async function deletePool(id) {
  if (!confirm('Pool wirklich löschen?')) return;
  const res = await api('DELETE', `backend/api_pools.php?id=${id}`);
  if (res.error) { notify(res.error, 'error'); return; }
  notify('Pool gelöscht', 'success');
  openTurnierDetail(state.currentTurnier.id);
}

// ===================== ANMELDUNGEN =====================
async function loadTurniereForFilter() {
  const select = document.getElementById('filter-turnier');
  const res = await api('GET', 'backend/api_turniere.php?action=list');
  select.innerHTML = '<option value="">Alle Turniere</option>' +
    res.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
}

async function loadAnmeldungen() {
  const turnierId = document.getElementById('filter-turnier')?.value || '';
  const url = turnierId ? `backend/api_anmeldungen.php?turnier_id=${turnierId}` : 'backend/api_anmeldungen.php';
  const res = await api('GET', url);
  renderAnmeldungen(res);
}

function renderAnmeldungen(list) {
  const el = document.getElementById('anmeldungen-list');
  if (!list.length) {
    el.innerHTML = `<div class="empty-state"><div class="icon">📋</div><p>Keine Anmeldungen vorhanden</p></div>`;
    return;
  }
  const statusBadge = s => ({
    neu: '<span class="badge badge-info">Neu</span>',
    bestaetigt: '<span class="badge badge-success">Bestätigt</span>',
    storniert: '<span class="badge badge-danger">Storniert</span>',
  })[s] || s;

  el.innerHTML = `
    <table>
      <thead><tr>
        <th>Verein</th><th>Turnier</th><th>Ansprechpartner</th>
        <th>Starter</th><th>Datum</th><th>Status</th><th>Aktionen</th>
      </tr></thead>
      <tbody>
      ${list.map(a => `
        <tr>
          <td><strong>${esc(a.vereinsname)}</strong></td>
          <td>${esc(a.turnier_name)}</td>
          <td>${esc(a.ansprechpartner)}<br><small style="color:var(--text-muted)">${esc(a.email)}</small></td>
          <td><span class="badge badge-info">${a.starter_count}</span></td>
          <td>${formatDateTime(a.anmeldedatum)}</td>
          <td>${statusBadge(a.status)}</td>
          <td>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn btn-sm btn-secondary" onclick="viewAnmeldung(${a.id})">👁 Details</button>
              <select class="btn btn-sm btn-secondary" onchange="updateStatus(${a.id}, this.value)" style="padding:4px 8px">
                <option value="">Status...</option>
                <option value="neu" ${a.status==='neu'?'selected':''}>Neu</option>
                <option value="bestaetigt" ${a.status==='bestaetigt'?'selected':''}>Bestätigen</option>
                <option value="storniert" ${a.status==='storniert'?'selected':''}>Stornieren</option>
              </select>
              <button class="btn btn-sm btn-danger" onclick="deleteAnmeldung(${a.id})">✕</button>
            </div>
          </td>
        </tr>
      `).join('')}
      </tbody>
    </table>`;
}

async function viewAnmeldung(id) {
  const a = await api('GET', `backend/api_anmeldungen.php?action=detail&id=${id}`);
  document.getElementById('section-anmeldungen').style.display = 'none';
  document.getElementById('section-anmeldung-detail').style.display = 'block';
  document.getElementById('page-title').textContent = 'Anmeldung: ' + a.vereinsname;

  const statusBadge = s => ({
    neu: '<span class="badge badge-info">Neu</span>',
    bestaetigt: '<span class="badge badge-success">Bestätigt</span>',
    storniert: '<span class="badge badge-danger">Storniert</span>',
  })[s] || s;

  document.getElementById('anmeldung-detail-content').innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>📋 ${esc(a.vereinsname)}</h3>
        ${statusBadge(a.status)}
      </div>
      <div class="detail-grid" style="margin-bottom:0">
        <div class="detail-item"><div class="label">Turnier</div><div class="value">${esc(a.turnier_name)}</div></div>
        <div class="detail-item"><div class="label">Ansprechpartner</div><div class="value">${esc(a.ansprechpartner)}</div></div>
        <div class="detail-item"><div class="label">Telefon</div><div class="value">${esc(a.telefon)}</div></div>
        <div class="detail-item"><div class="label">E-Mail</div><div class="value">${esc(a.email)}</div></div>
        <div class="detail-item"><div class="label">Anmeldedatum</div><div class="value">${formatDateTime(a.anmeldedatum)}</div></div>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><h3>Starter (${a.starter.length})</h3></div>
      ${a.starter.map(s => `
        <div class="starter-card">
          <h5>${esc(s.nachname)}, ${esc(s.vorname)} <small style="color:var(--text-muted);font-weight:400">(*${formatDate(s.geburtsdatum)})</small></h5>
          <div class="starter-pools-list">
            ${s.pools.map(p => `
              <span class="badge ${p.ist_synchron == 1 ? 'badge-sync' : 'badge-info'}">
                ${p.ist_synchron == 1 ? '🔄 ' : ''}${esc(p.pool_name)} – ${esc(p.graduierung)}
                ${p.teamname ? ' | Team: ' + esc(p.teamname) : ''}
              </span>
            `).join('') || '<span style="color:var(--text-muted);font-size:0.85rem">Keine Pools</span>'}
          </div>
        </div>
      `).join('')}
    </div>`;
}

async function updateStatus(id, status) {
  if (!status) return;
  await api('PUT', `backend/api_anmeldungen.php?id=${id}`, { status });
  notify('Status aktualisiert', 'success');
  loadAnmeldungen();
}

async function deleteAnmeldung(id) {
  if (!confirm('Anmeldung wirklich löschen?')) return;
  await api('DELETE', `backend/api_anmeldungen.php?id=${id}`);
  notify('Anmeldung gelöscht', 'success');
  loadAnmeldungen();
}

// ===================== UTILITIES =====================
function getBasePath() {
  // Hole den Basis-Pfad aus dem <base> Tag oder aus window.location
  const baseElement = document.querySelector('base');
  if (baseElement) {
    return baseElement.getAttribute('href') || '/';
  }
  // Fallback: aus window.location.pathname ableiten
  const path = window.location.pathname;
  const segments = path.split('/').filter(s => s.length > 0);
  segments.pop(); // entferne letztes Segment (index.html oder backend)
  return '/' + segments.join('/') + '/';
}

async function api(method, url, body = null) {
  try {
    const baseHref = getBasePath();
    console.log('Base href:', baseHref);
    
    let fullUrl;
    if (url.startsWith('http') || url.startsWith('/')) {
      fullUrl = url;
    } else if (url.startsWith('backend/')) {
      fullUrl = baseHref + url;
    } else {
      fullUrl = baseHref + 'backend/' + url;
    }
    
    console.log('API Request:', method, fullUrl);
    
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(fullUrl, opts);
    const data = await res.json();
    console.log('API Response:', data);
    return data;
  } catch (e) {
    console.error('API Error:', e);
    notify('Fehler: ' + e.message, 'error');
    return {};
  }
}

function exportCSV(turnierId) {
  const baseHref = getBasePath();
  const url = baseHref + 'backend/api_anmeldungen.php?action=export&turnier_id=' + turnierId;
  window.location.href = url;
}

// ===================== BENUTZER =====================
async function loadBenutzer() {
  const res = await api('GET', 'backend/api_benutzer.php?action=list');
  renderBenutzer(res);
}

function renderBenutzer(list) {
  const el = document.getElementById('benutzer-list');
  if (!list.length) {
    el.innerHTML = `<div class="empty-state"><div class="icon">👥</div><p>Noch keine Benutzer</p></div>`;
    return;
  }
  el.innerHTML = `
    <table>
      <thead><tr>
        <th>Name</th><th>E-Mail</th><th>Rolle</th><th>Erstellt</th><th>Aktionen</th>
      </tr></thead>
      <tbody>
      ${list.map(b => `
        <tr>
          <td><strong>${esc(b.name)}</strong></td>
          <td>${esc(b.email)}</td>
          <td>${b.is_admin == 1 ? '<span class="badge badge-warning">Admin</span>' : '<span class="badge badge-info">Benutzer</span>'}</td>
          <td>${formatDate(b.created_at)}</td>
          <td>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn btn-sm btn-secondary" onclick="openPasswordModal(${b.id})">🔒 Passwort</button>
              <button class="btn btn-sm btn-danger" onclick="deleteBenutzer(${b.id})">✕</button>
            </div>
          </td>
        </tr>
      `).join('')}
      </tbody>
    </table>`;
}

function openBenutzerModal(id = null) {
  const form = document.getElementById('form-benutzer');
  form.reset();
  if (id) {
    // Bearbeiten - müsste noch Daten laden
    document.getElementById('modal-benutzer-title').textContent = 'Benutzer bearbeiten';
  } else {
    document.getElementById('modal-benutzer-title').textContent = 'Neuer Benutzer';
  }
  openModal('modal-benutzer');
}

async function saveBenutzer(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    name: form.name.value,
    email: form.email.value,
    passwort: form.passwort.value,
    is_admin: form.querySelector('[name="is_admin"]').checked ? 1 : 0
  };
  await api('POST', 'backend/api_benutzer.php?action=register', data);
  notify('Benutzer erstellt', 'success');
  closeModal('modal-benutzer');
  loadBenutzer();
}

async function deleteBenutzer(id) {
  if (!confirm('Benutzer wirklich löschen?')) return;
  const res = await api('DELETE', `backend/api_benutzer.php?id=${id}`);
  if (res.error) { notify(res.error, 'error'); return; }
  notify('Benutzer gelöscht', 'success');
  loadBenutzer();
}

function openPasswordModal(userId = null) {
  const form = document.getElementById('form-password');
  form.reset();
  form.dataset.userId = userId || '';
  openModal('modal-password');
}

function openModal(id) { document.getElementById(id).classList.add('show'); }
function closeModal(id) { document.getElementById(id).classList.remove('show'); }

function notify(msg, type = 'success') {
  const el = document.getElementById('notification');
  el.textContent = msg;
  el.style.cssText = type === 'success'
    ? 'background:rgba(39,174,96,0.9);color:#fff;'
    : 'background:rgba(192,57,43,0.9);color:#fff;';
  el.className = 'show';
  setTimeout(() => el.className = '', 3000);
}

function esc(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function formatDate(d) {
  if (!d) return '–';
  const [y, m, day] = d.split('-');
  return `${day}.${m}.${y}`;
}

function formatDateTime(d) {
  if (!d) return '–';
  const dt = new Date(d);
  return dt.toLocaleDateString('de-DE') + ' ' + dt.toLocaleTimeString('de-DE', {hour:'2-digit', minute:'2-digit'});
}

// Close modal on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.classList.remove('show'); });
});

// Init
console.log('Calling init()...');
init().then(() => {
  console.log('init() completed');
}).catch(err => {
  console.error('init() error:', err);
});