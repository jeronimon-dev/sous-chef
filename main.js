'use strict';
/*
 * Sous Chef — plugin de Obsidian para cocinar paso a paso.
 * JavaScript plano, sin compilación: se edita directamente este fichero.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, MarkdownRenderer, Modal, Notice, Component, Scope, TFile } = obsidian;
const normalizePath = obsidian.normalizePath || ((p) => p);

const VIEW_TYPE = 'sous-chef';
const MIN_TIMER_SECONDS = 20; // Por debajo de esto no se ofrece temporizador (ej. «10 s. / vel. 9»)
const RECIPE_FOLDER = 'Recetas/';
const headerActions = new WeakMap(); // vista de nota → botón del gorro
const RECIPE_TYPES = ['principal', 'postre', 'sopa', 'bebida', 'salsa', 'desayuno', 'dulce', 'conserva', 'guarnición'];

// Vídeo negro de 2 s. en bucle: plan B para mantener la pantalla encendida si no hay Wake Lock.
const NOSLEEP_MP4 = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMqbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlV0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAHNbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABeG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAThzdGJsAAAAuHN0c2QAAAAAAAAAAQAAAKhhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFExhdmM2My4xLjEwMiBsaWJ4MjY0AAAAAAAAAAAAAAAAGP//AAAALmF2Y0MBQsAK/+EAFmdCwArZHsBEAAADAAQAAAMACDxImSABAAVoy4PLIAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAApAAAAAAAAAABhzdHRzAAAAAAAAAAEAAAACAABAAAAAABRzdHNzAAAAAAAAAAEAAAABAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAACAAAAAQAAABxzdHN6AAAAAAAAAAAAAAACAAAChgAAAAoAAAAUc3RjbwAAAAAAAAABAAADWgAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjMuMS4xMDIAAAAIZnJlZQAAAphtZGF0AAACcAYF//9s3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NSByMzIyMiBiMzU2MDVhIC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyNSAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3JnL3gyNjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTAgcmVmPTMgZGVibG9jaz0xOjA6MCBhbmFseXNlPTB4MToweDExMSBtZT1oZXggc3VibWU9NyBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MSA4eDhkY3Q9MCBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0wIHdlaWdodHA9MCBrZXlpbnQ9MjUwIGtleWludF9taW49MSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTQwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAAA5liIQFv///D0UAAU9/gAAAAAZBmjgK+oA=';

/** Plantilla de receta. Mínimo obligatorio: # Ingredientes y # Preparación con listas. # Notas es opcional. */
const RECIPE_TEMPLATE = `---
tags:
  - receta/
comensales:
---

# Ingredientes
- 

# Preparación
- 

# Notas
`;

/** Secciones que faltan para que una nota se pueda cocinar (vacío = todo bien). */
function missingSections(recipe) {
	const missing = [];
	if (!recipe.found.has('ingredients') || !recipe.ingredients.length) missing.push('Ingredientes');
	if (!recipe.found.has('steps') || !recipe.steps.length) missing.push('Preparación');
	return missing;
}

/* ------------------------------------------------------------------ */
/* Parser                                                              */
/* ------------------------------------------------------------------ */

