# Sous Chef

*Your kitchen assistant in Obsidian.* · [Leer en español](README.es.md)

**[Try the live demo →](https://jeronimon-dev.github.io/sous-chef/en/)** It isn't a video or a mockup: it's the real plugin code running in your browser.

Sous Chef turns a recipe note into a **step-by-step cooking view** for your phone or tablet on the kitchen counter: big cards, **timers** that come straight from the recipe, and a **screen that stays on** while you cook.

Works on iPhone, iPad, Android and desktop.

> The interface follows Obsidian's language: Spanish if Obsidian is in Spanish, English otherwise. Recipes can be written in either language.

## Features

- **Ingredients first**: a card with every ingredient (grouped if the recipe has subsections) to tick off as you prepare them.
- **One step per card**, in large type, with the **next step** shown below.
- **Navigation** with *Previous / Next* buttons, swipes or the arrow keys.
- **Timers** with countdown: several at once, always visible at the top while you move between steps. Pause, add a minute or cancel. When they finish they ring and flash until you stop them.
- **Screen always on** while the cooking view is open.
- **Several recipes in one note** (sauces, sides…) and **several ways to make the same one** (pot, Thermomix…): the cooking view lets you choose.
- **Recipe notes** on the last card.
- **Format check**: a command lists the recipes that don't follow the format, and why.

## Do you cook with it?

I'd love to hear how it goes. If you like Sous Chef, [leave a star on GitHub](https://github.com/jeronimon-dev/sous-chef). If something doesn't work or you're missing something, [tell me in an issue](https://github.com/jeronimon-dev/sous-chef/issues/new): in English or Spanish, short is fine.

## Recipe format

A recipe is a normal Markdown note with, **at least**, these two sections, each with a list:

```markdown
# Ingredients
- 600 g bread flour
- 2 onions

# Instructions
- Chop the **2 onions**.
- Bake at 200 ºC for **35-40 min**
```

| Section | Required | Contents |
|---|---|---|
| `# Ingredientes` / `# Ingredients` | **Yes** | List of ingredients. Group them with subheadings (`## Dough`, `## Filling`). |
| `# Preparación` / `# Instructions`, `# Method`, `# Directions` | **Yes** | List of steps: **each list item is one card**. Subheadings allowed. |
| `# Notas` / `# Notes` | No | Free text shown on the last card. |

If a required section is missing, the cooking view doesn't start and explains what's missing.

Optionally, the note's properties can include `servings` (or `comensales`), shown on the ingredients card, and a `recipe/<type>` (or `receta/<type>`) tag.

### Several versions of one recipe

If the recipe has more than one instructions section, the cooking view starts by asking which one you want. Name them after the section word: `# Instructions 1` and `# Instructions 2`, `# Instructions for dish A` and `# Instructions for dish B`, `# Instructions in the oven` and `# Instructions with Thermomix`…

```markdown
# Ingredients
- 800 g pumpkin
- 1 onion

# Ingredients for the pot
- 700 ml stock

# Ingredients for Thermomix
- 500 ml stock

# Instructions for the pot
- Simmer everything for **25 min**

# Instructions for Thermomix
- Cook everything (25 min / speed 1 / 100 ºC).

# Notes
- It freezes well.
```

- **`# Ingredients`** are shared: they appear in every version.
- **`# Ingredients <name>`** are **added** to the shared ones, only in the version with that name. If an amount changes, take that ingredient out of the shared list and put it in each version. If nothing is shared, you don't need the shared section.
- **`# Notes <name>`** works the same way.
- If only the ingredients change (three marinades made the same way), write several `# Ingredients <name>` sections and **a single `# Instructions`**: you choose between the lists and the steps are the same.
- Names must match, ignoring case, accents and linking words (*in, with, for, the*).
- For **parts of the same version** (dough, filling…), use `##` subheadings inside `# Instructions`: each `# Instructions …` is an alternative.

### Several recipes in one note

For small recipes you want to keep together, such as sauces, put each one under its own heading and move the sections down one level:

```markdown
# Hollandaise
## Ingredients
- 3 egg yolks
- 200 g butter

## Instructions for the pan
- Whisk the **3 egg yolks** over simmering water and add the melted **butter**.

## Instructions for Thermomix
- Mix everything (6 min / speed 4 / 70 ºC).

# Cocktail sauce
## Ingredients
- 200 g mayonnaise
- 40 g ketchup

## Instructions
- Mix the **mayonnaise** and the **ketchup**.

# Notes
- They keep for 2 days in the fridge.
```

- The cooking view asks for the recipe first and then, if it has several, the version. The list button in the header switches recipes at any time: each one remembers its step and ticked ingredients, and the timers of all of them stay visible.
- A recipe is **any heading that directly contains ingredients and instructions**, whatever its level: `# Sauces` → `## Hollandaise` → `### Ingredients` works too.
- Ingredients and steps aren't shared between recipes. Each recipe's notes go inside it; a general `# Notes` appears in all of them.
- Properties (`servings`, tags) belong to the whole note. If two recipes need different values, keep them in separate notes.

### Where to keep your recipes

Keep them in a folder named **`Recipes`** or **`Recetas`** at the root of the vault (subfolders are fine). The cooking view works with any note wherever it is, but the format check for all recipes only looks inside those folders, and *New recipe* creates notes there.

### Template

The **New recipe (from the template)** command creates a note in the `Recipes` folder (`Recetas` in Spanish) with this structure:

```markdown
---
tags:
  - recipe/
servings:
---

# Ingredients
- 

# Instructions
- 

# Notes
```

You can also copy it to your templates folder and use it with the core *Templates* plugin or with *Templater*.

## Timers

A step gets a timer when it contains a time marked in one of these two ways:

1. **Time in bold**, with nothing else inside the bold: `Bake at 200 ºC for **35-40 min**`
2. **Thermomix notation** in parentheses, with `speed` or `vel.`: the time is detected automatically: `Sauté (18-20 min / speed 1 / Varoma)`

Details:

- Units: `s`, `sec`, `min`, `h`, `hr` (with or without a dot) or the full words in English or Spanish (`seconds`, `minutes`, `hours`, `segundos`, `minutos`, `horas`). They can be combined: `**1 h 30 min**`.
- **Ranges** (`**35-40 min**`): the timer starts with the minimum and, when it rings, offers a button to add the rest up to the maximum.
- Times under 20 seconds don't create a timer.
- A time that isn't in bold (*"bake for 40 minutes"*) has no timer; the format check points it out.

## Usage

Open a recipe and start cooking in any of these ways:

- the **chef's hat** icon in the note header or in the ribbon;
- the **Cook the current recipe** command;
- **Cook with Sous Chef** in the note's menu (or long-press it in the file explorer).

### Commands

| Command | What it does |
|---|---|
| Cook the current recipe | Opens the cooking view for the active note. |
| New recipe (from the template) | Creates an empty recipe in `Recipes/`. |
| Check the format of all recipes | Lists recipes with format problems. |
| Check the format of the current recipe | The same, for the open note only. |
| Stop the alarms | Silences ringing timers. |

The format check looks at the notes inside the `Recipes` and `Recetas` folders (subfolders included); it doesn't go through the rest of your vault. The *current recipe* version works on any note. It skips notes tagged `reference` (or `referencia`) and notes with *draft*, *borrador* or *pasar a limpio* in their name.

## Known limitations

- **Alerts with Obsidian closed**: plugins can't send system notifications. Timers ring while Obsidian is open (that's why the screen stays on). If you leave the app the countdown stays correct, and you'll see whether it finished when you come back.
- **Screen on**: if the corner icon turns into a moon, the device didn't allow keeping the screen on; tap it to retry.
- **Vibration**: iOS doesn't allow vibration from Obsidian.
- Progress (current step and ticked ingredients) is kept while Obsidian is open, not between sessions.

