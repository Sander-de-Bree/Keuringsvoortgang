/* Adds the requested MS-cable checks to the CIC and Linde sections. */
(() => {
  const sections = ['CIC', 'Linde'];
  const templates = [
    { title: 'Controle aanleg kabels op kabelblokken MS-kabels', formName: 'MSK-09' },
    { title: 'Controle testen MS-kabels', formName: 'MSK-10' },
    { title: 'Controle eindsluitingen MS-kabelcircuit', formName: 'MSK-11' },
    { title: 'Controle voorbereiding kabeltrek MS-kabels', formName: 'MSK-02' },
    { title: 'Controle installatie MS-kabels', formName: 'MSK-04' },
    { title: 'Controle kabeltrek MS-kabels', formName: 'MSK-03' },
    { title: 'Controle afdekking, bescherming en grondcondities MS-kabels', formName: 'MSK-05' },
    { title: 'Controle kabeltrek MS-kabels', formName: 'MSK-06' },
    { title: 'Controle fasevolgorde vóór aansluiten MS-kabels', formName: 'MSK-07' },
    { title: 'Controle ondergronds kabeltracé', formName: 'KTO-01' }
  ];
  const idPrefix = 'cic-linde-template-v1-';

  function ensureSectionInspections(existing) {
    const result = existing.filter(item =>
      !(sections.includes(item.section) &&
        sections.some(section => String(item.id || '').startsWith(`default-${section}-`)))
    );

    sections.forEach(section => templates.forEach((template, index) => {
      if (result.some(item => item.section === section && item.formName === template.formName)) return;
      result.push({
        id: `${idPrefix}${section.toLowerCase()}-${index + 1}`,
        section,
        title: template.title,
        formName: template.formName,
        status: 'Niet gestart',
        owner: ''
      });
    }));
    return result;
  }

  const previousDefaults = defaultInspections;
  defaultInspections = () => ensureSectionInspections(previousDefaults());
  const previousNormalize = normalizeInspections;
  normalizeInspections = raw => ensureSectionInspections(previousNormalize(raw));

  inspections = ensureSectionInspections(inspections);
  render();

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
        const migrated = ensureSectionInspections(current);
        if (JSON.stringify(migrated) !== JSON.stringify(current)) {
          return database.ref('keuringsvoortgang/inspections').set(migrated);
        }
      }).catch(error => {
        console.error(error);
        showToast('De CIC- en Linde-keuringen konden niet naar Firebase worden opgeslagen. Controleer je beheerdersrechten.');
      });
    });
  }

  const authTimer = setInterval(() => {
    attachAdminMigrationListener();
    if (listenerAttached) clearInterval(authTimer);
  }, 250);
  setTimeout(() => clearInterval(authTimer), 20000);
})();
