# Obsidian Sample Plugin

This is a sample plugin for Obsidian (https://obsidian.md).

This project uses TypeScript to provide type checking and documentation.
The repo depends on the latest plugin API (obsidian.d.ts) in TypeScript Definition format, which contains TSDoc comments describing what it does.

This sample plugin demonstrates some of the basic functionality the plugin API can do.

- Adds a ribbon icon, which shows a Notice when clicked.
- Adds a command "Open modal (simple)" which opens a Modal.
- Adds a plugin setting tab to the settings page.
- Registers a global click event and outputs a Notice on click.
- Registers a global interval which logs 'setInterval' to the console.

## First time developing plugins?

Quick starting guide for new plugin devs:

- Check if [someone already developed a plugin for what you want](https://obsidian.md/plugins)! There might be an existing plugin similar enough that you can partner up with.
- Make a copy of this repo as a template with the "Use this template" button (login to GitHub if you don't see it).
- Clone your repo to a local development folder. For convenience, you can place this folder in your `.obsidian/plugins/your-plugin-name` folder.
- Install NodeJS, then run `npm i` in the command line under your repo folder.
- Run `npm run dev` to compile your plugin from `src/main.ts` to `main.js`.
- Make changes to `src/main.ts` (or create new `.ts` files). Those changes should be automatically compiled into `main.js`.
- Reload Obsidian to load the new version of your plugin.
- Enable plugin in settings window.
- For updates to the Obsidian API run `npm update` in the command line under your repo folder.

## Releasing new releases

- Update your `manifest.json` with your new version number, such as `1.0.1`, and the minimum Obsidian version required for your latest release.
- Update your `versions.json` file with `"new-plugin-version": "minimum-obsidian-version"` so older versions of Obsidian can download an older version of your plugin that's compatible.
- Create new GitHub release using your new version number as the "Tag version". Use the exact version number, don't include a prefix `v`. See here for an example: https://github.com/obsidianmd/obsidian-sample-plugin/releases
- Upload the files `manifest.json`, `main.js`, `styles.css` as binary attachments. Note: The manifest.json file must be in two places, first the root path of your repository and also in the release.
- Publish the release.

> You can simplify the version bump process by running `npm version patch`, `npm version minor` or `npm version major` after updating `minAppVersion` manually in `manifest.json`.
> The command will bump version in `manifest.json` and `package.json`, and add the entry for the new version to `versions.json`

## Adding your plugin to the community plugin list

- Check the [plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines).
- Publish an initial version.
- Make sure you have a `README.md` file in the root of your repo.
- Make a pull request at https://github.com/obsidianmd/obsidian-releases to add your plugin.

## How to use

- Clone this repo.
- Make sure your NodeJS is at least v18 (`node --version`).
- `npm i` to install dependencies.
- `npm run dev` to start compilation in watch mode.

## Insertar iconos de campeones

En el editor, haz clic derecho, abre **League of Legends** y selecciona **Insertar icono de campeón**, **Insertar splash art**, **Insertar habilidad de campeón**, **Insertar icono de objeto**, **Insertar icono de hechizo de invocador**, **Insertar icono de runa** o **Configurar runas**. Para insertar un splash art, elige primero el campeón y después uno de sus aspectos. Para objetos, elige primero Español o English; después busca y selecciona uno para insertar su imagen Markdown en la posición del cursor. La opción de runas permite buscar una runa e insertar su icono individual. La opción de habilidades permite elegir un campeón y después insertar el icono de su pasiva o de sus habilidades Q, W, E y R. Si hay objetos repetidos, se conserva el registro con el ID más bajo y se eliminan las etiquetas del nombre. Los hechizos de invocador disponibles son Heal, Ghost, Smite, Barrier, Exhaust, Clarity, Snow Ball, Flash, Teleport, Cleanse e Ignite. El configurador de runas permite crear una página completa en español con dos ramas y los tres fragmentos; se inserta en la nota como una cuadrícula con todos los iconos y las selecciones resaltadas. Para modificarla, selecciona **Editar** en la propia página. Elige las ramas, las runas y los fragmentos directamente en el bloque y selecciona **Guardar cambios**. Las listas se cargan desde Data Dragon, por lo que se necesita conexión a Internet. El buscador de objetos usa la versión más reciente publicada por Riot al cargar el catálogo y muestra los objetos disponibles en la tienda de la Grieta del Invocador.

## Comandos slash y widgets de build

Usa `/banner` o **League of Legends → Insertar banner de campeón** para elegir un campeón y un aspecto. Haz doble clic sobre el banner en la nota para mover o ampliar la imagen y pulsa **Guardar**.

Usa `/elo plata` o `/position jungla` para insertar un icono como imagen, y `/emoji elo plata` o `/emoji position jungla` para insertarlo en línea. El menú **League of Legends** del editor también permite insertar ambos tipos de imagen. Los emblemas y los iconos de posición se cargan desde CommunityDragon al mostrarse.

En **Vista previa en vivo**, los emojis insertados con `/emoji` y `/ability-emoji` se muestran como iconos en línea mientras escribes.

El icono **Insertar Widget** de la barra izquierda abre una ventana con todos los widgets disponibles. Selecciona uno para insertarlo en la nota activa en modo edición.

En los widgets independientes de runas, orden de habilidades y tier list, pulsa **Editar** para cambiar el título. Si guardas el campo **Título** vacío, el encabezado desaparece.

Para insertar una página de runas interactiva, selecciona **Insertar Widget → Página de runas**. En **Vista previa en vivo** o **Modo lectura**, pulsa **Editar** y elige las ramas pulsando los iconos encima de cada columna. Selecciona las runas en la misma cuadrícula y pulsa **Guardar** para actualizar la nota.

Escribe `/` en el editor para abrir las sugerencias del plugin. Puedes usar `/champion`, `/full`, `/splash`, `/emoji`, `/ability`, `/ability-emoji`, `/item`, `/rune` y `/spell`. Añade texto después del comando para buscar por nombre. `/emoji` busca campeones, habilidades (con `/ability-emoji`), objetos, runas y hechizos y los inserta como imágenes pequeñas en línea. Puedes limitar la búsqueda con categorías, por ejemplo `/emoji rune electrocuto`, `/emoji item espada`, `/emoji spell flash` o `/emoji champion ahri`.

Los comandos de campeón insertan iconos cuadrados, splash arts o emojis visuales.

### Página de build

Selecciona **Insertar Widget → Página de build** para insertar la página. En vista previa en vivo o en modo lectura, selecciona **Editar build** para elegir un campeón. Cada sección tiene botones para añadir y editar variantes directamente en el bloque. Puedes configurar runas, hechizos, objetos y el orden de habilidades, además de añadir notas a cada variante.

En **Editar build**, usa **Elegir aspecto** para seleccionar el splash art del campeón y ajusta su recorte con **Encuadre del splash art**. El aspecto se guarda con **Guardar build**.

Pulsa **Editar build** para mostrar los controles de las variantes. Usa **Editar variante** para cambiar los objetos, hechizos o habilidades en su propia sección. Para objetos y hechizos, usa **Añadir** para abrir el buscador y pulsa un icono para quitarlo. Para runas, pulsa **Editar runas** y edita la cuadrícula. Usa **Aplicar** o **Aplicar runas** para incorporar esos cambios al build y **Guardar build** para guardarlos en la nota y volver al modo consulta.

**Añadir variante** crea una variante vacía en la sección. Puedes añadir hasta cuatro variantes por sección.

El buscador del build filtra los objetos según la sección. **Botas** muestra botas, **Componentes** muestra piezas con una receta disponible y **Objetos iniciales** muestra compras de hasta 500 de oro sin receta. **Objetos principales** y **Objetos situacionales** muestran objetos terminados para que puedas clasificarlos según tu build.

Al pulsar **Editar build**, puedes escribir las notas de cada variante en su recuadro punteado. Las notas se guardan al pulsar **Guardar build**.

Para quitar una variante, selecciónala, pulsa **Eliminar** en su sección y confirma. La sección conserva su altura al eliminarla.

### Tier list de campeones

En la barra izquierda, selecciona **Insertar Widget → Tier list de campeones**. Selecciona **Editar** para abrir el catálogo y los controles de cada tier. Puedes cambiar su nombre y color, añadir filas o eliminarlas. Los campeones de una fila eliminada vuelven al catálogo. Busca y arrastra retratos para clasificarlos, moverlos o reordenarlos. Selecciona **Guardar lista** para guardar los cambios y cerrar el catálogo.

## Insertar imágenes en Excalidraw

Con el plugin comunitario de Excalidraw activado, abre un dibujo y selecciona el icono de League of Legends en la barra lateral o ejecuta **Insertar imagen en Excalidraw** desde la paleta de comandos. Elige una categoría y busca la imagen por nombre. Los splash arts también permiten elegir el aspecto.

El catálogo incluye iconos de campeones, habilidades, objetos, runas, ramas, fragmentos, hechizos de invocador, rangos y posiciones. Excalidraw guarda el enlace de Data Dragon (Riot Games) o CommunityDragon en el dibujo y carga la imagen desde internet, sin crear un adjunto en la bóveda. Puedes moverla o cambiar su tamaño en el lienzo.

## Manually installing the plugin

- Copy over `main.js`, `styles.css`, `manifest.json` to your vault `VaultFolder/.obsidian/plugins/your-plugin-id/`.

## Improve code quality with eslint

- [ESLint](https://eslint.org/) is a tool that analyzes your code to quickly find problems. You can run ESLint against your plugin to find common bugs and ways to improve your code.
- This project already has eslint preconfigured, you can invoke a check by running`npm run lint`
- Together with a custom eslint [plugin](https://github.com/obsidianmd/eslint-plugin) for Obsidan specific code guidelines.
- A GitHub action is preconfigured to automatically lint every commit on all branches.

## Funding URL

You can include funding URLs where people who use your plugin can financially support it.

The simple way is to set the `fundingUrl` field to your link in your `manifest.json` file:

```json
{
	"fundingUrl": "https://buymeacoffee.com"
}
```

If you have multiple URLs, you can also do:

```json
{
	"fundingUrl": {
		"Buy Me a Coffee": "https://buymeacoffee.com",
		"GitHub Sponsor": "https://github.com/sponsors",
		"Patreon": "https://www.patreon.com/"
	}
}
```

## API Documentation

See https://docs.obsidian.md
