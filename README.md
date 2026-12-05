# Sous Chef

*Your kitchen assistant in Obsidian.* · [Leer en español](README.es.md)

**[Try the live demo →](https://jeronimon-dev.github.io/sous-chef/)**

Sous Chef turns a recipe note into a **step-by-step cooking view** for your phone or tablet on the kitchen counter: big cards, **timers** that come straight from the recipe, and a **screen that stays on** while you cook.

Works on iPhone, iPad, Android and desktop.

> The interface is currently in Spanish. Recipes can use Spanish or English headings.

## Features

- **Ingredients first**: a card with every ingredient (grouped if the recipe has subsections) to tick off as you prepare them.
- **One step per card**, in large type, with the **next step** shown below.
- **Navigation** with *Previous / Next* buttons, swipes or the arrow keys.
- **Timers** with countdown: several at once, always visible at the top while you move between steps. Pause, add a minute or cancel. When they finish they ring and flash until you stop them.
- **Screen always on** while the cooking view is open.
- **Recipe notes** on the last card.
- **Format check**: a command lists the recipes that don't follow the format, and why.

## Recipe format

A recipe is a normal Markdown note with, **at least**, these two sections, each with a list:

```markdown
# Ingredientes
- 600 g. de harina de fuerza
- 2 cebollas

# Preparación
- Picar las **2 cebollas**.
- Hornear a 200 ºC durante **35-40 min.**
```

| Section | Required | Contents |
|---|---|---|
| `# Ingredientes` / `# Ingredients` | **Yes** | List of ingredients. Group them with subheadings (`## Dough`, `## Filling`). |
| `# Preparación` / `# Instructions`, `# Method`, `# Directions` | **Yes** | List of steps: **each list item is one card**. Subheadings allowed. |
| `# Notas` / `# Notes` | No | Free text shown on the last card. |

If a required section is missing, the cooking view doesn't start and explains what's missing.

Optionally, the note's properties can include `comensales` (servings), shown on the ingredients card, and a `receta/<type>` tag.

### Template

The **«Nueva receta (con la plantilla)»** command creates a note in the `Recetas` folder with this structure:

```markdown
---
tags:
  - receta/
comensales:
---

# Ingredientes
- 

# Preparación
- 

# Notas
```

You can also copy it to your templates folder and use it with the core *Templates* plugin or with *Templater*.

## Timers

A step gets a timer when it contains a time marked in one of these two ways:

1. **Time in bold**, with nothing else inside the bold: `Bake at 200 ºC for **35-40 min.**`
2. **Thermomix notation** `(time / speed / temperature)`: the time is detected automatically: `Sauté (18-20 min. / vel. cuchara / Varoma)`

Details:

- Units: `s.`, `min.`, `h.` (also `segundos`, `minutos`, `horas`). They can be combined: `**1 h. 30 min.**`.
- **Ranges** (`**35-40 min.**`): the timer starts with the minimum and, when it rings, offers a button to add the rest up to the maximum.
- Times under 20 seconds don't create a timer.
- A time that isn't in bold (*"bake for 40 minutes"*) has no timer; the format check points it out.

## Usage

Open a recipe and start cooking in any of these ways:

- the **chef's hat** icon in the note header or in the ribbon;
- the **«Cocinar la receta actual»** command;
- **«Cocinar con Sous Chef»** in the note's menu (or long-press it in the file explorer).

### Commands

| Command | What it does |
|---|---|
| Cocinar la receta actual | Opens the cooking view for the active note. |
| Nueva receta (con la plantilla) | Creates an empty recipe in `Recetas/`. |
| Revisar el formato de las recetas | Lists recipes with format problems. |
| Revisar el formato de la receta actual | The same, for the open note only. |
| Parar las alarmas | Silences ringing timers. |

The format check looks at notes in the `Recetas` folder and notes with a `receta/…` tag. It skips notes tagged `referencia` and notes with *borrador* or *pasar a limpio* in their name.

## Known limitations

- **Alerts with Obsidian closed**: plugins can't send system notifications. Timers ring while Obsidian is open (that's why the screen stays on). If you leave the app the countdown stays correct, and you'll see whether it finished when you come back.
- **Screen on**: uses the standard *Wake Lock* API and, when the device doesn't support it, an invisible looping video. If the corner icon shows a moon, tap it to retry.
- **Vibration**: iOS doesn't allow vibration from Obsidian.
- Progress (current step and ticked ingredients) is kept while Obsidian is open, not between sessions.

## Installation

Until it's listed in **Settings → Community plugins**, install it manually: download `main.js`, `manifest.json` and `styles.css` from the [latest release](../../releases/latest) into `<your vault>/.obsidian/plugins/sous-chef/`, reload Obsidian and enable *Sous Chef*.

## Development

Plain JavaScript, no build step: edit `main.js` and `styles.css` directly.

```bash
npm test                                   # parser, timers and format check
npm run docs                               # rebuild docs/index.html (page with a live demo)
sh scripts/install.sh "/path/to/vault"     # copy the plugin into a vault to try it
```

`docs/index.html` is the project page; it embeds the real `main.js` and `styles.css` to run a live demo.

## License

[MIT](LICENSE)
