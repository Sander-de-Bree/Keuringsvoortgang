/* Adds the execution communication statuses without changing existing check records. */
(() => {
  const extraStatuses = [
    'Gereed voor keuring',
    'Restpunten open',
    'Goedgekeurd met restpunten'
  ];
  const allStatuses = statuses;
  const approvedStatuses = new Set(['Goedgekeurd', 'Goedgekeurd met restpunten']);
  const attentionStatuses = new Set(['Restpunten open', 'Afgekeurd']);

  const previousNormalize = normalizeInspections;
  normalizeInspections = raw => previousNormalize(raw).map(item => ({
    ...item,
    status: allStatuses.includes(item.status) ? item.status : 'Niet gestart'
  }));

  const previousMatchesInspection = matchesInspection;
  matchesInspection = item => {
    if (activeFilter === 'Alles') return previousMatchesInspection(item);
    if (allStatuses.includes(activeFilter)) {
      const matchesStatus = item.status === activeFilter;
      if (!matchesStatus) return false;
      const query = searchTerm.trim().toLocaleLowerCase('nl');
      if (!query) return true;
      return [item.title, item.section, item.subsection, item.owner, item.formName]
        .some(value => (value || '').toLocaleLowerCase('nl').includes(query));
    }
    return previousMatchesInspection(item);
  };

  sectionProgress = section => {
    const items = visibleInspections().filter(item => item.section === section);
    const approved = items.filter(item => approvedStatuses.has(item.status)).length;
    return { total: items.length, approved, percent: items.length ? Math.round(approved / items.length * 100) : 0 };
  };

  statusClass = status => ({
    'Niet gestart': 'pending',
    'Gereed voor keuring': 'ready',
    'Restpunten open': 'attention',
    'Goedgekeurd': 'approved',
    'Goedgekeurd met restpunten': 'approved-with-points',
    'Afgekeurd': 'rejected'
  })[status] || 'pending';

  function syncStatusControls() {
    document.querySelectorAll('[data-status-id]').forEach(select => {
      const item = inspections.find(entry => entry.id === select.dataset.statusId);
      if (!item) return;
      select.innerHTML = allStatuses.map(status => `<option${item.status === status ? ' selected' : ''}>${escapeHTML(status)}</option>`).join('');
      select.className = `status-select status-${statusClass(item.status)}`;
    });

    document.querySelectorAll('[data-check-id]').forEach(check => {
      const item = inspections.find(entry => entry.id === check.dataset.checkId);
      if (!item) return;
      check.checked = approvedStatuses.has(item.status);
      const title = check.closest('.inspection-row')?.querySelector('.inspection-row-title');
      if (title) title.classList.toggle('is-complete', approvedStatuses.has(item.status));
      const marker = check.closest('.inspection-row')?.querySelector('.row-marker');
      if (marker) marker.className = `row-marker marker-${statusClass(item.status)}`;
    });

    const addStatus = document.querySelector('#inspection-form [name="status"]');
    if (addStatus) {
      const selected = addStatus.value || 'Niet gestart';
      addStatus.innerHTML = allStatuses.map(status => `<option${selected === status ? ' selected' : ''}>${escapeHTML(status)}</option>`).join('');
    }
  }

  function syncFilters() {
    const filters = document.querySelector('.filters');
    if (!filters) return;
    extraStatuses.forEach(status => {
      if (filters.querySelector(`[data-filter="${status}"]`)) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'filter-chip';
      button.dataset.filter = status;
      button.textContent = status;
      filters.append(button);
      button.addEventListener('click', () => {
        activeFilter = status;
        filters.querySelectorAll('.filter-chip').forEach(chip => chip.classList.toggle('is-active', chip === button));
        render();
      });
    });
    filters.querySelectorAll('.filter-chip').forEach(button => {
      if (button.dataset.filter === activeFilter) button.classList.add('is-active');
    });
  }

  function syncSummary() {
    const activeInspections = visibleInspections();
    const approved = activeInspections.filter(item => approvedStatuses.has(item.status)).length;
    const attention = activeInspections.filter(item => attentionStatuses.has(item.status)).length;
    const approvedCount = document.getElementById('approved-count');
    const attentionCount = document.getElementById('attention-count');
    if (approvedCount) approvedCount.textContent = approved;
    if (attentionCount) attentionCount.textContent = attention;
    const percent = activeInspections.length ? Math.round(approved / activeInspections.length * 100) : 0;
    const progressCount = document.getElementById('overall-progress-count');
    const progressPercent = document.getElementById('overall-progress-percent');
    const progressBar = document.getElementById('overall-progress-bar');
    const progressTrack = document.querySelector('.overall-progress-track');
    if (progressCount) progressCount.textContent = `${approved} van ${activeInspections.length} goedgekeurd`;
    if (progressPercent) progressPercent.textContent = `${percent}%`;
    if (progressBar) progressBar.style.width = `${percent}%`;
    if (progressTrack) progressTrack.setAttribute('aria-valuenow', String(percent));
  }

  const previousRender = render;
  render = () => {
    previousRender();
    syncStatusControls();
    syncFilters();
    syncSummary();

    // Keep CDG room progress percentages consistent with the expanded statuses.
    document.querySelectorAll('.cdg-room').forEach(roomElement => {
      const roomName = roomElement.querySelector('[data-room]')?.dataset.room;
      if (!roomName) return;
      const roomItems = visibleInspections().filter(item => item.section === 'CDG' && item.subsection === roomName);
      const roomApproved = roomItems.filter(item => approvedStatuses.has(item.status)).length;
      const percent = roomItems.length ? Math.round(roomApproved / roomItems.length * 100) : 0;
      const progress = roomElement.querySelector('.cdg-room-toggle strong');
      if (progress) progress.textContent = `${percent}%`;
    });
  };

  const style = document.createElement('style');
  style.textContent = `
    .status-ready{border-color:#d7a33d!important;background:color-mix(in srgb,#d7a33d 12%,var(--surface))!important;color:#b47a11!important}
    .status-attention{border-color:#e67e22!important;background:color-mix(in srgb,#e67e22 12%,var(--surface))!important;color:#ba5a13!important}
    .status-approved-with-points{border-color:#53c6a1!important;background:color-mix(in srgb,#53c6a1 12%,var(--surface))!important;color:#16876a!important}
    .marker-ready{background:#d7a33d!important}.marker-attention{background:#e67e22!important}.marker-approved-with-points{background:#53c6a1!important}
    .filters{flex-wrap:wrap}.filter-chip[data-filter="Gereed voor keuring"],.filter-chip[data-filter="Restpunten open"],.filter-chip[data-filter="Goedgekeurd met restpunten"]{white-space:nowrap}
  `;
  document.head.append(style);

  render();
})();
