/* Adds an optional keuringsformuliernaam without changing the existing dashboard workflow. */
(() => {
  const baseInspectionRow = inspectionRow;
  const baseNormalizeInspections = normalizeInspections;
  const cdgEquipmentRooms = ['HMI-ruimte', 'Omvormer 1 ruimte', 'UPS 400V ruimte', 'Omvormer 2 ruimte'];

  // Add these spaces as individual CDG room panels, adjacent to Overig.
  const overigIndex = cdgRooms.indexOf('Overig');
  cdgEquipmentRooms.forEach((room, index) => {
    if (!cdgRooms.includes(room)) cdgRooms.splice(overigIndex < 0 ? cdgRooms.length : overigIndex + index, 0, room);
  });
  const subsectionSelect = document.querySelector('#inspection-form [name="subsection"]');
  if (subsectionSelect) cdgEquipmentRooms.forEach(room => {
    if (![...subsectionSelect.options].some(option => option.value === room)) {
      subsectionSelect.add(new Option(room, room));
    }
  });

  normalizeInspections = raw => baseNormalizeInspections(raw).map((item, index) => ({
    ...item,
    formName: String((Array.isArray(raw) ? raw[index]?.formName : '') || item.formName || '')
  }));

  matchesInspection = item => {
    const matchesStatus = activeFilter === 'Alles' || item.status === activeFilter;
    const query = searchTerm.trim().toLocaleLowerCase('nl');
    const matchesExistingSearch = [item.title, item.section, item.subsection, item.owner]
      .some(value => (value || '').toLocaleLowerCase('nl').includes(query));
    const matchesFormSearch = String(item.formName || '').toLocaleLowerCase('nl').includes(query);
    return matchesStatus && (!query || matchesExistingSearch || matchesFormSearch);
  };

  inspectionRow = item => {
    const title = `<span class="inspection-row-title ${item.status === 'Goedgekeurd' ? 'is-complete' : ''}">${escapeHTML(item.title)}</span>`;
    return baseInspectionRow(item).replace(title, `${title}<input class="inspection-form-name" data-form-name-id="${escapeHTML(item.id)}" type="text" maxlength="100" value="${escapeHTML(item.formName || '')}" placeholder="Naam keuringsformulier" aria-label="Keuringsformuliernaam bij ${escapeHTML(item.title)}">`);
  };

  const form = document.getElementById('inspection-form');
  const titleField = form.querySelector('[name="title"]')?.closest('.form-field');
  if (titleField && !form.elements.formName) {
    const label = document.createElement('label');
    label.className = 'form-field';
    label.innerHTML = 'Naam keuringsformulier <span class="optional">(optioneel)</span><input name="formName" maxlength="100" placeholder="Bijv. K-123 inspectieformulier">';
    titleField.insertAdjacentElement('afterend', label);
  }

  addInspection = formData => {
    const section = String(formData.get('section'));
    const subsection = section === 'CDG' ? String(formData.get('subsection')) : '';
    inspections.push({
      id: `k-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: String(formData.get('title')).trim(),
      formName: String(formData.get('formName') || '').trim(),
      section,
      ...(subsection ? { subsection } : {}),
      status: String(formData.get('status')),
      owner: String(formData.get('owner')).trim()
    });
    saveInspections();
    document.getElementById('inspection-form').reset();
    dialog.close();
    expandedSection = section;
    if (subsection) expandedRoom = subsection;
    activeFilter = 'Alles';
    document.querySelectorAll('.filter-chip').forEach(chip => chip.classList.toggle('is-active', chip.dataset.filter === 'Alles'));
    render();
    showToast('Keuring toegevoegd.');
  };

  render = (() => {
    const baseRender = render;
    return () => {
      baseRender();
      document.querySelectorAll('[data-form-name-id]').forEach(input => input.addEventListener('change', event => {
        const item = inspections.find(entry => entry.id === event.target.dataset.formNameId);
        if (!item) return;
        const requestedName = event.target.value.trim();
        event.target.value = item.formName || '';
        withChangeAuthorization(() => {
          item.formName = requestedName;
          saveInspections();
          render();
          showToast('Keuringsformuliernaam opgeslagen.');
        });
      }));
    };
  })();

  const style = document.createElement('style');
  style.textContent = `.inspection-form-name{min-width:140px;width:min(22vw,260px);max-width:100%;margin-left:0;padding:7px 9px;border:1px solid var(--line);border-radius:7px;background:var(--surface-soft);color:var(--text);font:inherit;font-size:12px}.inspection-form-name::placeholder{color:var(--muted)}.inspection-row{min-width:0}.inspection-row-title{min-width:0}@media(max-width:700px){.inspection-form-name{width:100%;min-width:0;margin:6px 0 0}.inspection-row{flex-wrap:wrap}}`;
  document.head.append(style);

  const authUiScript = document.createElement('script');
  authUiScript.src = new URL('vh-inspections.js?v=auth-approval-v4', document.currentScript.src).href;
  authUiScript.onerror = () => showToast('De Firebase-login kon niet worden geladen. Vernieuw de pagina en controleer de hostingbestanden.');
  document.head.append(authUiScript);

  const atrScript = document.createElement('script');
  atrScript.src = new URL('atr-inspections.js?v=atr-inspections-v2', document.currentScript.src).href;
  atrScript.onerror = () => showToast('De ATR-keuringen konden niet worden geladen.');
  document.head.append(atrScript);

  const cdgSectionsScript = document.createElement('script');
  cdgSectionsScript.src = new URL('cdg-section-inspections.js?v=cdg-sections-v1', document.currentScript.src).href;
  cdgSectionsScript.onerror = () => showToast('De keuringen voor sectie 1, 3 en 5 konden niet worden geladen.');
  document.head.append(cdgSectionsScript);

  const overigScript = document.createElement('script');
  overigScript.src = new URL('cdg-overig-inspections.js?v=cdg-overig-v1', document.currentScript.src).href;
  overigScript.onerror = () => showToast('De CDG Overig-keuringen konden niet worden geladen.');
  document.head.append(overigScript);

  render();
})();
