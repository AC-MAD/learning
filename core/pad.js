/**
 * Handwriting / sketch canvas using Pointer Events (Apple Pencil, touch, mouse).
 * Supports undo, clear, DPR scaling, responsive resize, and PNG dataURL export.
 */
import { h } from './ui.js';

/**
 * Create a handwriting pad widget.
 * @param {{height?: number, label?: string, collapsed?: boolean}} opts
 */
export function createPad(opts = {}) {
  const { height = 220, label = 'Skizze / Rechenblatt (Stift oder Finger)', collapsed = false } = opts;
  const strokes = [];
  let activeStroke = null;
  let penColor = 'auto';
  let penWidth = 2.4;

  const canvas = h('canvas', { class: 'pad-canvas', height: String(height), 'aria-label': label });
  const ctx = canvas.getContext('2d');

  function resolvedColor() {
    if (penColor !== 'auto') return penColor;
    const isLight = document.documentElement.dataset.theme === 'light' ||
      (document.documentElement.dataset.theme !== 'dark' && window.matchMedia?.('(prefers-color-scheme: light)').matches);
    return isLight ? '#1f2328' : '#e6edf3';
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect.width || 600));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = height * dpr;
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  function drawGrid(w) {
    const isLight = document.documentElement.dataset.theme === 'light' ||
      (document.documentElement.dataset.theme !== 'dark' && window.matchMedia?.('(prefers-color-scheme: light)').matches);
    ctx.save();
    ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    const step = 24;
    for (let x = step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = step; y < height; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.restore();
  }

  function redraw() {
    const w = canvas.clientWidth || 600;
    ctx.clearRect(0, 0, w, height);
    drawGrid(w);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const col = resolvedColor();
    for (const st of strokes) {
      if (!st.pts.length) continue;
      ctx.strokeStyle = st.color === 'auto' ? col : st.color;
      if (st.pts.length === 1) {
        const p = st.pts[0];
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, (st.w * (p.p || 0.5)) / 1.5), 0, Math.PI * 2); ctx.fill();
        continue;
      }
      for (let i = 1; i < st.pts.length; i++) {
        const a = st.pts[i - 1];
        const b = st.pts[i];
        ctx.lineWidth = Math.max(1.2, st.w * (0.6 + (b.p || 0.5) * 0.8));
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  function pointFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pressure > 0 ? e.pressure : 0.5 };
  }

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    activeStroke = { color: penColor, w: penWidth, pts: [pointFromEvent(e)] };
    strokes.push(activeStroke);
    redraw();
  });

  canvas.addEventListener('pointermove', e => {
    if (!activeStroke) return;
    e.preventDefault();
    activeStroke.pts.push(pointFromEvent(e));
    redraw();
  });

  const endStroke = () => { activeStroke = null; };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);

  const undoBtn = h('button', {
    class: 'btn sm', type: 'button',
    onclick: () => { strokes.pop(); redraw(); },
  }, 'Rückgängig');
  const clearBtn = h('button', {
    class: 'btn sm', type: 'button',
    onclick: () => { strokes.length = 0; redraw(); },
  }, 'Leeren');

  const colorBtns = [
    ['auto', 'Stift'],
    ['#0969da', 'Blau'],
    ['#cf222e', 'Rot'],
  ].map(([c, lbl]) => h('button', {
    class: 'btn sm' + (c === 'auto' ? ' sel' : ''), type: 'button',
    onclick: e => {
      penColor = c;
      colorBtns.forEach(b => b.classList.remove('sel'));
      e.currentTarget.classList.add('sel');
    },
  }, lbl));

  const body = h('div', { class: 'pad-body' },
    h('div', { class: 'pad-bar' },
      h('span', { class: 'hint' }, label),
      h('div', { class: 'pad-tools' }, ...colorBtns, undoBtn, clearBtn)
    ),
    canvas
  );

  const el = collapsed
    ? h('details', { class: 'pad-details', ontoggle: e => { if (e.currentTarget.open) requestAnimationFrame(resize); } },
        h('summary', {}, 'Skizzenfeld öffnen (Apple Pencil / Finger)'),
        body
      )
    : h('div', { class: 'pad-wrap' }, body);

  requestAnimationFrame(resize);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (canvas.offsetParent !== null) resize(); }) : null;
  if (ro) ro.observe(body);

  return {
    el,
    clear() { strokes.length = 0; redraw(); },
    undo() { strokes.pop(); redraw(); },
    hasInk() { return strokes.length > 0; },
    /** Drawing as plain data, so a running mock exam survives a reload. */
    data() { return strokes.map(s => ({ ...s, pts: s.pts.map(p => ({ x: Math.round(p.x), y: Math.round(p.y), p: Math.round(p.p * 10) / 10 })) })); },
    load(list) { strokes.length = 0; strokes.push(...(list || [])); redraw(); },
    toDataUrl() { return canvas.toDataURL('image/png'); },
    destroy() { if (ro) ro.disconnect(); },
  };
}
