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
const { parseDuration, findTimers, parseRecipe, parseRecipes, lintRecipe, setLanguage, formatShort } = require('../src/sous-chef.js')._internals;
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

const VARIANTS = `# Ingredientes
- 1 cebolla

# Ingredientes para Thermomix
- 500 ml. de caldo

# Ingredientes en olla
## Caldo
- 700 ml. de caldo

# Preparación en olla
- Cocer **25 min.**

# Preparación (THERMOMIX)
- Trocear.
- Cocinar (25 min. / vel. 1 / 100 ºC).

# Notas
- Congela bien.

# Notas Thermomix
- Usar el cestillo.
`;
const summary = (md) => parseRecipe(md).variants.map((v) => [v.title, v.steps.length, v.ingredients.flatMap((g) => g.items)]);

test('variantes: cada preparación con sus pasos, ingredientes comunes + propios y notas', () => {
	assert.deepStrictEqual(summary(VARIANTS), [
		['Preparación en olla', 1, ['1 cebolla', '700 ml. de caldo']],
		['Preparación (THERMOMIX)', 2, ['1 cebolla', '500 ml. de caldo']],
	]);
	const [pot, tm] = parseRecipe(VARIANTS).variants;
	assert.deepStrictEqual(pot.ingredients.map((g) => g.title), ['', 'Caldo']);
	assert.deepStrictEqual(tm.ingredients.map((g) => g.title), ['', 'Ingredientes para Thermomix']);
	assert.strictEqual(pot.notes, '- Congela bien.');
	assert.match(tm.notes, /Congela bien[\s\S]*cestillo/);
});

test('variantes: numeradas, plato A/B, y una sin nombre junto a otra con nombre', () => {
	const two = (a, b) => summary(`# Ingredientes\n- 1 huevo\n\n# ${a}\n- Uno.\n\n# ${b}\n- Dos.\n`).map((v) => v[0]);
	for (const [a, b] of [['Preparación 1', 'Preparación 2'], ['Preparación plato A', 'Preparación plato B'],
		['Preparación', 'Preparación en Thermomix'], ['Method', 'Method for the oven']]) {
		assert.deepStrictEqual(two(a, b), [a, b]);
	}
	assert.deepStrictEqual(two('Preparación A', 'Preparación\u0301n rara'), ['Preparación A'], 'otro título no es una preparación');
	assert.deepStrictEqual(two('Preparación', 'Preparación:'), ['Preparación'], 'el mismo título repetido se une');
});

test('variantes: revisión de formato', () => {
	const fm = { tags: ['receta/sopa'], comensales: 2 };
	const head = '---\ntags:\n  - receta/sopa\n---\n\n';
	assert.deepStrictEqual(lintRecipe(head + VARIANTS, fm), []);
	const issues = lintRecipe(head + '# Ingredientes A\n- 1 huevo\n\n# Ingredientes horno\n- \n\n# Preparación A\n- Batir.\n\n# Preparación B\n- Hornear 40 minutos.\n\n# Preparación C\n- \n', fm);
	assert.strictEqual(issues.length, 4);
	assert.match(issues[0], /«# Preparación B» no tiene ingredientes/);
	assert.match(issues[1], /«# Preparación C» está vacía/);
	assert.match(issues[2], /«# Ingredientes horno» no coincide/);
	assert.match(issues[3], /^Preparación B · Paso 1: «40 minutos»/);
});

test('variantes: varias listas de ingredientes con una sola preparación', () => {
	const md = '# Ingredientes\n- 1 ajo\n\n# Ingredientes de soja y miel\n- 10 g. de miel\n\n# Ingredientes Mostaza\n- 20 g. de mostaza\n\n# Preparación\n- Mezclar.\n- Marinar 30 minutos.\n';
	assert.deepStrictEqual(summary(md), [
		['Soja y miel', 2, ['1 ajo', '10 g. de miel']],
		['Mostaza', 2, ['1 ajo', '20 g. de mostaza']],
	]);
	assert.strictEqual(lintRecipe(md, null).filter((i) => /30 minutos/.test(i)).length, 1, 'los pasos comunes se revisan una vez');
	const one = '# Ingredientes\n- 1 ajo\n\n# Ingredientes extra\n- 1 limón\n\n# Preparación\n- Mezclar.\n';
	assert.deepStrictEqual(summary(one), [['Preparación', 1, ['1 ajo', '1 limón']]], 'con una sola lista con nombre no hay nada que elegir');
});

const SAUCES = `# Salsas

## Salsa holandesa

### Ingredientes
#### Base
- 3 yemas

### Preparación en olla
- Montar **10 min.**

### Preparación en Thermomix
- Mezclar (6 min. / vel. 4 / 70 ºC).

### Notas
- Servir templada.

## Salsa rosa

### Ingredientes
- 200 g. de mayonesa

### Preparación
- Mezclar.

# Notas
- Duran 2 días.
`;

test('varias recetas en una nota, con variantes y notas generales', () => {
	const up = SAUCES.replace('# Salsas\n\n', '').replace(/^##/gm, '#'); // sin el título general
	for (const md of [SAUCES, up]) {
		const recipes = parseRecipes(md);
		assert.deepStrictEqual(recipes.map((r) => [r.title, r.variants.map((v) => v.title)]), [
			['Salsa holandesa', ['Preparación en olla', 'Preparación en Thermomix']],
			['Salsa rosa', ['Preparación']],
		]);
		assert.deepStrictEqual(recipes[0].ingredients.map((g) => [g.title, g.items]), [['Base', ['3 yemas']]]);
		assert.strictEqual(recipes[0].notes, '- Servir templada.\n\n- Duran 2 días.');
		assert.strictEqual(recipes[1].notes, '- Duran 2 días.');
		assert.deepStrictEqual(lintRecipe('---\ntags:\n  - receta/salsa\n---\n\n' + md, { tags: ['receta/salsa'], comensales: 4 }), []);
	}
});

test('varias recetas: títulos repetidos, título único y secciones que solo son contenido', () => {
	const one = '## Ingredientes\n- 1 huevo\n\n## Preparación\n- Batir.\n';
	assert.strictEqual(parseRecipes('# Tortilla\n' + one).length, 1);
	assert.deepStrictEqual(parseRecipes('# A\n' + one + '\n# A\n' + one).map((r) => r.key), ['a#1', 'a#2']);
	const notes = parseRecipes('# Ingredientes\n- 1 huevo\n\n# Preparación\n- Batir.\n\n# Notas\n## Preparación antigua\n- Otra.\n');
	assert.strictEqual(notes.length, 1);
	assert.match(notes[0].notes, /Preparación antigua/);
});

test('varias recetas: la revisión dice en cuál está el problema', () => {
	const issues = lintRecipe('# Rosa\n## Ingredientes\n- 1 huevo\n\n# Verde\n## Ingredientes\n- 1 ajo\n\n## Preparación\n- Cocer 10 minutos.\n', null);
	assert.ok(issues.includes('Rosa · Falta la sección «## Preparación» (obligatoria).'));
	assert.ok(issues.some((i) => /^Verde · Paso 1: «10 minutos»/.test(i)));
});
