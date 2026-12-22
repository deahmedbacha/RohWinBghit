// Applied before the first paint; a separate file so that the CSP can refuse inline scripts
(function() {
  try {
    var localTheme = localStorage.getItem('theme-storage');
    var theme = 'light';
    if (localTheme) {
      var parsed = JSON.parse(localTheme);
      if (parsed && parsed.state && parsed.state.theme) {
        theme = parsed.state.theme;
      }
    }
    if (theme === 'system') {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.classList.add(theme);
  } catch (e) {}
})();
