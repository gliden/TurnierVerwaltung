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
  document.querySelector('.sidebar').style.display = 'none';
}

function showApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  document.querySelector('.sidebar').style.display = 'flex';
  updateUserUI();
  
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

// ===================== UTILITIES =====================
function getBasePath() {
  const baseElement = document.querySelector('base');
  if (baseElement) {
    return baseElement.getAttribute('href') || '/';
  }
  const path = window.location.pathname;
  const segments = path.split('/').filter(s => s.length > 0);
  segments.pop();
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