const DURATION_RE = /(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?\s*(horas?|h|minutos?|min|segundos?|seg|s)\b\.?/gi;
const UNIT_SECONDS = { h: 3600, m: 60, s: 1 };

function toNumber(s) {
	return parseFloat(String(s).replace(',', '.'));
}

/** «35-40 min.», «1 h. 30 min.», «10 s.» → { min, max, text } en segundos. Todo el texto debe ser un tiempo. */
function parseDuration(str) {
	const text = String(str).trim();
	let min = 0;
	let max = 0;
	let found = false;
	const rest = text.replace(DURATION_RE, (m, a, b, unit) => {
		const k = UNIT_SECONDS[unit[0].toLowerCase()];
		const x = toNumber(a);
		const y = b ? toNumber(b) : x;
		min += Math.min(x, y) * k;
		max += Math.max(x, y) * k;
		found = true;
		return ' ';
	});
	if (!found || /[^\s,y]/i.test(rest)) return null;
	return { min: Math.round(min), max: Math.round(max), text };
}

/** Temporizadores de un paso: tiempos en negrita (**35 min.**) y notación Thermomix ((10 min. / vel. 1 / Varoma)). */
function findTimers(text) {
	const timers = [];
	const seen = new Set();
	const add = (d, source) => {
		if (!d || d.min < MIN_TIMER_SECONDS) return;
		const key = d.text.replace(/\s+/g, ' ');
		if (seen.has(key)) return;
		seen.add(key);
		timers.push(Object.assign({ key, source }, d));
	};
	let m;
	const boldRe = /\*\*([^*]+?)\*\*/g;
	while ((m = boldRe.exec(text))) add(parseDuration(m[1]), 'negrita');
	const tmRe = /\(([^()]*\/\s*vel[^()]*)\)/gi;
	while ((m = tmRe.exec(text))) add(parseDuration(m[1].split('/')[0]), 'thermomix');
	return timers;
}

function normalize(s) {
	return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

const SECTION_ALIASES = {
	ingredientes: 'ingredients', ingredients: 'ingredients',
	preparacion: 'steps', elaboracion: 'steps', instrucciones: 'steps', pasos: 'steps',
	instructions: 'steps', method: 'steps', directions: 'steps',
	notas: 'notes', notes: 'notes',
};

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;
const LIST_RE = /^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/;
const HEADING_RE = /^(#{1,6})\s+(.*?)\s*#*\s*$/;

function stripFrontmatter(md) {
	const m = md.match(FRONTMATTER_RE);
	return m ? md.slice(m[0].length) : md;
}

/** Divide el cuerpo en secciones de nivel 1 (# Ingredientes, # Preparación, # Notas). */
function splitSections(body) {
	const sections = { ingredients: [], steps: [], notes: [] };
	const found = new Set();
	let current = null;
	let inFence = false;
	for (const line of body.split(/\r?\n/)) {
		if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
		const h = !inFence && line.match(HEADING_RE);
		if (h && h[1].length === 1) {
			current = SECTION_ALIASES[normalize(h[2])] || null;
			if (current) found.add(current);
			continue;
		}
		if (current) sections[current].push(line);
	}
	return { sections, found };
}

function parseIngredients(lines) {
	const groups = [];
	let group = null;
	const ensure = () => {
		if (!group) { group = { title: '', items: [] }; groups.push(group); }
		return group;
	};
	for (const line of lines) {
		if (!line.trim()) continue;
		const h = line.match(HEADING_RE);
		if (h) { group = { title: h[2], items: [] }; groups.push(group); continue; }
		const li = line.match(LIST_RE);
		if (li) { if (li[2].trim()) ensure().items.push(li[2]); continue; }
		if (/^\s*[-*+]\s*$/.test(line)) continue; // punto vacío de la plantilla
		const t = line.trim();
		if (t.endsWith(':')) { group = { title: t.slice(0, -1), items: [] }; groups.push(group); }
		else ensure().items.push(t);
	}
	return groups.filter((g) => g.items.length);
}

function parseSteps(lines) {
	const steps = [];
	let group = '';
	let current = null;
	const hasList = lines.some((l) => LIST_RE.test(l) || /^\s*[-*+]\s*$/.test(l));
	if (!hasList) {
		// Sin lista: cada párrafo es un paso.
		let buf = [];
		const flush = () => { if (buf.length) steps.push({ text: buf.join('\n'), group }); buf = []; };
		for (const line of lines) {
			const h = line.match(HEADING_RE);
			if (h) { flush(); group = h[2]; continue; }
			if (!line.trim()) flush(); else buf.push(line.trim());
		}
		flush();
	} else {
		for (const line of lines) {
			const h = line.match(HEADING_RE);
			if (h) { group = h[2]; current = null; continue; }
			const li = line.match(LIST_RE);
			if (/^\s*[-*+]\s*$/.test(line)) { current = null; continue; } // punto vacío de la plantilla
			if (li && li[1].replace(/\t/g, '    ').length < 2) {
				if (!li[2].trim()) { current = null; continue; }
				current = { text: li[2], group };
				steps.push(current);
			} else if (line.trim() && current) {
				current.text += '\n' + line.replace(/^\s{2,}|\t/, '');
			} else if (line.trim() && !current) {
				current = { text: line.trim(), group };
				steps.push(current);
			}
		}
	}
	return steps.map((s, i) => Object.assign(s, { n: i + 1, timers: findTimers(s.text) }));
}

function parseRecipe(md) {
	const { sections, found } = splitSections(stripFrontmatter(md));
	return {
		ingredients: parseIngredients(sections.ingredients),
		steps: parseSteps(sections.steps),
		notes: sections.notes.join('\n').trim(),
		found,
	};
}

/* ------------------------------------------------------------------ */
/* Revisión de formato                                                 */
/* ------------------------------------------------------------------ */

function getTags(fm) {
	if (!fm || fm.tags == null) return [];
	const raw = Array.isArray(fm.tags) ? fm.tags : String(fm.tags).split(/[,\s]+/);
	return raw.filter(Boolean).map((t) => String(t).replace(/^#/, ''));
}

const LOOSE_TIME_RE = /\b\d+(?:[.,]\d+)?(?:\s*-\s*\d+(?:[.,]\d+)?)?\s*(?:minutos?\b|min\b\.?|horas?\b|h\.|segundos?\b|seg\b\.?)/i;

/** Devuelve una lista de problemas de formato. `fm` es el frontmatter ya parseado (o null). */
function lintRecipe(md, fm) {
	const issues = [];
	if (getTags(fm).includes('referencia')) return issues; // notas de referencia: no son recetas
	if (!FRONTMATTER_RE.test(md)) issues.push('No tiene frontmatter (tags y comensales).');
	const tags = getTags(fm);
	const typeTags = tags.filter((t) => t.startsWith('receta/'));
	if (!typeTags.length) issues.push('Falta el tag de tipo (receta/principal, receta/postre…).');
	for (const t of typeTags) {
		const type = t.slice('receta/'.length);
		if (!RECIPE_TYPES.includes(type)) issues.push(`Tipo de receta desconocido: «${t}».`);
	}
	if (!fm || fm.comensales == null || String(fm.comensales).trim() === '') issues.push('Falta el número de comensales.');

	const body = stripFrontmatter(md);
	const { sections, found } = splitSections(body);
	if (!found.has('ingredients')) issues.push('Falta la sección «# Ingredientes» (obligatoria).');
	else if (!parseIngredients(sections.ingredients).length) issues.push('La sección «# Ingredientes» está vacía.');
	if (!found.has('steps')) issues.push('Falta la sección «# Preparación» (obligatoria).');
	else if (!parseSteps(sections.steps).length) issues.push('La sección «# Preparación» está vacía.');

	// Saltos de línea alrededor de los headings
	const lines = body.split(/\r?\n/);
	const firstContent = lines.findIndex((l) => l.trim());
	lines.forEach((line, i) => {
		if (!HEADING_RE.test(line)) return;
		if (i > firstContent && lines[i - 1].trim() !== '' && !HEADING_RE.test(lines[i - 1])) issues.push(`Falta una línea en blanco antes de «${line.trim()}».`);
		if (i + 1 < lines.length && lines[i + 1].trim() === '' && lines.slice(i + 1).some((l) => l.trim()))
			issues.push(`Sobra la línea en blanco después de «${line.trim()}».`);
	});

	// Pasos
	const steps = parseSteps(sections.steps);
	steps.forEach((s) => {
		const tm = s.text.match(/\(([^()]*\/\s*vel[^()]*)\)/gi) || [];
		for (const t of tm) {
			if (/\b0\s*º\s*C/i.test(t)) issues.push(`Paso ${s.n}: usar «N/A» en vez de «0 ºC» en ${t}.`);
			if (t.split('/').length < 3) issues.push(`Paso ${s.n}: notación Thermomix incompleta ${t} (tiempo / velocidad / temperatura).`);
		}
		const clean = s.text.replace(/\*\*[^*]+?\*\*/g, '').replace(/\([^()]*\/\s*vel[^()]*\)/gi, '');
		const loose = clean.match(LOOSE_TIME_RE);
		if (loose) issues.push(`Paso ${s.n}: «${loose[0].trim()}» no está en negrita, así que no tendrá temporizador.`);
	});
	return issues;
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function formatClock(ms) {
	const total = Math.max(0, Math.ceil(ms / 1000));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	const pad = (n) => String(n).padStart(2, '0');
	return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function formatShort(seconds) {
	if (seconds % 3600 === 0) return `${seconds / 3600} h.`;
	if (seconds >= 3600) return `${Math.floor(seconds / 3600)} h. ${Math.round((seconds % 3600) / 60)} min.`;
	if (seconds % 60 === 0) return `${seconds / 60} min.`;
	return seconds < 60 ? `${seconds} s.` : `${Math.floor(seconds / 60)} min. ${seconds % 60} s.`;
}

/** Valor dinámico vía variable CSS (las normas de Obsidian piden no escribir estilos en línea). */
function setCssVar(el, name, value) {
	if (typeof el.setCssProps === 'function') el.setCssProps({ [name]: value });
	else el.style.setProperty(name, value);
}

function plainText(md) {
	return md.replace(/!\[\[[^\]]*\]\]/g, '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2')
		.replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
}

/** Pitido de alarma como WAV (un <audio> suena aunque el iPhone esté en silencio, Web Audio no). */
function makeBeepUrl() {
	const rate = 22050;
	const tones = [[0, 0.16], [0.24, 0.4], [0.48, 0.64]];
	const length = Math.floor(rate * 1.0);
	const data = new Int16Array(length);
	for (const [a, b] of tones) {
		for (let i = Math.floor(a * rate); i < Math.floor(b * rate); i++) {
			const t = i / rate - a;
			const env = Math.min(1, t * 80, (b - a - t) * 80);
			data[i] = Math.round(Math.sin(2 * Math.PI * 1046.5 * t) * 0.6 * env * 32767);
		}
	}
	const buf = new ArrayBuffer(44 + data.length * 2);
	const v = new DataView(buf);
	const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
	str(0, 'RIFF'); v.setUint32(4, 36 + data.length * 2, true); str(8, 'WAVE');
	str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
	v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
	str(36, 'data'); v.setUint32(40, data.length * 2, true);
	new Int16Array(buf, 44).set(data);
	return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/* ------------------------------------------------------------------ */
/* Pantalla encendida                                                  */
/* ------------------------------------------------------------------ */

class KeepAwake {
	constructor() {
		this.count = 0;
		this.sentinel = null;
		this.video = null;
		this.mode = 'off'; // 'wakelock' | 'video' | 'off'
		this.listeners = new Set();
	}
	/** El plugin lo llama desde un registerDomEvent(document, 'visibilitychange'). */
	onVisibilityChange() {
		if (document.visibilityState === 'visible' && this.count > 0) this.acquire();
	}
	emit() { this.listeners.forEach((fn) => fn(this.mode)); }
	retain() {
		this.count++;
		if (this.count === 1) this.acquire();
	}
	release() {
		this.count = Math.max(0, this.count - 1);
		if (this.count === 0) this.stop();
	}
	async acquire() {
		if (this.count === 0) return;
		if (this.sentinel && !this.sentinel.released) return;
		try {
			if (navigator.wakeLock && navigator.wakeLock.request) {
				const s = await navigator.wakeLock.request('screen');
				if (this.count === 0) { s.release(); return; }
				this.sentinel = s;
				this.mode = 'wakelock';
				this.stopVideo();
				s.addEventListener('release', () => {
					if (this.sentinel === s) this.sentinel = null;
					if (this.mode === 'wakelock') { this.mode = 'off'; this.emit(); }
				});
				this.emit();
				return;
			}
		} catch (e) {
			// Sin Wake Lock (o denegado): plan B con el vídeo.
		}
		await this.startVideo();
	}
	async startVideo() {
		if (!this.video) {
			const v = document.createElement('video');
			v.setAttribute('playsinline', '');
			v.setAttribute('muted', '');
			v.muted = true;
			v.loop = true;
			v.src = NOSLEEP_MP4;
			v.className = 'sous-chef-nosleep';
			document.body.appendChild(v);
			this.video = v;
		}
		try {
			await this.video.play();
			this.mode = 'video';
		} catch (e) {
			this.mode = 'off';
		}
		this.emit();
	}
	stopVideo() {
		if (this.video) { this.video.pause(); this.video.remove(); this.video = null; }
	}
	stop() {
		if (this.sentinel) { this.sentinel.release().catch(() => { /* ya liberado */ }); this.sentinel = null; }
		this.stopVideo();
		this.mode = 'off';
		this.emit();
	}
}

/* ------------------------------------------------------------------ */
/* Temporizadores                                                      */
/* ------------------------------------------------------------------ */

class TimerManager {
	constructor() {
		this.timers = [];
		this.listeners = new Set();
		this.seq = 0;
		this.interval = null;
		this.audio = null;
		this.audioUrl = null;
		this.lastBeep = 0;
	}
	subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
	emit() { this.listeners.forEach((fn) => fn()); }

	/** Debe llamarse desde un toque del usuario: iOS solo deja reproducir sonido tras un gesto. */
	async unlockAudio() {
		if (!this.audio) {
			this.audioUrl = makeBeepUrl();
			this.audio = new Audio(this.audioUrl);
			this.audio.preload = 'auto';
		}
		if (this.unlocked) return;
		this.audio.muted = true;
		try {
			await this.audio.play();
			this.audio.pause();
			this.audio.currentTime = 0;
			this.unlocked = true;
		} catch (e) {
			// El sistema no deja reproducir todavía; se reintenta en el siguiente toque.
		}
		this.audio.muted = false;
	}
	beep() {
		if (!this.audio) return;
		this.audio.currentTime = 0;
		this.audio.play().catch(() => { /* sin permiso para sonar: queda el aviso visual */ });
		if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
	}

	start({ key, label, recipe, seconds, extra }) {
		this.unlockAudio();
		const t = {
			id: ++this.seq, key, label, recipe, total: seconds, extra: extra || 0,
			endAt: Date.now() + seconds * 1000, left: seconds * 1000, paused: false, done: false,
		};
		this.timers.push(t);
		this.ensureTick();
		this.emit();
		return t;
	}
	remaining(t) { return t.done ? 0 : t.paused ? t.left : Math.max(0, t.endAt - Date.now()); }
	find(key) { return this.timers.find((t) => t.key === key); }
	toggle(t) {
		if (t.done) return;
		if (t.paused) { t.endAt = Date.now() + t.left; t.paused = false; }
		else { t.left = this.remaining(t); t.paused = true; }
		this.emit();
	}
	add(t, seconds) {
		this.unlockAudio();
		if (t.done) { t.done = false; t.paused = false; t.endAt = Date.now() + seconds * 1000; t.extra = 0; }
		else if (t.paused) t.left += seconds * 1000;
		else t.endAt += seconds * 1000;
		this.ensureTick();
		this.emit();
	}
	remove(t) {
		this.timers = this.timers.filter((x) => x !== t);
		this.emit();
	}
	stopAlarms() {
		this.timers = this.timers.filter((t) => !t.done);
		this.emit();
	}
	ensureTick() {
		if (!this.interval) this.interval = window.setInterval(() => this.tick(), 250);
	}
	tick() {
		const now = Date.now();
		let ringing = false;
		for (const t of this.timers) {
			if (!t.done && !t.paused && t.endAt <= now) {
				t.done = true;
				new Notice(`⏰ ¡Tiempo! ${t.recipe} · ${t.label}`, 8000);
				this.lastBeep = 0;
			}
			if (t.done) ringing = true;
		}
		if (ringing && now - this.lastBeep > 2500) { this.lastBeep = now; this.beep(); }
		if (!this.timers.length) { window.clearInterval(this.interval); this.interval = null; }
		this.emit();
	}
	destroy() {
		if (this.interval) window.clearInterval(this.interval);
		if (this.audioUrl) URL.revokeObjectURL(this.audioUrl);
		this.timers = [];
	}
}

/* ------------------------------------------------------------------ */
/* Vista de cocina                                                     */
/* ------------------------------------------------------------------ */

class CookingView extends ItemView {
	constructor(leaf, plugin) {
		super(leaf);
		this.plugin = plugin;
		this.filePath = null;
		this.title = '';
		this.cards = [];
		this.index = 0;
		this.cardComponent = null;
		this.timerEls = new Map();
		this.navigation = false;
		this.scope = new Scope(this.app.scope);
		this.scope.register([], 'ArrowRight', () => { this.go(1); return false; });
		this.scope.register([], 'ArrowLeft', () => { this.go(-1); return false; });
		this.scope.register([], ' ', () => { this.go(1); return false; });
	}
	getViewType() { return VIEW_TYPE; }
	getDisplayText() { return this.title ? `Cocinando: ${this.title}` : 'Sous Chef'; }
	getIcon() { return 'chef-hat'; }
	getState() { return { file: this.filePath }; }

	async setState(state, result) {
		if (state && state.file && state.file !== this.filePath) {
			this.filePath = state.file;
			await this.loadRecipe(false);
		}
		return super.setState(state, result);
	}

	async onOpen() {
		this.plugin.awake.retain();
		this.offAwake = (() => { const fn = () => this.renderAwake(); this.plugin.awake.listeners.add(fn); return () => this.plugin.awake.listeners.delete(fn); })();
		this.offTimers = this.plugin.timers.subscribe(() => this.renderTimers());
		this.registerEvent(this.app.vault.on('modify', (f) => { if (f.path === this.filePath) this.loadRecipe(true); }));
		this.registerEvent(this.app.vault.on('rename', (f, old) => {
			if (old === this.filePath) { this.filePath = f.path; this.title = f.basename; this.renderHeader(); }
		}));
		const refit = () => window.requestAnimationFrame(() => this.fitToScreen());
		this.registerEvent(this.app.workspace.on('active-leaf-change', refit));
		this.registerEvent(this.app.workspace.on('layout-change', refit));
		this.buildLayout();
		if (this.filePath) await this.loadRecipe(true);
	}

	async onClose() {
		this.plugin.awake.release();
		if (this.offAwake) this.offAwake();
		if (this.offTimers) this.offTimers();
		if (this.cardComponent) this.cardComponent.unload();
	}

	buildLayout() {
		const root = this.contentEl;
		root.empty();
		root.addClass('sous-chef');
		const header = root.createDiv('mc-header');
		this.closeBtn = header.createEl('button', { cls: 'mc-icon-btn', attr: { 'aria-label': 'Salir de Sous Chef' } });
		obsidian.setIcon(this.closeBtn, 'x');
		this.closeBtn.onclick = () => this.leaf.detach();
		const titles = header.createDiv('mc-titles');
		this.titleEl = titles.createDiv('mc-title');
		this.counterEl = titles.createDiv('mc-counter');
		this.awakeBtn = header.createEl('button', { cls: 'mc-icon-btn mc-awake' });
		this.awakeBtn.onclick = () => {
			const a = this.plugin.awake;
			if (a.mode === 'off') a.acquire();
			new Notice(a.mode === 'off'
				? 'No se pudo mantener la pantalla encendida. Toca de nuevo para reintentar.'
				: 'La pantalla se mantendrá encendida.');
		};
		this.progressEl = root.createDiv('mc-progress').createDiv('mc-progress-bar');
		this.timersEl = root.createDiv('mc-timers');
		this.cardEl = root.createDiv('mc-card');
		this.nextEl = root.createDiv('mc-next');
		const nav = root.createDiv('mc-nav');
		this.prevBtn = nav.createEl('button', { cls: 'mc-nav-btn', text: '‹ Anterior' });
		this.nextBtn = nav.createEl('button', { cls: 'mc-nav-btn mod-cta', text: 'Siguiente ›' });
		this.prevBtn.onclick = () => this.go(-1);
		this.nextBtn.onclick = () => this.go(1);
		this.setupSwipe(this.cardEl);
		this.setupSwipe(this.nextEl);
		this.renderAwake();

		const refit = () => window.requestAnimationFrame(() => this.fitToScreen());
		this.registerDomEvent(window, 'resize', refit);
		if (window.visualViewport) this.registerDomEvent(window.visualViewport, 'resize', refit);
		if (window.ResizeObserver) {
			const ro = new ResizeObserver(refit);
			ro.observe(this.containerEl);
			this.register(() => ro.disconnect());
		}
	}

	/**
	 * En iOS la vista puede no tener altura fija y la barra inferior de Obsidian flota encima del contenido:
	 * con una lista larga, los botones acababan debajo de la barra. Limitamos la vista al hueco visible.
	 */
	fitToScreen() {
		const el = this.contentEl;
		if (!el || !el.isConnected) return;
		// Oculta (otra pestaña delante): no tocar nada. Antes se borraba la altura aquí y,
		// al volver a la receta, los botones quedaban otra vez debajo de la barra de Obsidian.
		const box = this.containerEl.getBoundingClientRect();
		if (box.width === 0 || box.height === 0) return;
		const vv = window.visualViewport;
		let bottom = vv ? vv.height + vv.offsetTop : window.innerHeight;
		document.querySelectorAll('.mobile-navbar, .mobile-toolbar').forEach((bar) => {
			const r = bar.getBoundingClientRect();
			if (r.height > 0 && r.top > 0 && r.top < bottom) bottom = r.top;
		});
		const rect = el.getBoundingClientRect();
		if (rect.top < 0 || rect.top >= bottom) return; // desplazada o fuera de pantalla: no tocar
		// Siempre todo el hueco, para que los botones no cambien de sitio entre tarjetas.
		// Si el padre sí tiene altura, el max-height: 100% del CSS manda.
		setCssVar(el, '--sc-view-height', `${Math.max(240, Math.floor(bottom - rect.top))}px`);
	}

	setupSwipe(el) {
		let x0 = null;
		let y0 = null;
		this.registerDomEvent(el, 'touchstart', (e) => {
			if (e.touches.length !== 1) { x0 = null; return; }
			x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
			e.stopPropagation(); // que Obsidian no abra los paneles laterales
		}, { passive: true });
		this.registerDomEvent(el, 'touchmove', (e) => e.stopPropagation(), { passive: true });
		this.registerDomEvent(el, 'touchend', (e) => {
			if (x0 == null) return;
			const t = e.changedTouches[0];
			const dx = t.clientX - x0;
			const dy = t.clientY - y0;
			x0 = null;
			e.stopPropagation();
			if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) this.go(dx < 0 ? 1 : -1);
		});
	}

	async loadRecipe() {
		const file = this.app.vault.getAbstractFileByPath(this.filePath);
		if (!(file instanceof TFile)) return;
		this.file = file;
		this.title = file.basename;
		const md = await this.app.vault.cachedRead(file);
		const recipe = parseRecipe(md);
		const fm = (this.app.metadataCache.getFileCache(file) || {}).frontmatter || {};
		this.recipe = recipe;
		this.cards = [];
		const missing = missingSections(recipe);
		if (missing.length) {
			this.cards.push({ kind: 'invalid', missing });
			this.index = 0;
			if (this.cardEl) this.render();
			return;
		}
		this.cards.push({ kind: 'ingredients', fm });
		recipe.steps.forEach((s) => this.cards.push({ kind: 'step', step: s }));
		this.cards.push({ kind: 'end' });
		const saved = this.plugin.positions[this.filePath];
		this.index = Math.min(saved || 0, this.cards.length - 1);
		if (this.cardEl) this.render();
	}

	go(delta) {
		const i = Math.max(0, Math.min(this.cards.length - 1, this.index + delta));
		if (i === this.index) return;
		this.index = i;
		this.plugin.positions[this.filePath] = i;
		this.render();
		this.cardEl.scrollTop = 0;
	}

	renderHeader() {
		this.titleEl.setText(this.title);
		const steps = this.recipe ? this.recipe.steps.length : 0;
		const card = this.cards[this.index];
		let counter = '';
		if (!card) counter = '';
		else if (card.kind === 'ingredients') counter = 'Ingredientes';
		else if (card.kind === 'step') counter = `Paso ${card.step.n} de ${steps}`;
		else if (card.kind === 'invalid') counter = 'No se puede cocinar todavía';
		else counter = 'Fin';
		this.counterEl.setText(counter);
		const pct = this.cards.length > 1 ? (this.index / (this.cards.length - 1)) * 100 : 100;
		setCssVar(this.progressEl, '--sc-progress', `${pct}%`);
	}

	renderAwake() {
		if (!this.awakeBtn) return;
		const mode = this.plugin.awake.mode;
		obsidian.setIcon(this.awakeBtn, mode === 'off' ? 'moon' : 'sun');
		this.awakeBtn.toggleClass('is-off', mode === 'off');
		this.awakeBtn.setAttr('aria-label', mode === 'off' ? 'Pantalla: puede apagarse' : 'Pantalla: siempre encendida');
	}

	md(text, el) {
		MarkdownRenderer.render(this.app, text, el, this.filePath, this.cardComponent);
	}

	render() {
		this.renderHeader();
		if (this.cardComponent) this.cardComponent.unload();
		this.cardComponent = new Component();
		this.cardComponent.load();
		const el = this.cardEl;
		el.empty();
		const card = this.cards[this.index];
		this.prevBtn.disabled = this.index === 0;
		this.nextBtn.disabled = this.index >= this.cards.length - 1;
		this.nextBtn.setText(card && card.kind === 'ingredients' ? 'Empezar ›' : 'Siguiente ›');
		if (!card) return;

		if (card.kind === 'invalid') this.renderInvalid(el, card);
		else if (card.kind === 'ingredients') this.renderIngredients(el, card);
		else if (card.kind === 'step') this.renderStep(el, card.step);
		else this.renderEnd(el);

		// Vista previa del siguiente paso
		// En los pasos: el siguiente ocupa la mitad inferior, atenuado y con su etiqueta.
		// En ingredientes y en el último paso: una sola línea, para no quitar sitio.
		this.nextEl.empty();
		this.nextEl.removeClass('is-preview');
		this.contentEl.removeClass('has-preview');
		this.nextEl.onclick = null;
		const next = this.cards[this.index + 1];
		if (next && next.kind === 'step' && card.kind === 'step') {
			this.nextEl.addClass('is-preview');
			this.contentEl.addClass('has-preview');
			const label = this.nextEl.createDiv('mc-next-label');
			obsidian.setIcon(label.createSpan('mc-next-icon'), 'arrow-down');
			label.createSpan({ text: `Siguiente · paso ${next.step.n}` });
			this.md(next.step.text, this.nextEl.createDiv('mc-next-text'));
			this.nextEl.onclick = (e) => { if (!e.target.closest('a')) this.go(1); };
		} else if (next && next.kind === 'step') {
			this.nextEl.createSpan({ cls: 'mc-next-label', text: 'Primer paso: ' });
			this.nextEl.createSpan({ text: plainText(next.step.text) });
		} else if (next && next.kind === 'end') {
			this.nextEl.createSpan({ cls: 'mc-next-label', text: 'Último paso' });
		}
		this.renderTimers();
		window.requestAnimationFrame(() => this.fitToScreen());
	}

	renderInvalid(el, card) {
		el.createEl('h2', { cls: 'mc-card-title', text: 'Falta algo en la receta' });
		const list = card.missing.map((m) => `«# ${m}»`).join(' y ');
		el.createDiv({ cls: 'mc-warning', text: `Para cocinarla, la nota necesita la sección ${list}, con una lista debajo.` });
		el.createDiv({ cls: 'mc-meta', text: 'Formato mínimo (las Notas son opcionales):' });
		el.createEl('pre', { cls: 'mc-template', text: RECIPE_TEMPLATE.replace(/^---[\s\S]*?---\n\n/, '').replace('# Notas\n', '# Notas (opcional)\n') });
		const btn = el.createEl('button', { cls: 'mod-cta mc-open-note', text: 'Abrir la nota para completarla' });
		btn.onclick = () => { if (this.file) this.app.workspace.getLeaf(false).openFile(this.file); };
	}

	renderIngredients(el, card) {
		el.createEl('h2', { cls: 'mc-card-title', text: 'Ingredientes' });
		if (card.fm.comensales != null && String(card.fm.comensales).trim() !== '') {
			el.createDiv({ cls: 'mc-meta', text: `Para ${card.fm.comensales} comensales` });
		}
		el.createDiv({ cls: 'mc-hint', text: 'Toca cada ingrediente según lo vayas preparando.' });
		const checked = this.plugin.checked[this.filePath] || (this.plugin.checked[this.filePath] = new Set());
		this.recipe.ingredients.forEach((g, gi) => {
			if (g.title) el.createEl('h3', { cls: 'mc-group', text: g.title });
			const list = el.createDiv('mc-ingredients');
			g.items.forEach((item, ii) => {
				const id = `${gi}:${ii}`;
				const row = list.createDiv('mc-ingredient');
				row.toggleClass('is-checked', checked.has(id));
				const box = row.createDiv('mc-check');
				obsidian.setIcon(box, 'check');
				this.md(item, row.createDiv('mc-ingredient-text'));
				row.onclick = (e) => {
					if (e.target.closest('a')) return;
					if (checked.has(id)) checked.delete(id); else checked.add(id);
					row.toggleClass('is-checked', checked.has(id));
				};
			});
		});
	}

	renderStep(el, step) {
		if (step.group) el.createDiv({ cls: 'mc-group-label', text: step.group });
		el.createDiv({ cls: 'mc-step-number', text: String(step.n) });
		this.md(step.text, el.createDiv('mc-step-text'));
		if (step.timers.length) {
			const box = el.createDiv('mc-step-timers');
			for (const t of step.timers) {
				const key = `${this.filePath}#${step.n}#${t.key}`;
				const btn = box.createEl('button', { cls: 'mc-start-timer' });
				btn.dataset.key = key;
				btn.dataset.text = t.min === t.max ? formatShort(t.min) : `${formatShort(t.min)} (hasta ${formatShort(t.max)})`;
				btn.onclick = () => {
					const running = this.plugin.timers.find(key);
					if (running) return;
					this.plugin.timers.start({
						key,
						label: `Paso ${step.n} · ${t.text}`,
						recipe: this.title,
						seconds: t.min,
						extra: t.max - t.min,
					});
				};
			}
		}
	}

	renderEnd(el) {
		el.createEl('h2', { cls: 'mc-card-title', text: '¡Listo! 🎉' });
		if (this.recipe.notes) {
			el.createEl('h3', { cls: 'mc-group', text: 'Notas' });
			this.md(this.recipe.notes, el.createDiv('mc-notes'));
		}
	}

	/** Barra de temporizadores + estado de los botones de la tarjeta. Se llama cada 250 ms. */
	renderTimers() {
		if (!this.timersEl) return;
		const tm = this.plugin.timers;
		const alive = new Set();
		for (const t of tm.timers) {
			alive.add(t.id);
			const state = t.done ? 'done' : t.paused ? 'paused' : 'running';
			let entry = this.timerEls.get(t.id);
			if (!entry || entry.state !== state || entry.extra !== t.extra) {
				if (entry) entry.el.remove();
				entry = this.buildTimerChip(t, state);
				this.timerEls.set(t.id, entry);
			}
			entry.time.setText(t.done ? '¡Tiempo!' : formatClock(tm.remaining(t)));
		}
		for (const [id, entry] of this.timerEls) {
			if (!alive.has(id)) { entry.el.remove(); this.timerEls.delete(id); }
		}
		// reordenar según la lista
		tm.timers.forEach((t) => this.timersEl.appendChild(this.timerEls.get(t.id).el));
		this.timersEl.toggleClass('is-empty', tm.timers.length === 0);

		this.cardEl.querySelectorAll('.mc-start-timer').forEach((btn) => {
			const t = tm.find(btn.dataset.key);
			btn.toggleClass('is-running', !!t);
			btn.setText(t ? (t.done ? '⏰ ¡Tiempo!' : `⏱ ${formatClock(tm.remaining(t))}${t.paused ? ' (en pausa)' : ''}`) : `⏱ Iniciar ${btn.dataset.text}`);
		});
	}

	buildTimerChip(t, state) {
		const tm = this.plugin.timers;
		const el = this.timersEl.createDiv(`mc-timer is-${state}`);
		const info = el.createDiv('mc-timer-info');
		const time = info.createDiv('mc-timer-time');
		info.createDiv({ cls: 'mc-timer-label', text: t.label });
		const actions = el.createDiv('mc-timer-actions');
		const button = (text, cls, fn) => {
			const b = actions.createEl('button', { cls: `mc-timer-btn ${cls || ''}`, text });
			b.onclick = (e) => { e.stopPropagation(); fn(); };
		};
		if (state === 'done') {
			if (t.extra > 0) button(`+${formatShort(t.extra)}`, '', () => tm.add(t, t.extra));
			button('+1 min.', '', () => tm.add(t, 60));
			button('Parar', 'mod-warning', () => tm.remove(t));
		} else {
			button(state === 'paused' ? '▶' : '❚❚', '', () => tm.toggle(t));
			button('+1', '', () => tm.add(t, 60));
			button('✕', '', () => tm.remove(t));
		}
		return { el, time, state, extra: t.extra };
	}
}

/* ------------------------------------------------------------------ */
/* Informe de revisión                                                 */
/* ------------------------------------------------------------------ */

class LintModal extends Modal {
	constructor(app, results, total) {
		super(app);
		this.results = results;
		this.total = total;
	}
	onOpen() {
		const { contentEl } = this;
		contentEl.addClass('sous-chef-lint');
		this.titleEl.setText('Revisión de recetas');
		const bad = this.results.length;
		contentEl.createEl('p', {
			text: bad ? `${bad} de ${this.total} recetas tienen algo que revisar.` : `Las ${this.total} recetas siguen el formato. 👌`,
		});
		for (const { file, issues } of this.results) {
			const box = contentEl.createDiv('mc-lint-file');
			const link = box.createEl('a', { text: file.path, href: '#' });
			link.onclick = (e) => {
				e.preventDefault();
				this.app.workspace.getLeaf(false).openFile(file);
				this.close();
			};
			const ul = box.createEl('ul');
			issues.forEach((i) => ul.createEl('li', { text: i }));
		}
	}
	onClose() { this.contentEl.empty(); }
}

/* ------------------------------------------------------------------ */
/* Plugin                                                              */
/* ------------------------------------------------------------------ */

class ModoCocinaPlugin extends Plugin {
	async onload() {
		this.awake = new KeepAwake();
		this.registerDomEvent(document, 'visibilitychange', () => this.awake.onVisibilityChange());
		this.timers = new TimerManager();
		this.positions = {}; // ruta → tarjeta actual (durante la sesión)
		this.checked = {}; // ruta → ingredientes marcados (durante la sesión)

		this.registerView(VIEW_TYPE, (leaf) => new CookingView(leaf, this));

		this.addRibbonIcon('chef-hat', 'Cocinar con Sous Chef', () => {
			const f = this.app.workspace.getActiveFile();
			if (f && f.extension === 'md') this.openCooking(f);
			else new Notice('Abre primero una receta.');
		});

		this.addCommand({
			id: 'abrir',
			name: 'Cocinar la receta actual',
			icon: 'chef-hat',
			checkCallback: (checking) => {
				const f = this.app.workspace.getActiveFile();
				if (!f || f.extension !== 'md') return false;
				if (!checking) this.openCooking(f);
				return true;
			},
		});
		this.addCommand({ id: 'revisar', name: 'Revisar el formato de las recetas', icon: 'list-checks', callback: () => this.lintAll() });
		this.addCommand({ id: 'revisar-actual', name: 'Revisar el formato de la receta actual', icon: 'list-checks',
			checkCallback: (checking) => {
				const f = this.app.workspace.getActiveFile();
				if (!f || f.extension !== 'md') return false;
				if (!checking) this.lintFiles([f]);
				return true;
			} });
		this.addCommand({ id: 'nueva-receta', name: 'Nueva receta (con la plantilla)', icon: 'file-plus', callback: () => this.newRecipe() });
		this.addCommand({ id: 'parar-alarmas', name: 'Parar las alarmas', icon: 'bell-off', callback: () => this.timers.stopAlarms() });

		this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
			if (!(file instanceof TFile) || file.extension !== 'md') return;
			menu.addItem((item) => item.setTitle('Cocinar con Sous Chef').setIcon('chef-hat').onClick(() => this.openCooking(file)));
		}));

		// Botón con el gorro de chef en la cabecera de las recetas
		const addActions = () => {
			this.app.workspace.getLeavesOfType('markdown').forEach((leaf) => {
				const view = leaf.view;
				if (!view || typeof view.addAction !== 'function') return;
				const existing = headerActions.get(view);
				if (existing && existing.isConnected) return;
				headerActions.set(view, view.addAction('chef-hat', 'Cocinar con Sous Chef', () => { if (view.file) this.openCooking(view.file); }));
			});
		};
		this.app.workspace.onLayoutReady(addActions);
		this.registerEvent(this.app.workspace.on('layout-change', addActions));
		this.registerEvent(this.app.workspace.on('active-leaf-change', addActions));
		this.registerEvent(this.app.workspace.on('file-open', () => window.setTimeout(addActions, 50)));
	}

	onunload() {
		this.timers.destroy();
		this.awake.stop();
		this.app.workspace.getLeavesOfType('markdown').forEach((leaf) => {
			const view = leaf.view;
			const action = view && headerActions.get(view);
			if (action) { action.remove(); headerActions.delete(view); }
		});
	}

	async openCooking(file) {
		const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE).find((l) => l.view.filePath === file.path);
		const leaf = existing || this.app.workspace.getLeaf('tab');
		if (!existing) await leaf.setViewState({ type: VIEW_TYPE, state: { file: file.path }, active: true });
		this.app.workspace.revealLeaf(leaf);
	}

	async newRecipe() {
		const folder = normalizePath(RECIPE_FOLDER);
		if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
		let path;
		for (let i = 1; ; i++) {
			path = normalizePath(`${folder}/Nueva receta${i > 1 ? ` ${i}` : ''}.md`);
			if (!this.app.vault.getAbstractFileByPath(path)) break;
		}
		const file = await this.app.vault.create(path, RECIPE_TEMPLATE);
		await this.app.workspace.getLeaf(false).openFile(file);
		new Notice('Receta creada en «' + folder + '». Cámbiale el nombre y rellena ingredientes y preparación.');
	}

	isRecipe(file) {
		if (file.path.startsWith('_templates/')) return false;
		if (file.path.startsWith(RECIPE_FOLDER)) return true;
		const fm = (this.app.metadataCache.getFileCache(file) || {}).frontmatter;
		return getTags(fm).some((t) => t.startsWith('receta'));
	}

	lintAll() {
		this.lintFiles(this.app.vault.getMarkdownFiles().filter((f) => this.isRecipe(f)));
	}

	async lintFiles(files) {
		const results = [];
		files.sort((a, b) => a.path.localeCompare(b.path));
		for (const file of files) {
			const md = await this.app.vault.cachedRead(file);
			if (/borrador|pasar a limpio/i.test(file.basename)) continue;
			const fm = (this.app.metadataCache.getFileCache(file) || {}).frontmatter || null;
			const issues = lintRecipe(md, fm);
			if (issues.length) results.push({ file, issues });
		}
		new LintModal(this.app, results, files.length).open();
	}
}

module.exports = {
	default: ModoCocinaPlugin,
	_internals: { parseDuration, findTimers, parseRecipe, lintRecipe, getTags, formatShort },
};
