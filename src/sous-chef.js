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
const headerActions = new WeakMap(); // vista de nota → botón del gorro
const RECIPE_TYPES = ['principal', 'postre', 'sopa', 'bebida', 'salsa', 'desayuno', 'dulce', 'conserva', 'guarnición'];

// Vídeo negro de 2 s. en bucle: plan B para mantener la pantalla encendida si no hay Wake Lock.
const NOSLEEP_MP4 = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMqbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlV0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAHNbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABeG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAThzdGJsAAAAuHN0c2QAAAAAAAAAAQAAAKhhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFExhdmM2My4xLjEwMiBsaWJ4MjY0AAAAAAAAAAAAAAAAGP//AAAALmF2Y0MBQsAK/+EAFmdCwArZHsBEAAADAAQAAAMACDxImSABAAVoy4PLIAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAApAAAAAAAAAABhzdHRzAAAAAAAAAAEAAAACAABAAAAAABRzdHNzAAAAAAAAAAEAAAABAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAACAAAAAQAAABxzdHN6AAAAAAAAAAAAAAACAAAChgAAAAoAAAAUc3RjbwAAAAAAAAABAAADWgAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjMuMS4xMDIAAAAIZnJlZQAAAphtZGF0AAACcAYF//9s3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NSByMzIyMiBiMzU2MDVhIC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyNSAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3JnL3gyNjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTAgcmVmPTMgZGVibG9jaz0xOjA6MCBhbmFseXNlPTB4MToweDExMSBtZT1oZXggc3VibWU9NyBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MSA4eDhkY3Q9MCBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0wIHdlaWdodHA9MCBrZXlpbnQ9MjUwIGtleWludF9taW49MSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTQwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAAA5liIQFv///D0UAAU9/gAAAAAZBmjgK+oA=';

/* ------------------------------------------------------------------ */
/* Idioma: español si Obsidian está en español, inglés en otro caso    */
/* ------------------------------------------------------------------ */