## Installation

In Obsidian, open **Settings → Community plugins → Browse**, search for **Sous Chef**, install it and enable it. Or open [its page in the plugin directory](https://community.obsidian.md/plugins/sous-chef) and choose *Add to Obsidian*.

To install it by hand instead, download `main.js`, `manifest.json` and `styles.css` from the [latest release](../../releases/latest) into `<your vault>/.obsidian/plugins/sous-chef/`, reload Obsidian and enable *Sous Chef*.

## Development

Plain JavaScript, no dependencies. The source is `src/sous-chef.js`; `npm run build` checks it and copies it to `main.js`, the file Obsidian loads (it isn't committed: releases build it). Edit `styles.css` directly.

```bash
npm test                                   # parser, timers and format check
npm run docs                               # rebuild docs/index.html and docs/en/index.html
npm run build                              # generate main.js from src/sous-chef.js
sh scripts/install.sh "/path/to/vault"     # copy the plugin into a vault to try it
```

To release, bump the version in `manifest.json`, `versions.json` and `package.json`, then push an annotated tag with the release notes as its message (`git tag -a 0.2.1`). The *Release* workflow tests the plugin, attests `main.js`, `manifest.json` and `styles.css`, and publishes the release.

`docs/index.html` (Spanish) and `docs/en/index.html` (English) are the project pages, built from `docs/page.es.html`, `docs/page.en.html`, `docs/page.css` and `docs/demo.js`. They embed the real `main.js` and `styles.css` to run a live demo.

## Contributing

Issues and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
