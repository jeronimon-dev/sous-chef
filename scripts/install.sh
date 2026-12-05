#!/bin/sh
# Copia el plugin a un vault para probarlo. Antes: npm run build (genera main.js).
# Uso: sh scripts/install.sh "/ruta/al/vault"   (o define OBSIDIAN_VAULT)
set -e
VAULT="${1:-$OBSIDIAN_VAULT}"
if [ -z "$VAULT" ] || [ ! -d "$VAULT/.obsidian" ]; then
	echo "Indica la carpeta del vault (la que contiene .obsidian):"
	echo "  sh scripts/install.sh \"/ruta/al/vault\""
	exit 1
fi
DEST="$VAULT/.obsidian/plugins/sous-chef"
mkdir -p "$DEST"
cp main.js manifest.json styles.css "$DEST/"
echo "Instalado en $DEST. Recarga Obsidian para ver los cambios."