const STRINGS = {
	es: {
		folder: 'Recetas',
		newRecipe: 'Nueva receta',
		template: '---\ntags:\n  - receta/\ncomensales:\n---\n\n# Ingredientes\n- \n\n# Preparación\n- \n\n# Notas\n',
		secIngredients: 'Ingredientes', secSteps: 'Preparación', secNotes: 'Notas',
		unitDot: '.', upTo: (x) => `(hasta ${x})`,
		noFrontmatter: 'No tiene frontmatter (tags y comensales).',
		noTypeTag: 'Falta el tag de tipo (receta/principal, receta/postre…).',
		unknownType: (t) => `Tipo de receta desconocido: «${t}».`,
		noServings: 'Falta el número de comensales.',
		missingSection: (h) => `Falta la sección «${h}» (obligatoria).`,
		emptySection: (h) => `La sección «${h}» está vacía.`,
		blankBefore: (h) => `Falta una línea en blanco antes de «${h}».`,
		blankAfter: (h) => `Sobra la línea en blanco después de «${h}».`,
		zeroDegrees: (n, t) => `Paso ${n}: usar «N/A» en vez de «0 ºC» en ${t}.`,
		tmIncomplete: (n, t) => `Paso ${n}: notación Thermomix incompleta ${t} (tiempo / velocidad / temperatura).`,
		looseTime: (n, t) => `Paso ${n}: «${t}» no está en negrita, así que no tendrá temporizador.`,
		timeUpNotice: (r, l) => `⏰ ¡Tiempo! ${r} · ${l}`,
		cooking: (t) => `Cocinando: ${t}`,
		exit: 'Salir de Sous Chef',
		awakeFail: 'No se pudo mantener la pantalla encendida. Toca de nuevo para reintentar.',
		awakeOk: 'La pantalla se mantendrá encendida.',
		counterIngredients: 'Ingredientes',
		counterStep: (n, m) => `Paso ${n} de ${m}`,
		counterInvalid: 'No se puede cocinar todavía',
		counterEnd: 'Fin',
		counterChoose: (n) => `${n} preparaciones`,
		chooseTitle: '¿Qué preparación vas a cocinar?', chooseOther: 'Elegir otra preparación',
		counterRecipes: (n) => `${n} recetas`,
		chooseRecipeTitle: '¿Qué receta vas a cocinar?', chooseOtherRecipe: 'Elegir otra receta',
		variantNoIngredients: (v, h) => `«${v}» no tiene ingredientes: falta «${h}» (comunes) o una sección de ingredientes con el mismo nombre.`,
		orphanSection: (h) => `«${h}» no coincide con el nombre de ninguna preparación, así que se muestra en todas.`,
		inVariant: (v, issue) => `${v} · ${issue}`,
		screenOff: 'Pantalla: puede apagarse', screenOn: 'Pantalla: siempre encendida',
		start: 'Empezar ›', next: 'Siguiente ›', prev: '‹ Anterior',
		nextStep: (n) => `Siguiente · paso ${n}`, firstStep: 'Primer paso: ', lastStep: 'Último paso',
		invalidTitle: 'Falta algo en la receta',
		and: ' y ',
		invalidBody: (list) => `Para cocinarla, la nota necesita la sección ${list}, con una lista debajo.`,
		minFormat: 'Formato mínimo (las Notas son opcionales):',
		optional: '(opcional)',
		openNote: 'Abrir la nota para completarla',
		ingredients: 'Ingredientes',
		servings: (n) => `Para ${n} comensales`,
		tapHint: 'Toca cada ingrediente según lo vayas preparando.',
		stepLabel: (n, t) => `Paso ${n} · ${t}`,
		done: '¡Listo! 🎉', notes: 'Notas',
		timeUp: '¡Tiempo!', paused: ' (en pausa)', startTimer: (x) => `Iniciar ${x}`, stop: 'Parar',
		lintTitle: 'Revisión de recetas',
		lintBad: (b, t) => `${b} de ${t} recetas tienen algo que revisar.`,
		lintOk: (t) => `Las ${t} recetas siguen el formato. 👌`,
		openFirst: 'Abre primero una receta.',
		cookWith: 'Cocinar con Sous Chef',
		cmdCook: 'Cocinar la receta actual',
		cmdLintAll: 'Revisar el formato de las recetas',
		cmdLintCurrent: 'Revisar el formato de la receta actual',
		cmdNew: 'Nueva receta (con la plantilla)',
		cmdStop: 'Parar las alarmas',
		created: (f) => `Receta creada en «${f}». Cámbiale el nombre y rellena ingredientes y preparación.`,
	},
	en: {
		folder: 'Recipes',
		newRecipe: 'New recipe',
		template: '---\ntags:\n  - recipe/\nservings:\n---\n\n# Ingredients\n- \n\n# Instructions\n- \n\n# Notes\n',
		secIngredients: 'Ingredients', secSteps: 'Instructions', secNotes: 'Notes',
		unitDot: '', upTo: (x) => `(up to ${x})`,
		noFrontmatter: 'No frontmatter (tags and servings).',
		noTypeTag: 'Missing the type tag (recipe/main, recipe/dessert…).',
		unknownType: (t) => `Unknown recipe type: “${t}”.`,
		noServings: 'Missing the number of servings.',
		missingSection: (h) => `Missing the “${h}” section (required).`,
		emptySection: (h) => `The “${h}” section is empty.`,
		blankBefore: (h) => `Missing a blank line before “${h}”.`,
		blankAfter: (h) => `Extra blank line after “${h}”.`,
		zeroDegrees: (n, t) => `Step ${n}: use “N/A” instead of “0 ºC” in ${t}.`,
		tmIncomplete: (n, t) => `Step ${n}: incomplete Thermomix notation ${t} (time / speed / temperature).`,
		looseTime: (n, t) => `Step ${n}: “${t}” isn't in bold, so it won't get a timer.`,
		timeUpNotice: (r, l) => `⏰ Time's up! ${r} · ${l}`,
		cooking: (t) => `Cooking: ${t}`,
		exit: 'Exit Sous Chef',
		awakeFail: "Couldn't keep the screen on. Tap again to retry.",
		awakeOk: 'The screen will stay on.',
		counterIngredients: 'Ingredients',
		counterStep: (n, m) => `Step ${n} of ${m}`,
		counterInvalid: 'Not ready to cook yet',
		counterEnd: 'Done',
		counterChoose: (n) => `${n} versions`,
		chooseTitle: 'Which version are you cooking?', chooseOther: 'Choose another version',
		counterRecipes: (n) => `${n} recipes`,
		chooseRecipeTitle: 'Which recipe are you cooking?', chooseOtherRecipe: 'Choose another recipe',
		variantNoIngredients: (v, h) => `“${v}” has no ingredients: add “${h}” (shared) or an ingredients section with the same name.`,
		orphanSection: (h) => `“${h}” doesn't match the name of any set of instructions, so it's shown in all of them.`,
		inVariant: (v, issue) => `${v} · ${issue}`,
		screenOff: 'Screen: may turn off', screenOn: 'Screen: always on',
		start: 'Start ›', next: 'Next ›', prev: '‹ Back',
		nextStep: (n) => `Next · step ${n}`, firstStep: 'First step: ', lastStep: 'Last step',
		invalidTitle: 'Something is missing',
		and: ' and ',
		invalidBody: (list) => `To cook it, the note needs the ${list} section, with a list below.`,
		minFormat: 'Minimum format (Notes are optional):',
		optional: '(optional)',
		openNote: 'Open the note to complete it',
		ingredients: 'Ingredients',
		servings: (n) => `Serves ${n}`,
		tapHint: 'Tap each ingredient as you get it ready.',
		stepLabel: (n, t) => `Step ${n} · ${t}`,
		done: 'All done! 🎉', notes: 'Notes',
		timeUp: "Time's up!", paused: ' (paused)', startTimer: (x) => `Start ${x}`, stop: 'Stop',
		lintTitle: 'Recipe check',
		lintBad: (b, t) => `${b} of ${t} recipes need a look.`,
		lintOk: (t) => `All ${t} recipes follow the format. 👌`,
		openFirst: 'Open a recipe first.',
		cookWith: 'Cook with Sous Chef',
		cmdCook: 'Cook the current recipe',
		cmdLintAll: 'Check the format of all recipes',
		cmdLintCurrent: 'Check the format of the current recipe',
		cmdNew: 'New recipe (from the template)',
		cmdStop: 'Stop the alarms',
		created: (f) => `Recipe created in “${f}”. Rename it and fill in the ingredients and instructions.`,
	},
};

