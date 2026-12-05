// Genera main.js (el fichero que carga Obsidian) a partir de src/sous-chef.js.
// No hay compilación: se comprueba la sintaxis y se copia tal cual.
// Uso: npm run build
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const src = path.join(root, 'src', 'sous-chef.js');
execFileSync(process.execPath, ['--check', src], { stdio: 'inherit' });
fs.copyFileSync(src, path.join(root, 'main.js'));
console.log('main.js generado desde src/sous-chef.js');
