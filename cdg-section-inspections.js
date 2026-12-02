/* Adds the requested checks to CDG rooms Sectie 1, Sectie 3 and Sectie 5. */
(() => {
  const rooms = ['Sectie 1', 'Sectie 3', 'Sectie 5'];
  const templates = [
    { title: 'Controle installatie MS-verdeler', formName: 'MSV-02' },
    { title: 'Controle aansluiten inkomende kabelvelden MS', formName: 'MSV-03' },
    { title: 'Controle aansluiten secundaire bekabeling MS-verdeler', formName: 'MSV-04' },
    { title: 'Controle aandraaimomenten externe aansluitingen MS-verdeler', formName: 'MSV-05' },
    { title: 'Controle aarding en eindmontage MS-verdeler', formName: 'MSV-06' },
    { title: 'Controle bevestiging en ondersteuning LS-kabels', formName: 'LSK-06' },
    { title: 'Controle labeling en afwerking LS-kabels', formName: 'LSK-07' },
    { title: 'Controle isolatieweerstand LS-kabels', formName: 'LSK-08' },
    { title: 'Controle aansluiting en eindmontage LS-kabels', formName: 'LSK-09' },
    { title: 'Controle ontwerp en uitgangspunten aarding', formName: 'AAR-01' },
    { title: 'Controle aarding installatieonderdelen', formName: 'AAR-02' },
    { title: 'Controle aardnet en aardverbindingen', formName: 'AAR-03' },
    { title: 'Controle aarding kabels en installatieonderdelen', formName: 'AAR-05' },
    { title: 'Controle constructieve aarding en potentiaalvereffening', formName: 'AAR-06' },
    { title: 'Controle aardingsmeting eindresultaat aardingsinstallatie', formName: 'AAR-07' },
    { title: 'Controle herleidbaarheid en volledigheid aardingsmetingen / cold-wire testen', formName: 'AAR-08' }
  ];
  const idPrefix = 'cdg-section-1-3-5-v1-';

  function withRequestedChecks(existing) {
    const result = existing.slice();
    for (const room of rooms) {
      for (let index = 0; index < templates.length; index += 1) {
        const id = `${idPrefix}${room.replaceAll(' ', '-')}-${index + 1}`;
        if (result.some(item => item.id === id)) continue;
        const template = templates[index];
        result.push({
          id,
          section: 'CDG',
          subsection: room,
          title: template.title,
          formName: template.formName,
          status: 'Niet gestart',
          owner: ''
        });
      }
    }
    return result;
  }

  const previousDefaults = defaultInspections;
  defaultInspections = () => withRequestedChecks(previousDefaults());

  const previousNormalize = normalizeInspections;
  normalizeInspections = raw => withRequestedChecks(previousNormalize(raw));

  // Data can load before this extension. Add the checks to the current view now,
  // and persist the migration after the administrator has authenticated.
  inspections = withRequestedChecks(inspections);
  render();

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
        if (migrated.length !== current.length) {
          return database.ref('keuringsvoortgang/inspections').set(migrated);
        }
      }).catch(error => {
        console.error(error);
        showToast('De nieuwe keuringen konden niet naar Firebase worden opgeslagen. Controleer je beheerdersrechten.');
      });
    });
  }
  const authTimer = setInterval(() => {
    attachAdminMigrationListener();
    if (authListenerAttached) clearInterval(authTimer);
  }, 250);
  setTimeout(() => clearInterval(authTimer), 15000);
})();
