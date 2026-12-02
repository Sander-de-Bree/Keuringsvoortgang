/* Adds the requested grounding checks to CDG Overig and four dedicated rooms. */
(() => {
  const rooms = ['HMI-ruimte', 'Omvormer 1 ruimte', 'UPS 400V ruimte', 'Omvormer 2 ruimte'];
  const templates = [
    { title: 'Controle ontwerp en uitgangspunten aarding', formName: 'AAR-01' },
    { title: 'Controle aarding installatieonderdelen', formName: 'AAR-02' },
    { title: 'Controle aardnet en aardverbindingen', formName: 'AAR-03' },
    { title: 'Controle aarding kabels en installatie onderdelen', formName: 'AAR-05' },
    { title: 'Controle constructieve aarding en potentiaalvereffening', formName: 'AAR-06' },
    { title: 'Controle aardingsmeting eindresultaat aardingsinstallatie', formName: 'AAR-07' },
    { title: 'Controle herleidbaarheid en volledigheid aardingsmetingen / cold-wire testen', formName: 'AAR-08' }
  ];
  const idPrefix = 'cdg-overig-rooms-grounding-v1-';
  const lightningId = 'cdg-overig-lightning-aar-04';

  function withRequestedChecks(existing) {
    // These newly introduced rooms initially inherit the generic default list;
    // replace that initial list with the requested room-specific checks.
    const result = existing.filter(item => {
      if (item.section !== 'CDG' || !rooms.includes(item.subsection)) return true;
      return String(item.id).startsWith(idPrefix);
    });

    rooms.forEach(room => templates.forEach((template, index) => {
      const id = `${idPrefix}${room.replaceAll(' ', '-')}-${index + 1}`;
      if (result.some(item => item.id === id)) return;
      result.push({
        id, section: 'CDG', subsection: room,
        title: template.title, formName: template.formName,
        status: 'Niet gestart', owner: ''
      });
    }));

    const hasLightning = result.some(item => item.section === 'CDG' && item.subsection === 'Overig' &&
      (item.id === lightningId || item.formName === 'AAR-04' || item.title === 'Controle bliksembeveiliging'));
    if (!hasLightning) result.push({
      id: lightningId, section: 'CDG', subsection: 'Overig',
      title: 'Controle bliksembeveiliging', formName: 'AAR-04',
      status: 'Niet gestart', owner: ''
    });
    return result;
  }

  const previousDefaults = defaultInspections;
  defaultInspections = () => withRequestedChecks(previousDefaults());
  const previousNormalize = normalizeInspections;
  normalizeInspections = raw => withRequestedChecks(previousNormalize(raw));

  inspections = withRequestedChecks(inspections);
  render();

  // Persist the initial template migration to the shared database as admin only.
  let authListenerAttached = false;
  function attachAdminMigrationListener() {
    if (authListenerAttached || !window.firebase?.apps?.length || !database) return;
    authListenerAttached = true;
    firebase.auth().onAuthStateChanged(user => {
      if (user?.uid !== 'e4pSID42LOdcnLHStTz1URPXBTf1') return;
      database.ref('keuringsvoortgang/inspections').once('value').then(snapshot => {
        const value = snapshot.val();
        const raw = Array.isArray(value) ? value : Object.values(value || {});
        const current = previousNormalize(raw);
        const migrated = withRequestedChecks(current);
        if (migrated.length !== current.length || !migrated.some(item => item.id === lightningId)) {
          return database.ref('keuringsvoortgang/inspections').set(migrated);
        }
      }).catch(error => {
        console.error(error);
        showToast('De CDG Overig-keuringen konden niet naar Firebase worden opgeslagen. Controleer je beheerdersrechten.');
      });
    });
  }
  const authTimer = setInterval(() => {
    attachAdminMigrationListener();
    if (authListenerAttached) clearInterval(authTimer);
  }, 250);
  setTimeout(() => clearInterval(authTimer), 15000);
})();
