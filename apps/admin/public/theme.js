// The theme put on the page before its first paint: what next-themes does when it renders on a
// server, which the control panel never does. Without it a page opened in the dark theme flashes white
// until React mounts. It reads what next-themes stores (localStorage "theme": light, dark or system,
// system by default) and sets the class and the colour scheme next-themes would set.
(function () {
  var stored = null;
  try {
    stored = window.localStorage.getItem('theme');
  } catch (refused) {
    stored = null;
  }
  var system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  var theme = stored === 'light' || stored === 'dark' ? stored : system;
  document.documentElement.classList.add(theme);
  document.documentElement.style.colorScheme = theme;
})();
