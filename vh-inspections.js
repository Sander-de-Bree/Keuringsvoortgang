/* Replaces the inspection template for all VH sections with the requested checks. */
(() => {
  const vhSections = sectionOrder.filter(section => section.startsWith('VH'));
  const vhInspectionTemplates = [
    { title: 'Aarding', formName: 'AAR' },
    { title: 'Controle bovengronds kabeltracé', formName: 'KTB-02' },
    { title: 'Roxtec doorvoeringen', formName: 'KTO-03' },
    { title: 'Afhandeling FAT-restpunten MS-verdeler', formName: 'MSV-01' },
    { title: 'Gecombineerde keuringen MS-verdeler', formName: 'MSV' },
    { title: "Controle afhandeling FAT-restpunten trafo's", formName: 'TR-01' },
    { title: "Keuringen trafo's", formName: 'TR' },
    { title: 'Controle aanleg kabels op kabelblokken MS-kabels', formName: 'MSK-09' },
    { title: 'Controle testen MS-kabels', formName: 'MSK-10' },
    { title: 'Controle eindsluitingen MS-kabelcircuit', formName: 'MSK-11' }
  ];
  const migrationIdPrefix = 'vh-template-v2-';
  function createVHInspections(existing) {
    const retained = existing.filter(item => !vhSections.includes(item.section));
    vhSections.forEach(section => vhInspectionTemplates.forEach((template, index) => retained.push({
      id: `${migrationIdPrefix}${section}-${index + 1}`, section,
      title: template.title, formName: template.formName, status: 'Niet gestart', owner: ''
    })));
    return retained;
  }
  const originalDefaultInspections = defaultInspections;
  defaultInspections = () => createVHInspections(originalDefaultInspections());
  const originalNormalizeInspections = normalizeInspections;
  normalizeInspections = raw => {
    const normalized = originalNormalizeInspections(raw);
    if (normalized.some(item => String(item.id).startsWith(migrationIdPrefix))) return normalized;
    const migrated = createVHInspections(normalized);
    if (database) database.ref('keuringsvoortgang/inspections').set(migrated).catch(error => {
      console.error(error);
      showToast('De nieuwe VH-keuringen konden niet naar Firebase worden opgeslagen.');
    });
    return migrated;
  };
})();

