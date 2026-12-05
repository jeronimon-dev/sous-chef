// Genera las páginas del plugin con una demo que usa el src/sous-chef.js y styles.css reales:
//   docs/index.html     (español, desde page.es.html + receta-de-ejemplo.md)
//   docs/en/index.html  (inglés, desde page.en.html + example-recipe.md)
// Uso: node docs/build.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const main = read('src/sous-chef.js').replace(/<\/script/gi, '<\\/script');
const css = read('styles.css').replace(/<\/style/gi, '<\\/style');
const pageCss = read('docs/page.css');
const demo = read('docs/demo.js');

function build(template, recipeFile, out) {
	let html = read(template);
	const put = (marker, value) => {
		if (!html.includes(marker)) throw new Error(`Falta ${marker} en ${template}`);
		html = html.split(marker).join(value);
	};
	// El orden importa: primero se mete la demo, que contiene los marcadores de la receta y el plugin.
	put('/*@@DEMO@@*/', demo);
	put('/*@@PAGECSS@@*/', pageCss);
	put('/*@@CSS@@*/', css);
	put('/*@@RECIPE@@*/', JSON.stringify(read(recipeFile)).replace(/<\//g, '<\\/'));
	put('/*@@MAIN@@*/', main);
	const dest = path.join(__dirname, out);
	fs.mkdirSync(path.dirname(dest), { recursive: true });
	fs.writeFileSync(dest, html);
	console.log(`docs/${out}`, Math.round(html.length / 1024), 'KB');
}

build('docs/page.es.html', 'docs/receta-de-ejemplo.md', 'index.html');
build('docs/page.en.html', 'docs/example-recipe.md', 'en/index.html');
