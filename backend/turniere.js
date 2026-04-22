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