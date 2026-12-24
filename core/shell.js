/**
 * Shared PWA application shell:
 * hash routing with cleanup hooks, dark/light theme toggle, keyboard navigation,
 * offline service worker registration with update banner, and persistent storage request.
 */
import { h } from './ui.js';
import { icon } from './icons.js';

const NAV_ICON = { home: 'home', errors: 'target', basics: 'basics', quiz: 'bolt', cards: 'cards', mock: 'exam', proto: 'archive', sheet: 'sheet', cheat: 'sheet', help: 'help' };

/**
 * Mount the app shell.
 * @param {{
 *   brand: string,
 *   subtitle: string,
 *   nav: Array<{ id: string, label: string, short?: string, icon?: string }>,
 *   routes: Record<string, (param?: string) => (void | (() => void))>,
 *   store?: { getTheme: () => string, setSetting: (k: string, v: any) => void },
 *   swPath?: string,
 * }} config
 */
export function createShell(config) {
  const navEl = document.getElementById('nav');
  const mainEl = document.getElementById('app');
  let activeCleanup = null;

  function applyTheme(theme) {
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.dataset.theme = theme;
    } else {
      delete document.documentElement.dataset.theme;
    }
    if (themeBtn) {
      const [name, pic] = theme === 'light' ? ['Hell', 'sun'] : theme === 'dark' ? ['Dunkel', 'moon'] : ['Auto', 'auto'];
      themeBtn.replaceChildren(icon(pic, 22), name);
      themeBtn.setAttribute('aria-label', `Farbschema wechseln (aktuell: ${name})`);
    }
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  }

  function cycleTheme() {
    const order = ['auto', 'dark', 'light'];
    const cur = config.store?.getTheme?.() || document.documentElement.dataset.theme || 'auto';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    config.store?.setSetting?.('theme', next);
    applyTheme(next);
  }

  const themeBtn = h('button', { class: 'btn sm ghost theme-btn', type: 'button', onclick: cycleTheme }, 'Auto');

  if (navEl) {
    navEl.replaceChildren(
      h('div', { class: 'brand' },
        h('a', { href: '../', title: 'Alle Fächer' }, h('span', { class: 'mark all' }, icon('grid', 25)), 'Alle Fächer')
      ),
      ...config.nav.map(item =>
        h('a', { href: `#${item.id}`, dataset: { r: item.id }, title: item.label },
          h('span', { class: 'nav-ic' }, icon(item.icon || NAV_ICON[item.id] || 'info', 23)),
          h('span', { class: 'nav-full' }, item.label),
          h('span', { class: 'nav-short' }, item.short || item.label)
        )
      ),
      h('div', { class: 'nav-foot' }, themeBtn)
    );
  }

  applyTheme(config.store?.getTheme?.() || 'auto');

  /** Height of the top bar, so a focus screen fills exactly the rest of the page. */
  function measure() {
    const top = mainEl.querySelector('.fx-top');
    if (top) document.body.style.setProperty('--fx', `${top.offsetHeight + parseFloat(getComputedStyle(top).marginBottom)}px`);
  }
  window.addEventListener('resize', measure);

  function setPage(...kids) {
    mainEl.replaceChildren(...kids.flat(Infinity).filter(x => x != null && x !== false));
    document.body.classList.toggle('focus', Boolean(mainEl.querySelector('.fx-top')));
    measure();
    window.scrollTo(0, 0);
    if (mainEl.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) for (const el of mainEl.children) if (!el.classList.contains('fx-top')) el.animate([{ opacity: 0.25, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 170, easing: 'ease-out' });
  }

  function registerCleanup(fn) {
    activeCleanup = typeof fn === 'function' ? fn : null;
  }

  function navigate(hash) {
    const target = hash.startsWith('#') ? hash : '#' + hash;
    if (location.hash === target) renderRoute();
    else location.hash = target;
  }

  function renderRoute() {
    if (activeCleanup) {
      try { activeCleanup(); } catch { /* ignore */ }
      activeCleanup = null;
    }
    const raw = (location.hash || '#home').slice(1);
    const [routeId, ...rest] = raw.split('/');
    const param = rest.join('/') || null;

    if (navEl) {
      navEl.querySelectorAll('a[data-r]').forEach(a => {
        const on = a.dataset.r === (config.parents?.[routeId] || routeId);
        a.classList.toggle('on', on);
        if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    }

    const handler = config.routes[routeId] || config.routes.home;
    const maybeCleanup = handler ? handler(param) : null;
    if (typeof maybeCleanup === 'function') activeCleanup = maybeCleanup;
  }

  window.addEventListener('hashchange', renderRoute);

  // Keyboard shortcuts: Alt+1..9 switches tabs; Escape blurs focused input
  window.addEventListener('keydown', e => {
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < config.nav.length) {
        e.preventDefault();
        navigate(config.nav[idx].id);
      }
    }
  });

  // Service worker (network-first, versioned cache) + update banner
  if ('serviceWorker' in navigator && config.swPath !== false) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.register(config.swPath || 'sw.js', { scope: './' }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) {
        const banner = h('button', {
          class: 'btn primary update-banner',
          type: 'button',
          onclick: () => location.reload(),
        }, 'Neue Version ist da. Tippen zum Laden');
        document.body.append(banner);
      }
    });
  }

  // Ask browser for persistent storage on iPad Safari
  if (navigator.storage?.persist) {
    navigator.storage.persist().catch(() => {});
  }

  return {
    mainEl,
    setPage,
    navigate,
    registerCleanup,
    renderRoute,
    applyTheme,
    cycleTheme,
  };
}
