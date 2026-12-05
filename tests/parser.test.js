// Tests del parser de recetas, los temporizadores y la revisión de formato.
// Ejecutar con: npm test   (Node 18+, sin dependencias)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

// src/sous-chef.js hace require('obsidian'): le damos un sustituto mínimo para poder cargarlo en Node.
const realLoad = Module._load;
Module._load = function (request, ...rest) {
	if (request === 'obsidian') {
		const Base = class {};
		return { Plugin: Base, ItemView: Base, Modal: Base, Component: Base, Scope: Base, Notice: Base, TFile: Base, MarkdownRenderer: {} };
	}
	return realLoad.call(this, request, ...rest);
};
const { parseDuration, findTimers, parseRecipe, lintRecipe, setLanguage, formatShort } = require('../src/sous-chef.js')._internals;
setLanguage('es'); // los tests de abajo esperan mensajes en español; los de inglés lo cambian

const span = (s) => {
	const d = parseDuration(s);
	return d && [d.min, d.max];
};

test('parseDuration: tiempos sueltos, rangos y combinaciones', () => {
	assert.deepStrictEqual(span('35-40 min.'), [2100, 2400]);
	assert.deepStrictEqual(span('1 h. 30 min.'), [5400, 5400]);
	assert.deepStrictEqual(span('1 h. y 30 min.'), [5400, 5400]);
	assert.deepStrictEqual(span('10 s.'), [10, 10]);
	assert.deepStrictEqual(span('2 horas'), [7200, 7200]);
	assert.deepStrictEqual(span('45 minutos'), [2700, 2700]);
});

test('parseDuration: las cantidades no son tiempos', () => {
	for (const s of ['22 g. de mantequilla', '2 cebollas', '3 latas', '1 hoja de laurel', '500 ml. de caldo', 'durante 35 min.']) {
		assert.strictEqual(parseDuration(s), null, s);
	}
});

test('findTimers: negrita y notación Thermomix', () => {
	const pick = (s) => findTimers(s).map((t) => [t.min, t.max, t.source]);
	assert.deepStrictEqual(pick('Hornear a 200 ºC durante **35-40 min.** con los **22 g. de mantequilla**'), [[2100, 2400, 'bold']]);
	assert.deepStrictEqual(pick('Sofreír (18-20 min. / vel. cuchara / Varoma).'), [[1080, 1200, 'thermomix']]);
	assert.deepStrictEqual(pick('(5 min. / giro inverso / vel. cuchara / 100 ºC)'), [[300, 300, 'thermomix']]);
	assert.deepStrictEqual(pick('Mezclar (10 s. / vel. 3 / N/A).'), [], 'menos de 20 s. no crea temporizador');
	assert.deepStrictEqual(pick('Hornear durante 40 minutos'), [], 'sin negrita no hay temporizador');
});

test('parseRecipe: la receta de ejemplo', () => {
	const md = fs.readFileSync(path.join(__dirname, '..', 'docs', 'receta-de-ejemplo.md'), 'utf8');
	const r = parseRecipe(md);
	assert.deepStrictEqual(r.ingredients.map((g) => [g.title, g.items.length]), [['Crema', 6], ['Para servir', 2]]);
	assert.strictEqual(r.steps.length, 5);
	assert.deepStrictEqual(r.steps.map((s) => s.timers.map((t) => t.text)), [[], ['5 min.'], ['25 min.'], ['1 min.'], ['2-3 min.']]);
	assert.match(r.notes, /congela/);
	assert.deepStrictEqual(lintRecipe(md, { tags: ['receta/sopa', 'thermomix'], comensales: 4 }), []);
});

test('parseRecipe: encabezados en inglés y pasos sin lista', () => {
	const r = parseRecipe('# Ingredients\n- 2 eggs\n\n# Method\nBeat the **2 eggs**.\n\nCook **3 min.**\n');
	assert.strictEqual(r.ingredients[0].items.length, 1);
	assert.deepStrictEqual(r.steps.map((s) => s.text), ['Beat the **2 eggs**.', 'Cook **3 min.**']);
	assert.strictEqual(r.steps[1].timers[0].min, 180);
});

test('lintRecipe: requisitos mínimos', () => {
	const fm = { tags: ['receta/principal'], comensales: 2 };
	const sections = (md) => lintRecipe(md, fm).filter((i) => /secci/.test(i));
	assert.deepStrictEqual(sections('# Ingredientes\n- 1 huevo\n'), ['Falta la sección «# Preparación» (obligatoria).']);
	assert.deepStrictEqual(sections('# Ingredientes\n- \n\n# Preparación\n- \n\n# Notas\n').length, 2, 'la plantilla vacía no vale');
	assert.deepStrictEqual(sections('# Ingredientes\n- 1 huevo\n\n# Preparación\n- Batir el **1 huevo**.\n'), [], 'las notas son opcionales');
});

test('lintRecipe: avisos útiles', () => {
	const issues = lintRecipe('---\ntags:\n  - receta/postre\n---\n\n# Ingredientes\n- 1 huevo\n\n# Preparación\n- Hornear 40 minutos.\n- Batir (1 min. / vel. 4 / 0 ºC).\n', { tags: ['receta/postre'] });
	assert.ok(issues.some((i) => /comensales/.test(i)));
	assert.ok(issues.some((i) => /«40 minutos» no está en negrita/.test(i)));
	assert.ok(issues.some((i) => /N\/A/.test(i)));
	assert.deepStrictEqual(lintRecipe('# Lo que sea', { tags: ['referencia'] }), [], 'las notas de referencia se ignoran');
});

test('inglés: tiempos, notación Thermomix con «speed» y receta de ejemplo', () => {
	setLanguage('en');
	try {
		assert.deepStrictEqual(span('1 hour and 30 minutes'), [5400, 5400]);
		assert.deepStrictEqual(span('2 hrs'), [7200, 7200]);
		assert.deepStrictEqual(span('45 mins'), [2700, 2700]);
		assert.deepStrictEqual(span('30 seconds'), [30, 30]);
		for (const s of ['2 small onions', '1 handful of herbs', '3 servings', '500 ml stock']) assert.strictEqual(parseDuration(s), null, s);
		assert.deepStrictEqual(findTimers('Cook (10 min / 100 ºC / speed 1).').map((t) => t.min), [600]);
		assert.strictEqual(formatShort(90), '1 min 30 s');

		const md = fs.readFileSync(path.join(__dirname, '..', 'docs', 'example-recipe.md'), 'utf8');
		const r = parseRecipe(md);
		assert.deepStrictEqual(r.ingredients.map((g) => [g.title, g.items.length]), [['Soup', 6], ['To serve', 2]]);
		assert.deepStrictEqual(r.steps.map((s) => s.timers.map((t) => t.text)), [[], ['5 min'], ['25 min'], ['1 min'], ['2-3 min']]);
		assert.deepStrictEqual(lintRecipe(md, { tags: ['recipe/soup', 'thermomix'], servings: 4 }), []);

		const issues = lintRecipe('---\ntags:\n  - recipe/dessert\n---\n\n# Ingredients\n- 1 egg\n\n# Method\n- Bake for 40 minutes.\n', { tags: ['recipe/dessert'] });
		assert.ok(issues.some((i) => /servings/.test(i)));
		assert.ok(issues.some((i) => /“40 minutes” isn't in bold/.test(i)));
	} finally {
		setLanguage('es');
	}
});
