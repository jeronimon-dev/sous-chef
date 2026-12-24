# Sous Chef

*Tu ayudante de cocina en Obsidian.* · [Read in English](README.md)

**[Prueba la demo →](https://jeronimon-dev.github.io/sous-chef/)** No es un vídeo ni una maqueta: es el código real del plugin funcionando en tu navegador.

Plugin de Obsidian para cocinar con el móvil o la tableta en la encimera: muestra la receta **paso a paso en tarjetas grandes**, lanza **temporizadores** desde los pasos y **mantiene la pantalla encendida** mientras cocinas.

Funciona en iPhone, iPad, Android y escritorio. Habla el idioma de Obsidian: español si lo tienes en español, inglés en cualquier otro caso. Las recetas se pueden escribir en cualquiera de los dos.

## Qué hace

- **Ingredientes primero**: una tarjeta con todos los ingredientes (agrupados si la receta tiene subsecciones) para ir marcándolos mientras los preparas.
- **Un paso por tarjeta**, con letra grande. Debajo, atenuado, se ve el **siguiente paso**.
- **Navegación** con los botones *Anterior / Siguiente*, deslizando el dedo o con las flechas del teclado.
- **Temporizadores** con cuenta atrás: varios a la vez, siempre visibles en la parte de arriba aunque cambies de paso. Se pueden pausar, sumar un minuto o cancelar. Al terminar suenan y parpadean hasta que los paras.
- **Pantalla siempre encendida** mientras el modo cocina está abierto (el icono ☀️ de la esquina lo indica).
- **Varias recetas en una nota** (salsas, guarniciones…) y **varias formas de hacer la misma** (olla, Thermomix…): el modo cocina te deja elegir.
- **Notas** de la receta al final.
- **Revisión de formato**: un comando lista las recetas que no cumplen el formato y por qué.

## ¿Cocinas con él?

Me encantará saber qué tal. Si te gusta Sous Chef, [deja una estrella en GitHub](https://github.com/jeronimon-dev/sous-chef). Si algo no funciona o echas algo en falta, [cuéntamelo en un issue](https://github.com/jeronimon-dev/sous-chef/issues/new): en español o en inglés, y vale con un par de líneas.

## Formato de una receta

Una receta es una nota normal de Markdown con, **como mínimo**, estas dos secciones, cada una con una lista:

```markdown
# Ingredientes
- 600 g. de harina de fuerza
- 2 cebollas

# Preparación
- Picar las **2 cebollas**.
- Hornear a 200 ºC durante **35-40 min.**
```

| Sección | ¿Obligatoria? | Qué contiene |
|---|---|---|
| `# Ingredientes` | **Sí** | Lista de ingredientes. Se pueden agrupar con subtítulos (`## Masa`, `## Relleno`). |
| `# Preparación` | **Sí** | Lista de pasos: **cada punto de la lista es una tarjeta**. También admite subtítulos. |
| `# Notas` | No | Texto libre que se muestra en la última tarjeta. |

Si falta alguna de las obligatorias, el modo cocina no arranca y explica qué falta.

También se reconocen los encabezados en inglés (`# Ingredients`, `# Instructions` / `# Method` / `# Directions`, `# Notes`) y los sinónimos *Elaboración*, *Instrucciones* y *Pasos*.

Opcionalmente, en las propiedades (frontmatter) se puede indicar `comensales`, que se muestra en la tarjeta de ingredientes, y un tag `receta/<tipo>`.

### Varias preparaciones de una misma receta

Si la receta tiene más de una sección de preparación, el modo cocina empieza preguntando cuál quieres. Ponles un nombre después de la palabra *Preparación*: `# Preparación 1` y `# Preparación 2`, `# Preparación plato A` y `# Preparación plato B`, `# Preparación en horno` y `# Preparación en Thermomix`…

```markdown
# Ingredientes
- 800 g. de calabaza
- 1 cebolla

# Ingredientes en olla
- 700 ml. de caldo

# Ingredientes en Thermomix
- 500 ml. de caldo

# Preparación en olla
- Cocer todo a fuego medio **25 min.**

# Preparación en Thermomix
- Cocinar todo (25 min. / vel. 1 / 100 ºC).

# Notas
- Se congela bien.
```

- **`# Ingredientes`** son los comunes: salen en todas las preparaciones.
- **`# Ingredientes <nombre>`** se **añaden** a los comunes solo en la preparación con ese nombre. Si un ingrediente cambia de cantidad, sácalo de los comunes y ponlo en cada variante. Si no comparten nada, no hace falta la sección común.
- **`# Notas <nombre>`** funciona igual.
- Si solo cambian los ingredientes (tres marinadas que se preparan igual), pon varias secciones `# Ingredientes <nombre>` y **una sola `# Preparación`**: se elige entre las listas y los pasos son los mismos.
- El nombre tiene que coincidir, pero dan igual las mayúsculas, las tildes y los nexos (*en, con, para, de…*).
- Para las **partes de una misma preparación** (masa, relleno…), usa subtítulos `##` dentro de `# Preparación`: cada `# Preparación …` es una alternativa.

### Varias recetas en una nota

Para recetas pequeñas que quieres tener juntas, como unas salsas, pon cada una bajo su título y baja un nivel las secciones:

```markdown
# Salsa holandesa
## Ingredientes
- 3 yemas
- 200 g. de mantequilla

## Preparación en cazo
- Montar las **3 yemas** al baño maría y añadir la **mantequilla** fundida.

## Preparación en Thermomix
- Mezclarlo todo (6 min. / vel. 4 / 70 ºC).

# Salsa rosa
## Ingredientes
- 200 g. de mayonesa
- 40 g. de kétchup

## Preparación
- Mezclar la **mayonesa** y el **kétchup**.

# Notas
- Se conservan 2 días en la nevera.
```

- El modo cocina pregunta primero la receta y después, si tiene varias, la preparación. El botón de lista de la cabecera cambia de receta en cualquier momento: cada una recuerda su paso y sus ingredientes marcados, y los temporizadores de todas siguen a la vista.
- Es una receta **cualquier título que contenga directamente ingredientes y preparación**, sea cual sea su nivel: también vale `# Salsas` → `## Salsa rosa` → `### Ingredientes`.
- Los ingredientes y los pasos no se comparten entre recetas. Las notas de cada receta van dentro de ella; un `# Notas` general sale en todas.
- Las propiedades (`comensales`, tags) son de la nota entera. Si dos recetas necesitan valores distintos, mejor en notas separadas.

### Dónde guardar las recetas

En una carpeta llamada **`Recetas`** o **`Recipes`** en la raíz de la bóveda (puede tener subcarpetas). El modo cocina funciona con cualquier nota esté donde esté, pero la revisión de todas las recetas solo mira dentro de esas carpetas, y *Nueva receta* las crea ahí.

### Plantilla

El comando **«Nueva receta (con la plantilla)»** crea una nota en la carpeta `Recetas` con esta estructura:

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

También puedes copiarla a tu carpeta de plantillas y usarla con el plugin básico *Plantillas* o con *Templater*.

## Temporizadores

Un paso tiene temporizador cuando incluye un tiempo marcado de una de estas dos formas:

1. **Tiempo en negrita**, sin nada más dentro de la negrita:
   `Hornear a 200 ºC durante **35-40 min.**`
2. **Notación Thermomix** `(tiempo / velocidad / temperatura)`: el tiempo se detecta solo.
   `Sofreír (18-20 min. / vel. cuchara / Varoma)`

Detalles:

- Unidades: `s.`, `min.`, `h.` (también `segundos`, `minutos`, `horas`). Se pueden combinar: `**1 h. 30 min.**`.
- **Rangos** (`**35-40 min.**`): el temporizador empieza con el mínimo y, al terminar, ofrece un botón para añadir lo que falta hasta el máximo.
- Los tiempos de menos de 20 segundos no generan temporizador.
- Un tiempo que no está en negrita (*«hornear 40 minutos»*) no tiene temporizador; la revisión de formato lo señala.

| ❌ No tiene temporizador | ✅ Sí tiene temporizador |
|---|---|
| `Hornear durante 35-40 minutos` | `Hornear durante **35-40 min.**` |
| `Reposar 1 hora` | `Reposar **1 h.**` |

## Cómo se usa

Abre una receta y entra en el modo cocina de cualquiera de estas formas:

- el icono del **gorro de chef** en la cabecera de la nota o en la barra lateral;
- el comando **«Cocinar la receta actual»**;
- en el menú de la nota (o mantener pulsado sobre ella en el explorador), **«Cocinar con Sous Chef»**.

Para salir, la ✕ de arriba a la izquierda.

### Comandos

| Comando | Qué hace |
|---|---|
| Cocinar la receta actual | Abre el modo cocina con la nota activa. |
| Nueva receta (con la plantilla) | Crea una receta vacía en `Recetas/`. |
| Revisar el formato de las recetas | Lista las recetas con problemas de formato. |
| Revisar el formato de la receta actual | Lo mismo, solo para la nota abierta. |
| Parar las alarmas | Silencia los temporizadores que están sonando. |

### Revisión de formato

Comprueba las notas de las carpetas `Recetas` y `Recipes` (con sus subcarpetas; no recorre el resto de la bóveda). La versión *de la receta actual* sirve para cualquier nota. Revisa:

- que estén las secciones obligatorias y no estén vacías;
- el tag de tipo y los comensales;
- los tiempos sin marcar (que se quedarían sin temporizador);
- la notación Thermomix (que tenga tiempo, velocidad y temperatura, y `N/A` en vez de `0 ºC`);
- que cada preparación tenga ingredientes y que los nombres de las variantes coincidan;
- las líneas en blanco alrededor de los encabezados.

Ignora las notas con el tag `referencia` (o `reference`) y las que tienen *borrador*, *pasar a limpio* o *draft* en el nombre.

## Limitaciones conocidas

- **Avisos con Obsidian cerrado**: un plugin no puede enviar notificaciones del sistema. Los temporizadores suenan mientras Obsidian está abierto (para eso la pantalla se mantiene encendida). Si sales de la app, la cuenta sigue bien y al volver verás si ha terminado.
- **Pantalla encendida**: si el icono de la esquina se convierte en una luna, el dispositivo no lo ha permitido; tócalo para reintentar.
- **Vibración**: iOS no permite vibrar desde Obsidian.
- El progreso (paso actual e ingredientes marcados) se recuerda mientras Obsidian esté abierto, no entre sesiones.

## Instalación

En Obsidian, abre **Ajustes → Plugins de la comunidad → Explorar**, busca **Sous Chef**, instálalo y actívalo. O abre [su página en el directorio de plugins](https://community.obsidian.md/plugins/sous-chef) y elige *Add to Obsidian*.

Para instalarlo a mano, descarga `main.js`, `manifest.json` y `styles.css` de la [última versión](../../releases/latest) en `<tu vault>/.obsidian/plugins/sous-chef/`, recarga Obsidian y activa *Sous Chef*.

## Contribuir

Se agradecen issues y pull requests: mira [CONTRIBUTING.md](CONTRIBUTING.md) (en inglés).

## Licencia

[MIT](LICENSE)
