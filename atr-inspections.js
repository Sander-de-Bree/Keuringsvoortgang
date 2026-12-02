/* Adds the requested LS-cable checks to the CDG rooms ATR 1, ATR 3 and ATR 5. */
(() => {
  const atrRooms = ['ATR 1', 'ATR 3', 'ATR 5'];
  const atrTemplates = [
    { title: 'Gecombineerde aarding', formName: 'AAR' },
    { title: 'Controle installatie', formName: 'TR-02' },
    { title: 'Controle aandraaimomenten aansluitingen', formName: 'TR-03' },
    { title: 'Controle aansluitingen LS-kabels', formName: 'TR-04' },
    { title: 'Controle aansluiten LS, data, communicatie en signaal', formName: 'TR-05' },
    { title: 'Controle installatie conform UO en fabrikant voorschriften', formName: 'TR-06' },
    { title: 'Controle bevestiging en ondersteuning LS-kabels', formName: 'LSK-06' },
    { title: 'Controle labeling en afwerking LS-kabels', formName: 'LSK-07' },
    { title: 'Controle isolatie weerstand LS-kabels', formName: 'LSK-08' },
    { title: 'Controle aansluiting en eindmontage LS-kabels', formName: 'LSK-09' }
  ];
  const idPrefix = 'cdg-atr-template-v2-';
  const lskPrefix = 'cdg-atr-lsk-v1-';

  function ensureAtrInspections(existing) {
    const result = existing.slice();

    atrRooms.forEach(room => {
      atrTemplates.forEach((template, index) => {
        const stableId = `${index < 6 ? 'cdg-atr-template-v1-' : lskPrefix}${room.replaceAll(' ', '-')}-${index < 6 ? index + 1 : index - 5}`;
        const existingTemplate = result.find(item => item.section === 'CDG' && item.subsection === room &&
          (item.id === stableId || (!String(item.id).startsWith(lskPrefix) && index >= 6 && item.formName === template.formName)));
        if (existingTemplate) return;

        // The original ATR list is kept intact; these four stable IDs add the requested LS checks.
        if (index >= 6) {
          result.push({
            id: `${lskPrefix}${room.replaceAll(' ', '-')}-${index - 5}`,
            section: 'CDG', subsection: room,
            title: template.title, formName: template.formName,
            status: 'Niet gestart', owner: ''
          });
          return;
        }

        // The first six entries may come from old templates or custom records. Do not replace existing entries.
        const hasTemplate = result.some(item => item.section === 'CDG' && item.subsection === room &&
          (String(item.id).startsWith('cdg-atr-template-v1-') || item.formName === template.formName));
        if (!hasTemplate) {
          result.push({
            id: `${idPrefix}${room.replaceAll(' ', '-')}-${index + 1}`,
            section: 'CDG', subsection: room,
            title: template.title, formName: template.formName,
            status: 'Niet gestart', owner: ''
          });
        }
      });
    });
    return result;
  }

  const previousDefaults = defaultInspections;
  defaultInspections = () => ensureAtrInspections(previousDefaults());

  const previousNormalize = normalizeInspections;
  normalizeInspections = raw => ensureAtrInspections(previousNormalize(raw));

  inspections = ensureAtrInspections(inspections);
  render();

  let authListenerAttached = false;
  function attachAdminMigrationListener() {
    if (authListenerAttached || !window.firebase?.apps?.length || typeof firebase.auth !== 'function' || !database) return;
    authListenerAttached = true;
    firebase.auth().onAuthStateChanged(user => {
      if (user?.uid !== 'e4pSID42LOdcnLHStTz1URPXBTf1') return;
      database.ref('keuringsvoortgang/inspections').once('value').then(snapshot => {
        const value = snapshot.val();
        const raw = Array.isArray(value) ? value : Object.values(value || {});
        const current = previousNormalize(raw);
        const migrated = ensureAtrInspections(current);
        if (migrated.length !== current.length) {
          return database.ref('keuringsvoortgang/inspections').set(migrated);
        }
      }).catch(error => {
        console.error(error);
        showToast('De ATR-keuringen konden niet naar Firebase worden opgeslagen. Controleer je beheerdersrechten.');
      });
    });
  }

  const authTimer = setInterval(() => {
    attachAdminMigrationListener();
    if (authListenerAttached) clearInterval(authTimer);
  }, 250);
  setTimeout(() => clearInterval(authTimer), 15000);
})();
