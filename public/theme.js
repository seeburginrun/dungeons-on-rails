// Runs before the page is drawn, so a dark screen never flashes white. The choice stays in this browser.
{
  const night = matchMedia('(prefers-color-scheme: dark)'), root = document.documentElement;
  const apply = () => {
    const own = localStorage.getItem('dor.theme'), dark = own ? own === 'dark' : night.matches;
    root.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#241a14' : '#efe3cb');
  };
  apply();
  night.addEventListener('change', apply);
  addEventListener('storage', apply);
  addEventListener('dor-theme', apply);
}
