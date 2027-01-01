# Desktop Companion

An Electron desktop companion for Totodile, Gastly and Mew, with a transparent floating window and a separate local dashboard. No Pokémon artwork is bundled: the desktop window shows a neutral asset prompt until you add your own sprites.

## Run on Ubuntu

```sh
npm install
npm start
```

The app creates the companion window and system tray icon. Right-click the companion to reveal its YT, To-do, and Settings shortcuts; the Settings shortcut opens the dashboard. Use the tray menu to show or hide the pet, open the panel, or quit. Drag the character to reposition it. Linux window manager and compositor behavior affects transparency and always-on-top support.

`npm test` runs the pet-data, care progression, save recovery, and asset structure tests. `npm start` requires a graphical desktop session. This repository currently has no packaging tool configured; `npm start` runs from source, and producing an AppImage/deb installer remains to be set up.

## Features

- Separate transparent, frameless, always-on-top desktop window with drag movement, saved position, tray controls, and display-aware position recovery.
- Small floating YT, To-do, and Settings shortcuts beside the companion.
- The YT shortcut opens the saved track list; choose a track, start a YouTube Mix, or shuffle to a random saved track. Playback opens in the default browser, and YouTube Autoplay controls recommendations after a normal video.
- Independent Totodile walking/jumping, Gastly floating/drifting, and Mew floating/play/follow behavior.
- Signature actions: Totodile jumps and sprays water droplets, Mew spins in a small orbit, and Gastly fades away and reappears.
- Local care data for hunger, happiness, energy, experience, levels, friendship, sleep, and activity; care changes gradually and time-away decay is capped. While the app is running, hunger drops about 6% and happiness about 4% an hour (half that while asleep). A sleeping pet wakes by itself once its energy is full. **Settings > Pet care** has separate on/off switches for food and mood, and for sleep.
- Food, toys, collectibles, dashboard, character selection, settings, and saved inventory.
- Settings popup with Animated 2D, Classic 2D, 2.5D artwork, and local asset appearance choices.
- Existing music, tasks/reminders, notes, timers, and mini-games remain available.
- Games: open Wordle and Connections in the default browser, or play Fill & Measure with randomized fill, line placement, and shape-splitting challenges.
- Versioned localStorage save data; missing or unsupported data recovers to defaults.

## Add your sprites

See [assets/pokemon/README.md](assets/pokemon/README.md). Run `npm run sprites:download` to cache the matching animated 2D sprites for all three characters, or add your own transparent images to their folders. The loader supports `animation.gif`, `sprite.gif`, `sprite.png`, and numbered frames such as `0001.png`, `0002.png`. When a state folder is empty, the loader keeps that character's idle sprite visible instead of switching to the placeholder. It also has an online sprite fallback if the local download has not been run.

Each character has a `config.json` describing its identity, animation folders, movement profile, scale, speed and frame rate. The downloaded sprites share a pixel-art 2D style with gentle float motion and a soft shadow for depth. Numbered frames currently run at a modest fixed interval. Sprite-sheet cropping, audio playback, notification preferences, and a Linux installer are not implemented yet.

## Data and limitations

Progress is stored in the Electron profile's localStorage, with the companion position stored in the app's user-data directory. No account or server is required. Linux transparency, tray support, login startup and always-on-top vary across desktop environments. Multi-monitor position recovery is implemented, but the app has not been visually exercised across different displays/compositors.
