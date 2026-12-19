/**
 * Shared PWA application shell:
 * hash routing with cleanup hooks, dark/light theme toggle, keyboard navigation,
 * offline service worker registration with update banner, and persistent storage request.
 */
import { h } from './ui.js';

/**
 * Mount the app shell.
 * @param {{
 *   brand: string,
 *   subtitle: string,
 *   nav: Array<{ id: string, label: string, short?: string }>,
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
      themeBtn.textContent = theme === 'light' ? 'Hell' : (theme === 'dark' ? 'Dunkel' : 'Auto');
      themeBtn.setAttribute('aria-label', `Farbschema wechseln (aktuell: ${themeBtn.textContent})`);
    }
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
        h('div', { class: 'brand-title' }, config.brand),
        h('small', {}, config.subtitle)
      ),
      ...config.nav.map(item =>
        h('a', { href: `#${item.id}`, dataset: { r: item.id }, title: item.label },
          h('span', { class: 'nav-full' }, item.label),
          h('span', { class: 'nav-short' }, item.short || item.label)
        )
      ),
      h('div', { class: 'nav-foot' }, themeBtn)
    );
  }

  applyTheme(config.store?.getTheme?.() || 'auto');

  function setPage(...kids) {
    mainEl.replaceChildren(...kids.flat(Infinity).filter(x => x != null && x !== false));
    window.scrollTo(0, 0);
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
        a.classList.toggle('on', a.dataset.r === (config.parents?.[routeId] || routeId));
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
        }, 'Neue Version verfügbar — tippen zum Neuladen');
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
