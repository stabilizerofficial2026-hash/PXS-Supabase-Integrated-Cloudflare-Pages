/* PXS install page logic. Moved out of the HTML so it runs under the site CSP (script-src 'self'). */
  (() => {
    const button = document.getElementById("install");
    const message = document.getElementById("message");
    let deferredPrompt = null;
    const standalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (standalone()) {
      button.textContent = "PXS App is installed";
      button.disabled = true;
      message.textContent = "PXS is already installed on this device.";
    }
    window.addEventListener("beforeinstallprompt", event => {
      event.preventDefault();
      deferredPrompt = event;
      message.textContent = "Ready to install. Tap the button to open your device's install confirmation.";
    });
    button.addEventListener("click", async () => {
      if (standalone()) return;
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        if (choice && choice.outcome === "accepted") {
          button.textContent = "Installing PXS…";
          message.textContent = "Follow the confirmation shown by your device.";
        } else {
          message.textContent = "Installation was cancelled. You can tap Install to try again when prompted.";
        }
        return;
      }
      const ua = navigator.userAgent || "";
      if (/iphone|ipad|ipod/i.test(ua)) {
        message.textContent = "In Safari, tap Share, then choose Add to Home Screen.";
      } else if (/android/i.test(ua)) {
        message.textContent = "In Chrome, open the ⋮ menu and choose Install app (or Add to Home screen).";
      } else {
        message.textContent = "Use your browser's Install app option to add PXS to your device.";
      }
    });
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => navigator.serviceWorker.register("/service-worker.js", {scope:"/"}).catch(() => {}));
    }
  })();
  
