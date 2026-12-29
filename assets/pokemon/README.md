# Character assets

The companion reads assets directly from these folders. Each character has a `config.json` and one folder per animation state. A folder may contain `animation.gif` (or `sprite.gif`), `sprite.png`, or numbered transparent PNG frames (`0001.png`, `0002.png`, ...). PNG sequences advance at the FPS configured for that character. Missing states safely fall back to the built-in abstract placeholder.

Add artwork you have rights to use. Sprite files should be transparent PNG or GIF, centered consistently, and preferably similar in canvas size across animations. For example, place `0001.png`, `0002.png`, and `0003.png` in `totodile/walk/`. Restarting is not needed for changes to selected animations, but switching characters or reopening the companion reloads the assets.

No Pokémon artwork is bundled with this project. If no local or online sprite is available, the desktop window shows a neutral prompt rather than substitute character artwork.

You can download matching animated 2D idle sprites for all three from the PokéAPI sprite repository with `npm run sprites:download`. The app can also load those images directly from GitHub when online if the local download is unavailable. The sources are the Generation V Black/White animated sprites.
