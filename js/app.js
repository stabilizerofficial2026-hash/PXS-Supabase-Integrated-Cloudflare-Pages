(() => {
  'use strict';

  // The dashboard navigation and actions are owned by js/pxs-addons.js.
  // Keep this file limited to the shared toast helper so two handlers cannot
  // race to overwrite page titles or show false "frontend preview" messages.
  const toast = document.getElementById('toast');
  let toastTimer;

  window.notify = function notify(message) {
    if (!toast) return;
    toast.textContent = String(message ?? '');
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  };
})();
