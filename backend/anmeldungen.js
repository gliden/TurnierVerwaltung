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