// Genera docs/index.html: la página del plugin con una demo que usa el main.js y styles.css reales.
// Uso: node docs/build.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const main = read('main.js');
const css = read('styles.css').replace(/<\/style/gi, '<\\/style');
const recipe = read('docs/receta-de-ejemplo.md');
let html = read('docs/page.template.html');
const put = (marker, value) => {
	if (!html.includes(marker)) throw new Error(`Falta ${marker} en la plantilla`);
	html = html.split(marker).join(value);
};
put('/*@@CSS@@*/', css);
put('/*@@RECIPE@@*/', JSON.stringify(recipe).replace(/<\//g, '<\\/'));
put('/*@@MAIN@@*/', main.replace(/<\/script/gi, '<\\/script'));
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('docs/index.html', Math.round(html.length / 1024), 'KB');
