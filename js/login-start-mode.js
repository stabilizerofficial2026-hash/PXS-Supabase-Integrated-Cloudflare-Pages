(function () {
  try {
    if (new URLSearchParams(location.search).get("mode") !== "register") return;
    var tab = document.querySelector('[data-auth-mode="register"][role="tab"]');
    if (tab) tab.click();
  } catch (_) {}
})();
