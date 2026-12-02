/* One-time replacement of the inspection lists inside CDG rooms ATR 1, ATR 3 and ATR 5. */
(() => {
  const atrRooms = ['ATR 1', 'ATR 3', 'ATR 5'];
  const atrTemplates = [
    { title: 'Gecombineerde aarding', formName: 'AAR' },
    { title: 'Controle installatie', formName: 'TR-02' },
    { title: 'Controle aandraaimomenten aansluitingen', formName: 'TR-03' },
    { title: 'Controle aansluitingen LS-kabels', formName: 'TR-04' },
    { title: 'Controle aansluiten LS, data, communicatie en signaal', formName: 'TR-05' },
    { title: 'Controle installatie conform UO en fabrikant voorschriften', formName: 'TR-06' }
  ];
  const idPrefix = 'cdg-atr-template-v1-';

  function replaceAtrInspections(existing) {
    const retained = existing.filter(item => !(item.section === 'CDG' && atrRooms.includes(item.subsection)));
    atrRooms.forEach(room => atrTemplates.forEach((template, index) => retained.push({
      id: `${idPrefix}${room.replaceAll(' ', '-')}-${index + 1}`,
      section: 'CDG', subsection: room,
      title: template.title, formName: template.formName,
      status: 'Niet gestart', owner: ''
    })));
    return retained;
  }

  // Apply the template to empty/new local datasets as well as downloaded data.
  const previousDefaults = defaultInspections;
  defaultInspections = () => replaceAtrInspections(previousDefaults());

  // Make the new list visible immediately, but only persist the one-time migration
  // when the authenticated administrator is online (public readers cannot write).
  const previousNormalize = normalizeInspections;
  normalizeInspections = raw => {
    const normalized = previousNormalize(raw);
    if (atrRooms.every(room => normalized.some(item => item.section === 'CDG' && item.subsection === room && String(item.id).startsWith(idPrefix)))) {
      return normalized;
    }
    const migrated = replaceAtrInspections(normalized);
    const auth = window.firebase?.apps?.length ? firebase.auth() : null;
    const adminUid = 'e4pSID42LOdcnLHStTz1URPXBTf1';
    if (database && auth?.currentUser?.uid === adminUid) {
      database.ref('keuringsvoortgang/inspections').set(migrated).catch(error => {
        console.error(error);
        showToast('De nieuwe ATR-keuringen konden niet naar Firebase worden opgeslagen.');
      });
    }
    return migrated;
  };

  // If the data arrived before the admin signed in, persist the migration after login.
  function persistATRMigrationForAdmin(user) {
    if (!database || user?.uid !== 'e4pSID42LOdcnLHStTz1URPXBTf1') return;
    database.ref('keuringsvoortgang/inspections').once('value').then(snapshot => {
      const current = previousNormalize(Array.isArray(snapshot.val()) ? snapshot.val() : Object.values(snapshot.val() || {}));
      const alreadyMigrated = atrRooms.every(room => current.some(item => item.section === 'CDG' && item.subsection === room && String(item.id).startsWith(idPrefix)));
      if (!alreadyMigrated) return database.ref('keuringsvoortgang/inspections').set(replaceAtrInspections(current));
    }).catch(error => {
      console.error(error);
      showToast('De ATR-keuringen konden niet worden bijgewerkt. Controleer Firebase-rechten.');
    });
  }

  if (window.firebase?.apps?.length) firebase.auth().onAuthStateChanged(persistATRMigrationForAdmin);
  else window.addEventListener('load', () => {
    if (window.firebase?.apps?.length) firebase.auth().onAuthStateChanged(persistATRMigrationForAdmin);
  }, { once: true });
})();
