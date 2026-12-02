/* Replaces every VH section's checklist with the current approved inspection template. */
(() => {
  const sections = sectionOrder.filter(section => section.startsWith('VH'));
  const templates = [
    { title: 'Controle ontwerp en uitgangspunten aarding', formName: 'AAR-01' },
    { title: 'Controle aarding installatieonderdelen', formName: 'AAR-02' },
    { title: 'Controle aardnet en aardverbindingen', formName: 'AAR-03' },
    { title: 'Controle bliksembeveiliging', formName: 'AAR-04' },
    { title: 'Controle aarding kabels en installatie onderdelen', formName: 'AAR-05' },
    { title: 'Controle constructieve aarding en potentiaalvereffening', formName: 'AAR-06' },
    { title: 'Controle aardingsmeting eindresultaat aardingsinstallatie', formName: 'AAR-07' },
    { title: 'Controle herleidbaarheid en volledigheid aardingsmetingen / cold-wire testen', formName: 'AAR-08' },
    { title: 'Controle bevestiging en ondersteuning LS-kabels', formName: 'LSK-06' },
    { title: 'Controle labeling en afwerking LS-kabels', formName: 'LSK-07' },
    { title: 'Controle isolatie weerstand LS-kabels', formName: 'LSK-08' },
    { title: 'Controle aansluiting en eindmontage LS-kabels', formName: 'LSK-09' },
    { title: 'Controle installatie', formName: 'TR-02' },
    { title: 'Controle aandraaimomenten aansluitingen', formName: 'TR-03' },
    { title: 'Controle aansluitingen LS-kabels', formName: 'TR-04' },
    { title: 'Controle aansluiten LS, data, communicatie en signaal', formName: 'TR-05' },
    { title: 'Controle installatie conform UO en fabrikant voorschriften', formName: 'TR-06' },
    { title: 'Controle bovengronds kabeltracé', formName: 'KTB-02' },
    { title: 'Roxtec doorvoeringen', formName: 'KTO-03' },
    { title: 'Controle installatie MS-verdeler', formName: 'MSV-02' },
    { title: 'Controle aansluiten inkomende kabelvelden MS', formName: 'MSV-03' },
    { title: 'Controle aansluiten secundaire bekabeling MS-verdeler', formName: 'MSV-04' },
    { title: 'Controle aandraaimomenten externe aansluitingen MS-verdeler', formName: 'MSV-05' },
    { title: 'Controle aarding en eindmontage MS-verdeler', formName: 'MSV-06' },
    { title: 'Controle aanleg kabels op kabelblokken MS-kabels', formName: 'MSK-09' },
    { title: 'Controle testen MS-kabels', formName: 'MSK-10' },
    { title: 'Controle eindsluitingen MS-kabelcircuit', formName: 'MSK-11' }
  ];
  // Retain the old migration prefix so the earlier VH script recognizes this
  // as migrated and does not recreate its obsolete template on Firebase updates.
  const idPrefix = 'vh-template-v2-v3-';
  const oldNormalize = normalizeInspections;

  function hasNewTemplate(items) {
    return items.some(item => String(item.id).startsWith(idPrefix));
  }
  function replaceVHInspections(items) {
    if (hasNewTemplate(items)) return items;
    const retained = items.filter(item => !sections.includes(item.section));
    sections.forEach(section => templates.forEach((template, index) => retained.push({
      id: `${idPrefix}${section}-${index + 1}`,
      section,
      title: template.title,
      formName: template.formName,
      status: 'Niet gestart',
      owner: ''
    })));
    return retained;
  }

  defaultInspections = () => replaceVHInspections(defaultInspections());
  normalizeInspections = raw => replaceVHInspections(oldNormalize(raw));
  inspections = replaceVHInspections(inspections);
  render();

  // Persist the one-time replacement to shared Firebase only as the site admin.
  let listenerAttached = false;
  function attachAdminMigrationListener() {
    if (listenerAttached || !window.firebase?.apps?.length || typeof firebase.auth !== 'function' || !database) return;
    listenerAttached = true;
    firebase.auth().onAuthStateChanged(user => {
      if (user?.uid !== 'e4pSID42LOdcnLHStTz1URPXBTf1') return;
      database.ref('keuringsvoortgang/inspections').once('value').then(snapshot => {
        const value = snapshot.val();
        const raw = Array.isArray(value) ? value : Object.values(value || {});
        const current = oldNormalize(raw);
        if (hasNewTemplate(current)) return;
        return database.ref('keuringsvoortgang/inspections').set(replaceVHInspections(current));
      }).catch(error => {
        console.error(error);
        showToast('De VH-keuringen konden niet naar Firebase worden bijgewerkt. Controleer je beheerdersrechten.');
      });
    });
  }
  const timer = setInterval(() => {
    attachAdminMigrationListener();
    if (listenerAttached) clearInterval(timer);
  }, 250);
  setTimeout(() => clearInterval(timer), 20000);
})();
