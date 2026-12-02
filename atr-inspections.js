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
  const groundingChecks = [
    { title: 'Controle ontwerp en uitgangspunten aarding', formName: 'AAR-01' },
    { title: 'Controle aarding installatieonderdelen', formName: 'AAR-02' },
    { title: 'Controle aardnet en aardverbindingen', formName: 'AAR-03' },
    { title: 'Controle aarding kabels en installatie onderdelen', formName: 'AAR-05' },
    { title: 'Controle constructieve aarding en potentiaalvereffening', formName: 'AAR-06' },
    { title: 'Controle aardingsmeting eindresultaat aardingsinstallatie', formName: 'AAR-07' },
    { title: 'Controle herleidbaarheid en volledigheid aardingsmetingen / cold-wire testen', formName: 'AAR-08' }
  ];
  const originalPrefix = 'cdg-atr-template-v1-';
  const lskPrefix = 'cdg-atr-lsk-v1-';
  const groundingPrefix = 'cdg-atr-grounding-v1-';

  function isLegacyCombinedGrounding(item, room) {
    return item.section === 'CDG' && item.subsection === room &&
      (item.formName === 'AAR' || item.title === 'Gecombineerde aarding');
  }

  function ensureAtrInspections(existing) {
    // Replace only the former combined AAR entry; preserve every other ATR record/status.
    const result = existing.filter(item => !atrRooms.some(room => isLegacyCombinedGrounding(item, room)));

    atrRooms.forEach(room => {
      const roomSlug = room.replaceAll(' ', '-');
      atrTemplates.slice(1, 6).forEach((template, index) => {
        const id = `${originalPrefix}${roomSlug}-${index + 2}`;
        if (result.some(item => item.section === 'CDG' && item.subsection === room &&
          (item.id === id || item.formName === template.formName))) return;
        result.push({ id, section: 'CDG', subsection: room, title: template.title,
          formName: template.formName, status: 'Niet gestart', owner: '' });
      });
      atrTemplates.slice(6).forEach((template, index) => {
        const id = `${lskPrefix}${roomSlug}-${index + 1}`;
        if (result.some(item => item.section === 'CDG' && item.subsection === room &&
          (item.id === id || item.formName === template.formName))) return;
        result.push({ id, section: 'CDG', subsection: room, title: template.title,
          formName: template.formName, status: 'Niet gestart', owner: '' });
      });
      groundingChecks.forEach((template, index) => {
        const id = `${groundingPrefix}${roomSlug}-${index + 1}`;
        if (result.some(item => item.id === id)) return;
        result.push({ id, section: 'CDG', subsection: room, title: template.title,
          formName: template.formName, status: 'Niet gestart', owner: '' });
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

  // Store the migration in the shared database only with the administrator account.
  let listenerAttached = false;
  function attachAdminMigrationListener() {
    if (listenerAttached || !window.firebase?.apps?.length || typeof firebase.auth !== 'function' || !database) return;
    listenerAttached = true;
    firebase.auth().onAuthStateChanged(user => {
      if (user?.uid !== 'e4pSID42LOdcnLHStTz1URPXBTf1') return;
      database.ref('keuringsvoortgang/inspections').once('value').then(snapshot => {
        const value = snapshot.val();
        const raw = Array.isArray(value) ? value : Object.values(value || {});
        const current = previousNormalize(raw);
        const migrated = ensureAtrInspections(current);
        const complete = atrRooms.every(room => groundingChecks.every((_, index) =>
          migrated.some(item => item.id === `${groundingPrefix}${room.replaceAll(' ', '-')}-${index + 1}`))) &&
          !atrRooms.some(room => current.some(item => isLegacyCombinedGrounding(item, room)));
        if (!complete) return database.ref('keuringsvoortgang/inspections').set(migrated);
      }).catch(error => {
        console.error(error);
        showToast('De ATR-aardingskeuringen konden niet naar Firebase worden opgeslagen. Controleer je beheerdersrechten.');
      });
    });
  }
  const authTimer = setInterval(() => {
    attachAdminMigrationListener();
    if (listenerAttached) clearInterval(authTimer);
  }, 250);
  setTimeout(() => clearInterval(authTimer), 20000);
})();
