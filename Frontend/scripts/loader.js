/* Loader: the page is built from small HTML pieces (components, layouts, pages).
   1. every <div data-include="path.html"> is replaced by that file (nested includes work)
   2. then the app scripts start, one after another, in the right order. */
(async () => {
  const SCRIPTS = [
    'core', 'api', 'cache-data/offline', 'modal', 'toast', 'screens', 'views-common', 'views-home', 'views-story',
    'views-memories', 'views-plan', 'views-letters', 'views-final',
    'router', 'palettes', 'theme', 'player', 'views-music', 'views-settings', 'views-notes', 'login', 'pattern', 'motion', 'boot'
  ];
  async function expand(root) {
    for (let guard = 0; guard < 6; guard++) {
      const slots = [...root.querySelectorAll('[data-include]')];
      if (!slots.length) return;
      await Promise.all(slots.map(async slot => {
        const res = await fetch(slot.dataset.include);
        if (!res.ok) throw new Error('Could not load ' + slot.dataset.include);
        const tpl = document.createElement('template');
        tpl.innerHTML = await res.text();
        slot.replaceWith(tpl.content);
      }));
    }
  }
  function load(name) {
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = (name.includes('/') ? '' : 'scripts/') + name + '.js'; s.async = false;
      s.onload = ok; s.onerror = () => fail(new Error('Could not load ' + name + '.js'));
      document.body.append(s);
    });
  }
  try {
    await expand(document.body);
    for (const n of SCRIPTS) await load(n);
  } catch (e) {
    document.body.insertAdjacentHTML('beforeend', '<p style="padding:40px;text-align:center">' + e.message + '</p>');
  }
})();
