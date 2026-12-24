{
const PAGE = window.SOUS_CHEF_PAGE;
const RECIPE = /*@@RECIPE@@*/;
document.getElementById('src').textContent = RECIPE;
const copyBtn = document.getElementById('copy');
copyBtn.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(RECIPE); copyBtn.textContent = PAGE.copied; }
  catch (e) { copyBtn.textContent = PAGE.copyFail; }
  setTimeout(() => { copyBtn.textContent = PAGE.copy; }, 1800);
});

/* --- Mínimo de la API de Obsidian para que el plugin real funcione dentro del teléfono --- */
const P = HTMLElement.prototype;
P.createEl = function (tag, o) { o = o || {}; const e = document.createElement(tag); if (o.cls) e.className = o.cls; if (o.text != null) e.textContent = o.text; if (o.href) e.href = o.href; if (o.attr) for (const k in o.attr) e.setAttribute(k, o.attr[k]); this.appendChild(e); return e; };
P.createDiv = function (o) { return this.createEl('div', typeof o === 'string' ? { cls: o } : (o || {})); };
P.createSpan = function (o) { return this.createEl('span', typeof o === 'string' ? { cls: o } : (o || {})); };
P.empty = function () { while (this.firstChild) this.removeChild(this.firstChild); };
P.addClass = function (c) { this.classList.add(c); };
P.removeClass = function (c) { this.classList.remove(c); };
P.toggleClass = function (c, v) { this.classList.toggle(c, !!v); };
P.setText = function (t) { this.textContent = t; };
P.setAttr = function (k, v) { this.setAttribute(k, v); };
const ICONS = { list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>', moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', 'arrow-down': '<path d="M12 5v14M19 12l-7 7-7-7"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
function renderMd(md, el) {
  const out = []; let list = null;
  for (const line of md.split('\n')) {
    const li = line.match(/^\s*-\s+(.*)$/);
    if (li) { if (!list) { list = []; } list.push('<li>' + inline(li[1]) + '</li>'); continue; }
    if (list) { out.push('<ul>' + list.join('') + '</ul>'); list = null; }
    if (line.trim()) out.push('<p>' + inline(line) + '</p>');
  }
  if (list) out.push('<ul>' + list.join('') + '</ul>');
  el.innerHTML = out.join('');
}
class TFile { constructor(p) { this.path = p; this.basename = p.split('/').pop().replace(/\.md$/, ''); this.extension = 'md'; } }
const toastEl = document.getElementById('toast');
let toastTimer = null;
const app = {
  scope: {},
  vault: { getAbstractFileByPath: (p) => new TFile(p), cachedRead: async () => RECIPE, on: () => ({}) },
  metadataCache: { getFileCache: () => ({ frontmatter: PAGE.frontmatter }) },
  workspace: { on: () => ({}), onLayoutReady() {}, getLeavesOfType: () => [], getLeaf: () => ({ openFile() {} }) },
};
const obsidian = {
  TFile,
  getLanguage: () => PAGE.lang,
  Plugin: class { constructor() { this.app = app; } registerView(t, f) { this.factory = f; } addRibbonIcon() {} addCommand() {} registerEvent() {} registerDomEvent(el, e, f) { el.addEventListener(e, f); } },
  ItemView: class {
    constructor(leaf) { this.leaf = leaf; this.app = app; this.containerEl = document.createElement('div'); this.containerEl.className = 'workspace-leaf-content'; this.containerEl.dataset.type = 'sous-chef'; this.contentEl = this.containerEl.createDiv('view-content'); }
    register() {} registerEvent() {} registerDomEvent(el, e, f, o) { el.addEventListener(e, f, o); } setState() {}
  },
  Component: class { load() {} unload() {} },
  Scope: class { register() {} },
  Modal: class {},
  Notice: class { constructor(m) { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 3500); } },
  MarkdownRenderer: { render(a, md, el) { renderMd(md, el); } },
  setIcon(el, n) { el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[n] || '') + '</svg>'; },
};
const module = { exports: {} };
(function (module, exports, require) {
/*@@MAIN@@*/
})(module, module.exports, () => obsidian);

/* --- Arranque de la demo --- */
const plugin = new module.exports.default();
plugin.onload();
plugin.awake = { mode: 'wakelock', listeners: new Set(), retain() {}, release() {}, acquire() {}, stop() {}, onVisibilityChange() {} };
const tm = plugin.timers;
const realStart = tm.start.bind(tm);
const realAdd = tm.add.bind(tm);
tm.start = (o) => realStart(Object.assign({}, o, { seconds: Math.max(3, Math.round(o.seconds / 60)) }));
tm.add = (t, s) => realAdd(t, Math.max(2, Math.round(s / 60)));
setInterval(() => { // en la demo la alarma se para sola a los 8 s.
  const now = Date.now();
  for (const t of tm.timers.slice()) {
    if (!t.done) { t.doneAt = null; continue; }
    if (!t.doneAt) t.doneAt = now;
    else if (now - t.doneAt > 8000) tm.remove(t);
  }
}, 1000);
const leafHost = document.getElementById('leaf');
let view = null;
async function start() {
  if (view) { await view.onClose(); leafHost.empty(); }
  plugin.positions = {}; plugin.checked = {}; plugin.variants = {}; plugin.recipes = {};
  view = plugin.factory({ detach: start, updateHeader() {} });
  view.fitToScreen = () => {};
  leafHost.appendChild(view.containerEl);
  await view.onOpen();
  view.filePath = PAGE.file;
  await view.loadRecipe();
}
start();
}