let LANG = 'en';
let S = STRINGS.en;

/** Idioma de Obsidian: getLanguage() (1.8.7+); en versiones anteriores, el idioma que Obsidian da a moment. */
function detectLanguage() {
	try {
		const raw = typeof obsidian.getLanguage === 'function' ? obsidian.getLanguage()
			: obsidian.moment && typeof obsidian.moment.locale === 'function' ? obsidian.moment.locale() : 'en';
		return String(raw || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
	} catch {
		return 'en';
	}
}

function setLanguage(lang) {
	LANG = lang === 'es' ? 'es' : 'en';
	S = STRINGS[LANG];
}

/** Secciones que faltan para que una variante se pueda cocinar (vacío = todo bien). */
function missingSections(variant) {
	const missing = [];
	if (!variant.ingredients.length) missing.push(S.secIngredients);
	if (!variant.steps.length) missing.push(S.secSteps);
	return missing;
}


/* ------------------------------------------------------------------ */
/* Parser                                                              */
/* ------------------------------------------------------------------ */

const DURATION_RE = /(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?\s*(horas?|hours?|hrs?|h|minutos?|minutes?|mins?|segundos?|seconds?|secs?|seg|s)\b\.?/gi;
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
	if (!found || /[^\s,]/.test(rest.replace(/\b(?:y|and)\b/gi, ' '))) return null;
	return { min: Math.round(min), max: Math.round(max), text };
}

/** Notación Thermomix: (tiempo / vel. … / temperatura), también «speed» en inglés. */
const TM_RE_SOURCE = '\\(([^()]*\\/\\s*(?:vel|speed)[^()]*)\\)';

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
	while ((m = boldRe.exec(text))) add(parseDuration(m[1]), 'bold');
	const tmRe = new RegExp(TM_RE_SOURCE, 'gi');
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

/**
 * «Preparación en Thermomix» → { kind: 'steps', name: 'Thermomix', key: 'thermomix' }. La clave identifica la variante y es '' si
 * el título no lleva nada más. Se quitan los nexos para que «Ingredientes para Thermomix» sea la misma variante.
 */
function parseSectionTitle(title) {
	const m = title.normalize('NFC').match(/^(\p{L}+)(.*)$/u);
	const kind = m && SECTION_ALIASES[normalize(m[1])];
	if (!kind) return null;
	const name = m[2]
		.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
		.replace(/^(?:(?:en|con|para|del?|el|la|los|las|in|with|for|the)\s+)+/i, '')
		.replace(/\s+/g, ' ');
	return { kind, name: name.charAt(0).toUpperCase() + name.slice(1), key: normalize(name) };
}

/**
 * Busca las secciones (Ingredientes, Preparación, Notas) a cualquier nivel de título. `path` son los títulos que
 * la contienen: el último es la receta a la que pertenece. Los títulos más profundos que el de la sección son
 * parte de su contenido (grupos de ingredientes, de pasos…).
 */
function splitSections(body) {
	const sections = [];
	let path = [];
	let current = null; // sección abierta
	let level = 0; // nivel de título de la sección abierta
	let inFence = false;
	for (const line of body.split(/\r?\n/)) {
		if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
		const h = !inFence && line.match(HEADING_RE);
		if (h && (!current || h[1].length <= level)) {
			level = h[1].length;
			path = path.filter((p) => p.level < level);
			const id = parseSectionTitle(h[2]);
			if (!id) {
				path.push({ level, title: h[2] });
				current = null;
				continue;
			}
			const parent = path[path.length - 1];
			current = sections.find((s) => s.kind === id.kind && s.key === id.key && s.path[s.path.length - 1] === parent);
			if (!current) {
				current = Object.assign(id, { title: h[2], hashes: h[1], path, lines: [] });
				sections.push(current);
			}
			continue;
		}
		if (current) current.lines.push(line);
	}
	return sections;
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

/**
 * Recetas de una nota: cada título que contiene directamente ingredientes o preparación es una receta.
 * Las notas que están por encima de varias recetas salen en todas ellas.
 */
function parseRecipes(md) {
	const sections = splitSections(stripFrontmatter(md));
	const parentOf = (s) => s.path[s.path.length - 1];
	const parents = [...new Set(sections.filter((s) => s.kind !== 'notes').map(parentOf))];
	if (!parents.length) parents.push(undefined);
	const seen = new Map();
	return parents.map((parent) => {
		const own = sections.filter((s) => parentOf(s) === parent);
		const path = own.length ? own[0].path : [];
		const above = sections.filter((s) => s.kind === 'notes' && parentOf(s) !== parent && (!parentOf(s) || path.includes(parentOf(s))));
		const title = parent ? parent.title : '';
		const n = (seen.get(normalize(title)) || 0) + 1;
		seen.set(normalize(title), n);
		return Object.assign(buildRecipe(own, above), { title, key: `${normalize(title)}#${n}` });
	});
}

/** Primera receta de la nota. */
function parseRecipe(md) {
	return parseRecipes(md)[0];
}

/**
 * Cada sección de preparación es una variante, con sus pasos, ingredientes y notas.
 * Los ingredientes y notas sin nombre (o con uno que no es de ninguna preparación) son comunes a todas;
 * los que llevan el nombre de una preparación se añaden a los comunes solo en ella.
 * Si hay una sola preparación, sin nombre, y varias listas de ingredientes con nombre, cada lista es una
 * variante con los mismos pasos (ej. tres marinadas que se preparan igual).
 */
function buildRecipe(sections, notesAbove) {
	const heading = (s) => `${s.hashes} ${s.title}`;
	let all = sections.filter((s) => s.kind === 'steps')
		.map((s) => ({ key: s.key, title: s.title, heading: heading(s), steps: parseSteps(s.lines) }));
	const lists = sections.filter((s) => s.kind === 'ingredients' && s.key);
	const sharedSteps = all.length === 1 && all[0].key === '' && all[0].steps.length > 0 && lists.length > 1;
	if (sharedSteps) all = lists.map((s) => ({ key: s.key, title: s.name, heading: heading(s), steps: all[0].steps }));
	const isOwn = (s) => s.key !== '' && all.some((v) => v.key === s.key);
	const ofKind = (kind, key) => {
		const list = sections.filter((s) => s.kind === kind);
		return [...list.filter((s) => !isOwn(s)), ...list.filter((s) => isOwn(s) && s.key === key)];
	};
	const usable = all.filter((v) => v.steps.length);
	const variants = usable.length ? usable : [all[0] || { key: '', title: '', heading: '', steps: [] }];
	for (const v of variants) {
		v.ingredients = ofKind('ingredients', v.key).flatMap((s) => {
			const groups = parseIngredients(s.lines);
			if (s.key && groups.length && !groups[0].title) groups[0].title = s.title;
			return groups.map((g) => Object.assign(g, { variant: isOwn(s) ? s.key : '' }));
		});
		v.notes = [...ofKind('notes', v.key), ...notesAbove].map((s) => {
			const text = s.lines.join('\n').trim();
			return text && s.key && (!isOwn(s) || notesAbove.includes(s)) ? `## ${s.title}\n${text}` : text;
		}).filter(Boolean).join('\n\n');
	}
	const { ingredients, steps, notes } = variants[0];
	return {
		ingredients, steps, notes, variants, sharedSteps,
		hashes: sections.length ? sections[0].hashes : '#', // nivel de título de las secciones de esta receta
		empty: all.filter((v) => !v.steps.length).map((v) => v.heading),
		orphans: sections.filter((s) => s.kind !== 'steps' && s.key && all.length && !isOwn(s)).map(heading),
		found: new Set(sections.map((s) => s.kind)),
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

const LOOSE_TIME_RE = /\b\d+(?:[.,]\d+)?(?:\s*-\s*\d+(?:[.,]\d+)?)?\s*(?:minutos?\b|minutes?\b|mins?\b\.?|horas?\b|hours?\b|hrs?\b\.?|h\.|segundos?\b|seconds?\b|secs?\b\.?|seg\b\.?)/i;
const RECIPE_TYPES_EN = ['main', 'dessert', 'soup', 'drink', 'sauce', 'breakfast', 'sweet', 'preserve', 'side', 'starter', 'snack', 'baking'];

/** Devuelve una lista de problemas de formato. `fm` es el frontmatter ya parseado (o null). */
function lintRecipe(md, fm) {
	const issues = [];
	const tags = getTags(fm);
	if (tags.includes('referencia') || tags.includes('reference')) return issues; // notas de referencia: no son recetas
	if (!FRONTMATTER_RE.test(md)) issues.push(S.noFrontmatter);
	const typeTags = tags.filter((t) => t.startsWith('receta/') || t.startsWith('recipe/'));
	if (!typeTags.length) issues.push(S.noTypeTag);
	for (const t of typeTags) {
		const [prefix, type] = t.split('/');
		const known = prefix === 'receta' ? RECIPE_TYPES : RECIPE_TYPES_EN;
		if (!known.includes(type)) issues.push(S.unknownType(t));
	}
	const servings = fm && (fm.comensales != null ? fm.comensales : fm.servings);
	if (servings == null || String(servings).trim() === '') issues.push(S.noServings);

	const body = stripFrontmatter(md);
	const recipes = parseRecipes(md);
	for (const recipe of recipes) {
		const found = lintSections(recipe).concat(lintSteps(recipe));
		issues.push(...(recipes.length > 1 && recipe.title ? found.map((i) => S.inVariant(recipe.title, i)) : found));
	}

	// Saltos de línea alrededor de los headings
	const lines = body.split(/\r?\n/);
	const firstContent = lines.findIndex((l) => l.trim());
	lines.forEach((line, i) => {
		if (!HEADING_RE.test(line)) return;
		if (i > firstContent && lines[i - 1].trim() !== '' && !HEADING_RE.test(lines[i - 1])) issues.push(S.blankBefore(line.trim()));
		// Entre dos títulos seguidos (# Salsa rosa, ## Ingredientes) la línea en blanco es opcional.
		const next = lines.slice(i + 1).find((l) => l.trim());
		if (next && lines[i + 1].trim() === '' && !HEADING_RE.test(next))
			issues.push(S.blankAfter(line.trim()));
	});

	return issues;
}

function lintSections({ variants, hashes, empty, orphans, found }) {
	const issues = [];
	const ingredients = `${hashes} ${S.secIngredients}`;
	if (!found.has('ingredients')) issues.push(S.missingSection(ingredients));
	else if (variants.every((v) => !v.ingredients.length)) issues.push(S.emptySection(ingredients));
	else variants.filter((v) => !v.ingredients.length).forEach((v) => issues.push(S.variantNoIngredients(v.heading, ingredients)));
	if (!found.has('steps')) issues.push(S.missingSection(`${hashes} ${S.secSteps}`));
	empty.forEach((h) => issues.push(S.emptySection(h)));
	orphans.forEach((h) => issues.push(S.orphanSection(h)));
	return issues;
}

function lintSteps({ variants, sharedSteps }) {
	const issues = [];
	for (const v of sharedSteps ? variants.slice(0, 1) : variants) {
		const report = (issue) => issues.push(variants.length > 1 && !sharedSteps ? S.inVariant(v.title, issue) : issue);
		v.steps.forEach((s) => {
			const tm = s.text.match(new RegExp(TM_RE_SOURCE, 'gi')) || [];
			for (const t of tm) {
				if (/\b0\s*[º°]\s*C/i.test(t)) report(S.zeroDegrees(s.n, t));
				if (t.split('/').length < 3) report(S.tmIncomplete(s.n, t));
			}
			const clean = s.text.replace(/\*\*[^*]+?\*\*/g, '').replace(new RegExp(TM_RE_SOURCE, 'gi'), '');
			const loose = clean.match(LOOSE_TIME_RE);
			if (loose) report(S.looseTime(s.n, loose[0].trim()));
		});
	}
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
	const d = S.unitDot;
	if (seconds % 3600 === 0) return `${seconds / 3600} h${d}`;
	if (seconds >= 3600) return `${Math.floor(seconds / 3600)} h${d} ${Math.round((seconds % 3600) / 60)} min${d}`;
	if (seconds % 60 === 0) return `${seconds / 60} min${d}`;
	return seconds < 60 ? `${seconds} s${d}` : `${Math.floor(seconds / 60)} min${d} ${seconds % 60} s${d}`;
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
		if (document.visibilityState === 'visible' && this.count > 0) void this.acquire();
	}
	emit() { this.listeners.forEach((fn) => fn(this.mode)); }
	retain() {
		this.count++;
		if (this.count === 1) void this.acquire();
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
				if (this.count === 0) { void s.release(); return; }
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
		} catch {
			// Sin Wake Lock (o denegado): plan B con el vídeo.
		}
		await this.startVideo();
	}
	async startVideo() {
		if (!this.video) {
			const v = document.body.createEl('video', { cls: 'sous-chef-nosleep', attr: { playsinline: '', muted: '' } });
			v.muted = true;
			v.loop = true;
			v.src = NOSLEEP_MP4;
			this.video = v;
		}
		try {
			await this.video.play();
			this.mode = 'video';
		} catch {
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
		} catch {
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
		void this.unlockAudio();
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
		void this.unlockAudio();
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
				new Notice(S.timeUpNotice(t.recipe, t.label), 8000);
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
	getDisplayText() { return this.title ? S.cooking(this.title) : 'Sous Chef'; }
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
		this.registerEvent(this.app.vault.on('modify', (f) => { if (f.path === this.filePath) void this.loadRecipe(true); }));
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
		this.closeBtn = header.createEl('button', { cls: 'mc-icon-btn', attr: { 'aria-label': S.exit } });
		obsidian.setIcon(this.closeBtn, 'x');
		this.closeBtn.onclick = () => this.leaf.detach();
		const titles = header.createDiv('mc-titles');
		this.titleEl = titles.createDiv('mc-title');
		this.counterEl = titles.createDiv('mc-counter');
		this.switchBtn = header.createEl('button', { cls: 'mc-icon-btn mc-switch is-hidden', attr: { 'aria-label': S.chooseOtherRecipe } });
		obsidian.setIcon(this.switchBtn, 'list');
		this.switchBtn.onclick = () => this.showRecipes();
		this.awakeBtn = header.createEl('button', { cls: 'mc-icon-btn mc-awake' });
		this.awakeBtn.onclick = () => {
			const a = this.plugin.awake;
			if (a.mode === 'off') a.acquire();
			new Notice(a.mode === 'off' ? S.awakeFail : S.awakeOk);
		};
		this.progressEl = root.createDiv('mc-progress').createDiv('mc-progress-bar');
		this.timersEl = root.createDiv('mc-timers');
		this.cardEl = root.createDiv('mc-card');
		this.nextEl = root.createDiv('mc-next');
		const nav = root.createDiv('mc-nav');
		this.prevBtn = nav.createEl('button', { cls: 'mc-nav-btn', text: S.prev });
		this.nextBtn = nav.createEl('button', { cls: 'mc-nav-btn mod-cta', text: S.next });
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
		this.recipes = parseRecipes(md);
		const fm = (this.app.metadataCache.getFileCache(file) || {}).frontmatter || {};
		const session = this.plugin.recipes[this.filePath] || (this.plugin.recipes[this.filePath] = { key: null, choosing: true });
		const recipe = this.recipes.find((x) => x.key === session.key) || this.recipes[0];
		if (recipe.key !== session.key) { session.key = recipe.key; session.choosing = true; }
		this.recipe = recipe;
		this.recipeId = `${this.filePath}#${recipe.key}`;
		const chosen = this.plugin.variants[this.recipeId];
		this.variant = recipe.variants.find((v) => v.key === chosen) || recipe.variants[0];
		this.cards = this.recipes.length > 1 ? [{ kind: 'recipes' }] : [];
		const first = this.cards.length;
		if (recipe.variants.length > 1) this.cards.push({ kind: 'choose' });
		const missing = missingSections(this.variant);
		if (missing.length) this.cards.push({ kind: 'invalid', missing });
		else {
			this.cards.push({ kind: 'ingredients', fm });
			this.variant.steps.forEach((s) => this.cards.push({ kind: 'step', step: s }));
			this.cards.push({ kind: 'end' });
		}
		const saved = this.plugin.positions[this.recipeId];
		this.index = first && session.choosing ? 0 : Math.min(Math.max(saved || 0, first), this.cards.length - 1);
		if (this.cardEl) this.render();
	}

	/** Vuelve a la lista de recetas de la nota. Cada una recuerda por dónde iba. */
	showRecipes() {
		this.plugin.recipes[this.filePath].choosing = true;
		this.index = 0;
		this.render();
		this.cardEl.scrollTop = 0;
	}

	async chooseRecipe(recipe) {
		this.plugin.recipes[this.filePath] = { key: recipe.key, choosing: false };
		await this.loadRecipe();
		this.cardEl.scrollTop = 0;
	}

	/** Elige una preparación y pasa a sus ingredientes. */
	async choose(variant) {
		this.plugin.variants[this.recipeId] = variant.key;
		this.plugin.positions[this.recipeId] = this.cards.findIndex((c) => c.kind === 'choose') + 1;
		await this.loadRecipe();
		this.cardEl.scrollTop = 0;
	}

	go(delta) {
		const i = Math.max(0, Math.min(this.cards.length - 1, this.index + delta));
		if (i === this.index) return;
		if (this.cards[i].kind === 'recipes') { this.showRecipes(); return; }
		if (this.cards[this.index].kind === 'recipes') { void this.chooseRecipe(this.recipe); return; }
		this.index = i;
		this.plugin.positions[this.recipeId] = i;
		this.render();
		this.cardEl.scrollTop = 0;
	}

	renderHeader() {
		const card = this.cards[this.index];
		const several = !!this.recipes && this.recipes.length > 1 && !!card && card.kind !== 'recipes';
		this.titleEl.setText(several ? this.recipeTitle(this.recipe) : this.title);
		this.switchBtn.toggleClass('is-hidden', !several);
		const steps = this.variant ? this.variant.steps.length : 0;
		let counter = '';
		if (!card) counter = '';
		else if (card.kind === 'recipes') counter = S.counterRecipes(this.recipes.length);
		else if (card.kind === 'choose') counter = S.counterChoose(this.recipe.variants.length);
		else if (card.kind === 'ingredients') counter = S.counterIngredients;
		else if (card.kind === 'step') counter = S.counterStep(card.step.n, steps);
		else if (card.kind === 'invalid') counter = S.counterInvalid;
		else counter = S.counterEnd;
		if (card && card.kind !== 'recipes' && card.kind !== 'choose' && this.recipe.variants.length > 1) counter += ` · ${this.variant.title}`;
		this.counterEl.setText(counter);
		const pct = this.cards.length > 1 ? (this.index / (this.cards.length - 1)) * 100 : 100;
		setCssVar(this.progressEl, '--sc-progress', `${pct}%`);
	}

	/** Las secciones sueltas de la nota, fuera de cualquier título, toman el nombre de la nota. */
	recipeTitle(recipe) { return recipe.title ? plainText(recipe.title) : this.title; }

	renderAwake() {
		if (!this.awakeBtn) return;
		const mode = this.plugin.awake.mode;
		obsidian.setIcon(this.awakeBtn, mode === 'off' ? 'moon' : 'sun');
		this.awakeBtn.toggleClass('is-off', mode === 'off');
		this.awakeBtn.setAttr('aria-label', mode === 'off' ? S.screenOff : S.screenOn);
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
		this.nextBtn.setText(card && card.kind === 'ingredients' ? S.start : S.next);
		if (!card) return;

		if (card.kind === 'recipes') {
			this.renderOptions(el, S.chooseRecipeTitle, this.recipes.map((x) => ({
				text: this.recipeTitle(x), selected: x === this.recipe, pick: () => this.chooseRecipe(x),
			})));
		} else if (card.kind === 'choose') {
			this.renderOptions(el, S.chooseTitle, this.recipe.variants.map((v) => ({
				text: v.title, selected: v === this.variant, pick: () => this.choose(v),
			})));
		}
		else if (card.kind === 'invalid') this.renderInvalid(el, card);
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
			label.createSpan({ text: S.nextStep(next.step.n) });
			this.md(next.step.text, this.nextEl.createDiv('mc-next-text'));
			this.nextEl.onclick = (e) => { if (!e.target.closest('a')) this.go(1); };
		} else if (next && next.kind === 'step') {
			this.nextEl.createSpan({ cls: 'mc-next-label', text: S.firstStep });
			this.nextEl.createSpan({ text: plainText(next.step.text) });
		} else if (next && next.kind === 'end') {
			this.nextEl.createSpan({ cls: 'mc-next-label', text: S.lastStep });
		}
		this.renderTimers();
		window.requestAnimationFrame(() => this.fitToScreen());
	}

	renderOptions(el, title, options) {
		el.createEl('h2', { cls: 'mc-card-title', text: title });
		const list = el.createDiv('mc-variants');
		for (const { text, selected, pick } of options) {
			const btn = list.createEl('button', { cls: 'mc-variant', text });
			btn.toggleClass('is-selected', selected);
			btn.setAttr('aria-pressed', String(selected));
			btn.onclick = pick;
		}
	}

	renderInvalid(el, card) {
		el.createEl('h2', { cls: 'mc-card-title', text: S.invalidTitle });
		const list = card.missing.map((m) => `“${this.recipe.hashes} ${m}”`).join(S.and);
		el.createDiv({ cls: 'mc-warning', text: S.invalidBody(list) });
		el.createDiv({ cls: 'mc-meta', text: S.minFormat });
		el.createEl('pre', { cls: 'mc-template', text: S.template.replace(/^---[\s\S]*?---\n\n/, '').replace(`# ${S.secNotes}\n`, `# ${S.secNotes} ${S.optional}\n`).replace(/^#/gm, this.recipe.hashes) });
		const btn = el.createEl('button', { cls: 'mod-cta mc-open-note', text: S.openNote });
		btn.onclick = () => { if (this.file) this.app.workspace.getLeaf(false).openFile(this.file); };
	}

	renderIngredients(el, card) {
		el.createEl('h2', { cls: 'mc-card-title', text: S.ingredients });
		const servings = card.fm.comensales != null ? card.fm.comensales : card.fm.servings;
		if (servings != null && String(servings).trim() !== '') {
			el.createDiv({ cls: 'mc-meta', text: S.servings(servings) });
		}
		el.createDiv({ cls: 'mc-hint', text: S.tapHint });
		const checked = this.plugin.checked[this.recipeId] || (this.plugin.checked[this.recipeId] = new Set());
		this.variant.ingredients.forEach((g, gi) => {
			if (g.title) el.createEl('h3', { cls: 'mc-group', text: g.title });
			const list = el.createDiv('mc-ingredients');
			g.items.forEach((item, ii) => {
				const id = `${g.variant}:${gi}:${ii}`; // los comunes siguen marcados al cambiar de variante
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
				const key = `${this.recipeId}#${this.variant.key}#${step.n}#${t.key}`;
				const btn = box.createEl('button', { cls: 'mc-start-timer' });
				btn.dataset.key = key;
				btn.dataset.text = t.min === t.max ? formatShort(t.min) : `${formatShort(t.min)} ${S.upTo(formatShort(t.max))}`;
				btn.onclick = () => {
					const running = this.plugin.timers.find(key);
					if (running) return;
					this.plugin.timers.start({
						key,
						label: (this.recipes.length > 1 ? `${this.recipeTitle(this.recipe)} · ` : '') + S.stepLabel(step.n, t.text) + (this.recipe.variants.length > 1 ? ` · ${this.variant.title}` : ''),
						recipe: this.title,
						seconds: t.min,
						extra: t.max - t.min,
					});
				};
			}
		}
	}

	renderEnd(el) {
		el.createEl('h2', { cls: 'mc-card-title', text: S.done });
		if (this.variant.notes) {
			el.createEl('h3', { cls: 'mc-group', text: S.notes });
			this.md(this.variant.notes, el.createDiv('mc-notes'));
		}
		if (this.recipe.variants.length > 1) {
			const btn = el.createEl('button', { cls: 'mc-choose-other', text: S.chooseOther });
			btn.onclick = () => this.go(this.cards.findIndex((c) => c.kind === 'choose') - this.index);
		}
		if (this.recipes.length > 1) {
			const btn = el.createEl('button', { cls: 'mc-choose-other', text: S.chooseOtherRecipe });
			btn.onclick = () => {
				delete this.plugin.positions[this.recipeId]; // terminada: la próxima vez, desde el principio
				this.showRecipes();
			};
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
			entry.time.setText(t.done ? S.timeUp : formatClock(tm.remaining(t)));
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
			btn.setText(t ? (t.done ? `⏰ ${S.timeUp}` : `⏱ ${formatClock(tm.remaining(t))}${t.paused ? S.paused : ''}`) : `⏱ ${S.startTimer(btn.dataset.text)}`);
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
			button(`+${formatShort(60)}`, '', () => tm.add(t, 60));
			button(S.stop, 'mod-warning', () => tm.remove(t));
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
		this.titleEl.setText(S.lintTitle);
		const bad = this.results.length;
		contentEl.createEl('p', {
			text: bad ? S.lintBad(bad, this.total) : S.lintOk(this.total),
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
		setLanguage(detectLanguage());
		this.awake = new KeepAwake();
		this.registerDomEvent(document, 'visibilitychange', () => this.awake.onVisibilityChange());
		this.timers = new TimerManager();
		// Estado durante la sesión. «Receta» es la ruta de la nota más la clave de la receta dentro de ella.
		this.recipes = {}; // ruta → última receta elegida y si se está en la lista de recetas
		this.positions = {}; // receta → tarjeta actual
		this.variants = {}; // receta → preparación elegida
		this.checked = {}; // receta → ingredientes marcados

		this.registerView(VIEW_TYPE, (leaf) => new CookingView(leaf, this));

		this.addRibbonIcon('chef-hat', S.cookWith, () => {
			const f = this.app.workspace.getActiveFile();
			if (f && f.extension === 'md') void this.openCooking(f);
			else new Notice(S.openFirst);
		});

		this.addCommand({
			id: 'abrir',
			name: S.cmdCook,
			icon: 'chef-hat',
			checkCallback: (checking) => {
				const f = this.app.workspace.getActiveFile();
				if (!f || f.extension !== 'md') return false;
				if (!checking) void this.openCooking(f);
				return true;
			},
		});
		this.addCommand({ id: 'revisar', name: S.cmdLintAll, icon: 'list-checks', callback: () => this.lintAll() });
		this.addCommand({ id: 'revisar-actual', name: S.cmdLintCurrent, icon: 'list-checks',
			checkCallback: (checking) => {
				const f = this.app.workspace.getActiveFile();
				if (!f || f.extension !== 'md') return false;
				if (!checking) void this.lintFiles([f]);
				return true;
			} });
		this.addCommand({ id: 'nueva-receta', name: S.cmdNew, icon: 'file-plus', callback: () => this.newRecipe() });
		this.addCommand({ id: 'parar-alarmas', name: S.cmdStop, icon: 'bell-off', callback: () => this.timers.stopAlarms() });

		this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
			if (!(file instanceof TFile) || file.extension !== 'md') return;
			menu.addItem((item) => item.setTitle(S.cookWith).setIcon('chef-hat').onClick(() => this.openCooking(file)));
		}));

		// Botón con el gorro de chef en la cabecera de las recetas
		const addActions = () => {
			this.app.workspace.getLeavesOfType('markdown').forEach((leaf) => {
				const view = leaf.view;
				if (!view || typeof view.addAction !== 'function') return;
				const existing = headerActions.get(view);
				if (existing && existing.isConnected) return;
				headerActions.set(view, view.addAction('chef-hat', S.cookWith, () => { if (view.file) void this.openCooking(view.file); }));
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
		const folder = normalizePath(S.folder);
		if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
		let path;
		for (let i = 1; ; i++) {
			path = normalizePath(`${folder}/${S.newRecipe}${i > 1 ? ` ${i}` : ''}.md`);
			if (!this.app.vault.getAbstractFileByPath(path)) break;
		}
		const file = await this.app.vault.create(path, S.template);
		await this.app.workspace.getLeaf(false).openFile(file);
		new Notice(S.created(folder));
	}

	/** Recetas de las carpetas «Recetas» y «Recipes». Solo se recorren esas carpetas, no toda la bóveda. */
	recipeFiles() {
		const files = [];
		const walk = (folder) => {
			for (const child of folder.children || []) {
				if (child instanceof TFile) { if (child.extension === 'md') files.push(child); }
				else walk(child);
			}
		};
		for (const name of ['Recetas', 'Recipes']) {
			const folder = this.app.vault.getAbstractFileByPath(name);
			if (folder && folder.children) walk(folder);
		}
		return files;
	}

	lintAll() {
		void this.lintFiles(this.recipeFiles());
	}

	async lintFiles(files) {
		const results = [];
		files.sort((a, b) => a.path.localeCompare(b.path));
		for (const file of files) {
			const md = await this.app.vault.cachedRead(file);
			if (/borrador|pasar a limpio|draft/i.test(file.basename)) continue;
			const fm = (this.app.metadataCache.getFileCache(file) || {}).frontmatter || null;
			const issues = lintRecipe(md, fm);
			if (issues.length) results.push({ file, issues });
		}
		new LintModal(this.app, results, files.length).open();
	}
}

module.exports = {
	default: ModoCocinaPlugin,
	_internals: { parseDuration, findTimers, parseRecipe, parseRecipes, lintRecipe, getTags, formatShort, setLanguage, detectLanguage, STRINGS },
};
