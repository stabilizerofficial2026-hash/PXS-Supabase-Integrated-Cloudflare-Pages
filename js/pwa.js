(() => {
  "use strict";

  const isStandalone = () =>
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  const installButton = document.createElement("button");
  installButton.type = "button";
  installButton.className = "pxs-install-button";
  installButton.textContent = "Install PXS App";
  installButton.setAttribute("aria-label", "Install PXS Innovation app");
  installButton.hidden = isStandalone();

  const help = document.createElement("section");
  help.className = "pxs-install-help";
  help.hidden = true;
  help.setAttribute("role", "dialog");
  help.setAttribute("aria-modal", "false");
  help.setAttribute("aria-labelledby", "pxsInstallTitle");
  help.innerHTML = `
    <div class="pxs-install-help__head">
      <strong id="pxsInstallTitle">Install PXS Innovation</strong>
      <button type="button" class="pxs-install-help__close" aria-label="Close install instructions">×</button>
    </div>
    <p><b>Android:</b> Open your browser menu (⋮), then choose “Install app” or “Add to Home screen”.</p>
    <p><b>iPhone/iPad:</b> Open this page in Safari, tap Share, then choose “Add to Home Screen”.</p>
    <p>The app opens in its own window. Your account and live reward data still require an internet connection.</p>
  `;

  document.addEventListener("DOMContentLoaded", () => {
    if (isStandalone()) return;
    const sidebarScroll = document.querySelector("#pxsSidebar .sidebar-scroll");
    if (sidebarScroll) {
      installButton.classList.add("pxs-install-nav-button", "side-link");
      installButton.setAttribute("data-pxs-install-nav", "true");
      const marker = document.createElement("span");
      marker.className = "pxs-install-nav-icon";
      marker.setAttribute("aria-hidden", "true");
      marker.textContent = "⇧";
      installButton.prepend(marker);
      sidebarScroll.prepend(installButton);
      document.body.append(help);
    } else {
      // Keep the install action in the sidebar only; never create a floating install button.
      installButton.hidden = true;
    }
    help.querySelector(".pxs-install-help__close").addEventListener("click", () => { help.hidden = true; });
    installButton.addEventListener("click", async () => {
      if (window.__pxsInstallPrompt) {
        window.__pxsInstallPrompt.prompt();
        const choice = await window.__pxsInstallPrompt.userChoice;
        window.__pxsInstallPrompt = null;
        if (choice?.outcome === "accepted") installButton.hidden = true;
      } else {
        help.hidden = !help.hidden;
      }
    });
  });

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    window.__pxsInstallPrompt = event;
  });

  window.addEventListener("appinstalled", () => {
    installButton.hidden = true;
    help.hidden = true;
  });

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/service-worker.js", { scope: "/" }).catch(error => {
        console.warn("PXS offline support could not be registered:", error);
      });
    });
  }
})();
