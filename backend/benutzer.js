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