/* Firebase Authentication with admin approval for editor accounts. */
(() => {
  // index.html and form-name.js have both historically loaded this script.
  // Keep the initialization idempotent to avoid duplicate controls/listeners.
  if (window.__firebaseApprovalUiInitialized) return;
  window.__firebaseApprovalUiInitialized = true;

  const ADMIN_UID = 'e4pSID42LOdcnLHStTz1URPXBTf1';
  const ADMIN_EMAIL = 'sanderdebree@hotmail.nl';
  const authScript = document.createElement('script');
  authScript.src = 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth-compat.js';
  authScript.onload = initializeFirebaseAuthentication;
  authScript.onerror = () => showToast('Firebase Authentication kon niet worden geladen.');
  document.head.append(authScript);

  function initializeFirebaseAuthentication() {
    let auth;
    try { auth = firebase.auth(); }
    catch (error) { console.error(error); showToast('Firebase Authentication is niet beschikbaar.'); return; }

    document.getElementById('change-password-dialog')?.remove();
    const actions = document.querySelector('.topbar-actions');
    const authButton = document.createElement('button');
    authButton.className = 'theme-toggle'; authButton.type = 'button'; authButton.textContent = 'Inloggen';
    actions.insertBefore(authButton, document.getElementById('theme-toggle'));

    const loginDialog = document.createElement('dialog');
    loginDialog.className = 'inspection-dialog';
    loginDialog.innerHTML = `<form id="firebase-auth-form"><div class="dialog-heading"><div><p class="eyebrow">FIREBASE-AUTHENTICATIE</p><h2 data-auth-title>Inloggen</h2></div><button class="icon-button" type="button" data-close-auth aria-label="Sluiten">×</button></div><p class="delete-description" data-auth-description>Log in om wijzigingen op te slaan. Nieuwe accounts moeten eerst door de beheerder worden goedgekeurd.</p><label class="form-field">E-mailadres<input name="email" type="email" required autocomplete="username" value="${ADMIN_EMAIL}"></label><label class="form-field">Wachtwoord<input name="password" type="password" required minlength="6" autocomplete="current-password"></label><p class="delete-error" data-auth-error role="alert"></p><div class="dialog-actions"><button class="button button-secondary" type="button" data-auth-mode>Account aanvragen</button><button class="button button-secondary" type="button" data-close-auth>Annuleren</button><button class="button button-primary" type="submit">Inloggen</button></div></form>`;
    document.body.append(loginDialog);
    const form = loginDialog.querySelector('#firebase-auth-form');
    const emailInput = form.elements.email, passwordInput = form.elements.password;
    const errorText = loginDialog.querySelector('[data-auth-error]');
    const title = loginDialog.querySelector('[data-auth-title]');
    const description = loginDialog.querySelector('[data-auth-description]');
    const submit = form.querySelector('[type="submit"]');
    const modeButton = loginDialog.querySelector('[data-auth-mode]');
    let registering = false, pendingChange = null;
    function setMode(register) {
      registering = register;
      title.textContent = register ? 'Account aanvragen' : 'Inloggen';
      description.textContent = register ? 'Maak een account aan. Wijzigingen zijn pas mogelijk na goedkeuring door de beheerder.' : 'Log in om wijzigingen op te slaan. Nieuwe accounts moeten eerst worden goedgekeurd.';
      submit.textContent = register ? 'Account aanvragen' : 'Inloggen';
      modeButton.textContent = register ? 'Terug naar inloggen' : 'Account aanvragen';
      passwordInput.autocomplete = register ? 'new-password' : 'current-password';
      errorText.textContent = '';
    }
    function openLogin() { setMode(false); loginDialog.showModal(); }
    loginDialog.querySelectorAll('[data-close-auth]').forEach(button => button.addEventListener('click', () => loginDialog.close()));
    loginDialog.addEventListener('click', event => { if (event.target === loginDialog) loginDialog.close(); });
    modeButton.addEventListener('click', () => setMode(!registering));
    authButton.addEventListener('click', () => auth.currentUser ? auth.signOut().catch(console.error) : openLogin());

    form.addEventListener('submit', async event => {
      event.preventDefault(); errorText.textContent = '';
      const email = String(emailInput.value).trim(), password = String(passwordInput.value);
      try {
        if (registering) {
          const credential = await auth.createUserWithEmailAndPassword(email, password);
          await database.ref(`accessRequests/${credential.user.uid}`).set({ email, status: 'pending', requestedAt: firebase.database.ServerValue.TIMESTAMP });
          await auth.signOut(); loginDialog.close(); setMode(false);
          showToast('Account aangevraagd; wacht op goedkeuring van de beheerder.'); return;
        }
        const credential = await auth.signInWithEmailAndPassword(email, password), user = credential.user;
        const approved = user.uid === ADMIN_UID || (await database.ref(`accessControl/${user.uid}/approved`).once('value')).val() === true;
        if (!approved) { await auth.signOut(); errorText.textContent = 'Dit account is nog niet goedgekeurd door de beheerder.'; return; }
        passwordInput.value = ''; loginDialog.close(); showToast(user.uid === ADMIN_UID ? 'Beheerder ingelogd.' : 'Ingelogd.');
        if (pendingChange) { const action = pendingChange; pendingChange = null; action(); }
      } catch (error) {
        console.error(error);
        errorText.textContent = error.code === 'auth/email-already-in-use' ? 'Voor dit e-mailadres bestaat al een account. Log in of vraag de beheerder om goedkeuring.' : 'Aanmelden is niet gelukt. Controleer je gegevens en of E-mail/wachtwoord is ingeschakeld.';
      }
    });

    const approvalDialog = document.createElement('dialog');
    approvalDialog.className = 'inspection-dialog';
    approvalDialog.innerHTML = '<div class="dialog-heading"><div><p class="eyebrow">BEHEER</p><h2>Accountaanvragen</h2></div><button class="icon-button" type="button" data-close-approvals aria-label="Sluiten">×</button></div><p class="delete-description">Geef alleen vertrouwde accounts schrijfrechten.</p><div data-approval-list aria-live="polite"></div><div class="dialog-actions"><button class="button button-secondary" type="button" data-close-approvals>Sluiten</button></div>';
    document.body.append(approvalDialog);
    const approvalList = approvalDialog.querySelector('[data-approval-list]');
    approvalDialog.querySelectorAll('[data-close-approvals]').forEach(button => button.addEventListener('click', () => approvalDialog.close()));
    approvalDialog.addEventListener('click', event => { if (event.target === approvalDialog) approvalDialog.close(); });
    const approvalsButton = document.createElement('button');
    approvalsButton.className = 'theme-toggle'; approvalsButton.type = 'button'; approvalsButton.textContent = 'Aanvragen'; approvalsButton.hidden = true;
    actions.insertBefore(approvalsButton, document.getElementById('theme-toggle'));

    async function renderApprovals() {
      approvalList.textContent = 'Aanvragen laden…';
      try {
        const [requestSnapshot, accessSnapshot] = await Promise.all([
          database.ref('accessRequests').once('value'), database.ref('accessControl').once('value')
        ]);
        const requests = requestSnapshot.val() || {}, access = accessSnapshot.val() || {};
        const entries = Object.entries(requests);
        if (!entries.length) { approvalList.textContent = 'Er zijn geen aanvragen.'; return; }
        approvalList.innerHTML = entries.map(([uid, request]) => {
          const approved = access[uid]?.approved === true, safeUid = escapeHTML(uid);
          return `<div class="form-field" style="border-bottom:1px solid var(--line);padding:10px 0"><strong>${escapeHTML(String(request.email || uid))}</strong><small style="display:block;overflow-wrap:anywhere">UID: ${safeUid}</small><small>${approved ? 'Goedgekeurd' : 'Wacht op goedkeuring'}</small><div class="dialog-actions" style="margin-top:8px">${approved ? `<button class="button button-secondary" type="button" data-revoke-uid="${safeUid}">Toegang intrekken</button>` : `<button class="button button-primary" type="button" data-approve-uid="${safeUid}">Goedkeuren</button>`}</div></div>`;
        }).join('');
        approvalList.querySelectorAll('[data-approve-uid]').forEach(button => button.addEventListener('click', async () => {
          try { await database.ref(`accessControl/${button.dataset.approveUid}`).set({ approved: true, approvedAt: firebase.database.ServerValue.TIMESTAMP, approvedBy: ADMIN_UID }); showToast('Account goedgekeurd.'); await renderApprovals(); }
          catch (error) { console.error(error); showToast('Goedkeuren mislukt. Controleer de gepubliceerde Firebase-regels.'); }
        }));
        approvalList.querySelectorAll('[data-revoke-uid]').forEach(button => button.addEventListener('click', async () => {
          try { await database.ref(`accessControl/${button.dataset.revokeUid}`).remove(); showToast('Toegang ingetrokken.'); await renderApprovals(); }
          catch (error) { console.error(error); showToast('Toegang intrekken mislukt.'); }
        }));
      } catch (error) {
        console.error('Firebase accountaanvragen lezen mislukt:', error);
        approvalList.textContent = `Aanvragen konden niet worden geladen (${error.code || error.message || 'Firebase-fout'}). Controleer of de gepubliceerde regels de beheerder toegang geven tot accessRequests en accessControl.`;
      }
    }
    approvalsButton.addEventListener('click', async () => {
      if (auth.currentUser?.uid !== ADMIN_UID) return;
      approvalDialog.showModal(); await renderApprovals();
    });

    async function currentUserCanChange() {
      const user = auth.currentUser;
      if (!user) return false;
      if (user.uid === ADMIN_UID) return true;
      const snapshot = await database.ref(`accessControl/${user.uid}/approved`).once('value');
      return snapshot.val() === true;
    }

    withChangeAuthorization = action => {
      const user = auth.currentUser;
      if (!user) { pendingChange = action; openLogin(); return; }
      currentUserCanChange().then(canChange => {
        if (canChange) {
          changeAuthorized = true;
          pendingChange = null;
          action();
        } else {
          changeAuthorized = false;
          showToast('Je account heeft nog geen schrijfrechten.');
        }
      }).catch(error => {
        console.error(error);
        changeAuthorized = false;
        showToast('Je schrijfrechten konden niet worden gecontroleerd.');
      });
    };
    auth.onAuthStateChanged(async user => {
      if (!user) {
        authButton.textContent = 'Inloggen';
        approvalsButton.hidden = true;
        changeAuthorized = false;
        return;
      }
      const isAdmin = user.uid === ADMIN_UID;
      authButton.textContent = 'Uitloggen';
      approvalsButton.hidden = !isAdmin;
      try {
        changeAuthorized = await currentUserCanChange();
        if (changeAuthorized && pendingChange) {
          const action = pendingChange;
          pendingChange = null;
          action();
        }
      } catch (error) {
        console.error(error);
        changeAuthorized = false;
      }
    }, error => { console.error(error); showToast('De Firebase-inlogstatus kon niet worden gecontroleerd.'); });
  }
})();
