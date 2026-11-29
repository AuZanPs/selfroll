// Paint the saved (or system) light/dark mode before the app loads, so a
// dark-mode visitor never sees a white flash. A file, not inline, because
// the CSP allows only same-origin scripts.
(function () {
  try {
    var saved = localStorage.getItem('selfroll-mode');
    var mode =
      saved === 'light' || saved === 'dark'
        ? saved
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    document.documentElement.setAttribute('data-mode', mode);
  } catch (e) {
    /* storage blocked: the stylesheet falls back to the system scheme */
  }
})();
