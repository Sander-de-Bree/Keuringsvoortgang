/* Cache-bust the ATR extension and add the requested LS cable checks. */
(() => {
  const atrScript = [...document.scripts].find(script => script.src.includes('/atr-inspections.js'));
  if (atrScript) return;
  const script = document.createElement('script');
  script.src = new URL('atr-inspections.js?v=atr-inspections-v3', document.currentScript?.src || document.baseURI).href;
  script.onerror = () => showToast('De ATR-keuringen konden niet worden geladen.');
  document.head.append(script);
})();
