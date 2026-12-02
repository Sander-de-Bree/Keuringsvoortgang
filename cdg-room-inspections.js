/* Replaces the old LS-room checks and rebuilds SCADA checks per individual cabinet. */
(() => {
  const targetRooms = ['LS-ruimte', 'SCADA-ruimte'];
  const lsChecks = [
    { title: 'Controle ontwerp en uitgangspunten aarding', formName: 'AAR-01' },
    { title: 'Controle aarding installatieonderdelen', formName: 'AAR-02' },
    { title: 'Controle aardnet en aardverbindingen', formName: 'AAR-03' },
    { title: 'Controle aarding kabels en installatie onderdelen', formName: 'AAR-05' },
    { title: 'Controle constructieve aarding en potentiaalvereffening', formName: 'AAR-06' },
    { title: 'Controle aardingsmeting eindresultaat aardingsinstallatie', formName: 'AAR-07' },
    { title: 'Controle herleidbaarheid en volledigheid aardingsmetingen / cold-wire testen', formName: 'AAR-08' },
    { title: 'Controle bevestiging en ondersteuning LS-kabels', formName: 'LSK-06' },
    { title: 'Controle labeling en afwerking LS-kabels', formName: 'LSK-07' },
    { title: 'Controle isolatie weerstand LS-kabels', formName: 'LSK-08' },
    { title: 'Controle aansluiting en eindmontage LS-kabels', formName: 'LSK-09' }
  ];
  const scadaGroundingChecks = lsChecks.slice(0, 7);
  const scadaCableChecks = [
    { title: 'Controle bevestiging en ondersteuning LS-kabels', formName: 'LSK-06' },
    { title: 'Controle labeling en afwerking LS-kabels', formName: 'LSK-07' },
    { title: 'Controle isolatie weerstand LS-kabels', formName: 'LSK-08' },
    { title: 'Controle aansluiting en eindmontage LS-kabels', formName: 'LSK-09' }
  ];
  const cabinets = [
    '220kV kast Axion DZO',
    'GE 220kV SCADA kast',
    'glasvezel patchkast 1',
    'glasvezel patchkast 2',
    'interlocking paneel met Linde',
    'interlocking paneel met HAK',
    'TSC paneel 1',
    'TSC paneel 2',
    'SEL/CT som paneel',
    'TR231+TR232+TR233/Axion 1',
    'TR231+TR232+TR233/Axion 2',
    'Noodstop',
    'commercieel block Alpha',
    'commercieel blok Bravo',
    'commercieel blok Charlie',
    'commercieel block Delta',
    'commercieel block Echo',
    'commercieel block Foxtrot'
  ];
  const idPrefix = 'cdg-ls-scada-checks-v1-';

  function slug(value) {
    return value.toLocaleLowerCase('nl').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function desiredInspections() {
    const result = [];
    lsChecks.forEach((check, index) => result.push({
      id: `${idPrefix}ls-${index + 1}`,
      section: 'CDG', subsection: 'LS-ruimte',
      title: check.title, formName: check.formName,
      status: 'Niet gestart', owner: ''
    }));
    scadaGroundingChecks.forEach((check, index) => result.push({
      id: `${idPrefix}scada-grounding-${index + 1}`,
      section: 'CDG', subsection: 'SCADA-ruimte',
      title: check.title, formName: check.formName,
      status: 'Niet gestart', owner: ''
    }));
    cabinets.forEach((cabinet, cabinetIndex) => scadaCableChecks.forEach((check, checkIndex) => result.push({
      id: `${idPrefix}scada-${slug(cabinet)}-${checkIndex + 1}`,
      section: 'CDG', subsection: 'SCADA-ruimte',
      title: `${check.title} — ${cabinet}`, formName: check.formName,
      cabinet, status: 'Niet gestart', owner: ''
    })));
    return result;
  }

  const desired = desiredInspections();
  const expectedIds = new Set(desired.map(item => item.id));
  const previousDefaults = defaultInspections;
  defaultInspections = () => migrate(previousDefaults());

  function isAlreadyMigrated(items) {
    return targetRooms.every(room => items.some(item => item.section === 'CDG' && item.subsection === room && String(item.id).startsWith(idPrefix)));
  }

  function migrate(items) {
    if (isAlreadyMigrated(items)) return items;
    const retained = items.filter(item => !(item.section === 'CDG' && targetRooms.includes(item.subsection)));
    return retained.concat(desired.map(item => ({ ...item })));
  }

  const previousNormalize = normalizeInspections;
  normalizeInspections = raw => migrate(previousNormalize(raw));

  // Show the requested rows immediately in this browser.
  inspections = migrate(inspections);
  render();

  // Persist the replacement once, only when the owner account is authenticated.
  let listenerAttached = false;
  const adminUid = 'e4pSID42LOdcnLHStTz1URPXBTf1';
  function attachAdminMigrationListener() {
    if (listenerAttached || !window.firebase?.apps?.length || typeof firebase.auth !== 'function' || !database) return;
    listenerAttached = true;
    firebase.auth().onAuthStateChanged(user => {
      if (user?.uid !== adminUid) return;
      database.ref('keuringsvoortgang/inspections').once('value').then(snapshot => {
        const value = snapshot.val();
        const raw = Array.isArray(value) ? value : Object.values(value || {});
        const current = previousNormalize(raw);
        if (isAlreadyMigrated(current)) return;
        return database.ref('keuringsvoortgang/inspections').set(migrate(current));
      }).catch(error => {
        console.error(error);
        showToast('De LS- en SCADA-keuringen konden niet naar Firebase worden opgeslagen. Controleer je beheerdersrechten.');
      });
    });
  }

  const authTimer = setInterval(() => {
    attachAdminMigrationListener();
    if (listenerAttached) clearInterval(authTimer);
  }, 250);
  setTimeout(() => clearInterval(authTimer), 20000);
})();
