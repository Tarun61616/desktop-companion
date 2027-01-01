# Desktop Companion

An Electron desktop companion for Totodile, Gastly and Mew, with a transparent floating window and a separate local dashboard. It is free and open source, and your data stays on your computer.

## Install on Ubuntu

Download the `.deb` from the [Releases page](https://github.com/Tarun61616/desktop-companion/releases), double-click it and choose Install. Or use a terminal:

```sh
sudo apt install ./desktop-companion-0.1.0-amd64.deb
```

Then open **Desktop Companion** from your apps menu. To open it every time you log in, turn on **Settings > Start on login**. To remove it, run `sudo apt remove desktop-companion`.

For other Linux distributions there is an `.AppImage`: allow it to run as a program in its file properties, then double-click it. Some systems also need the `libfuse2` package.

## Use it

Right-click the companion to reveal its YT, To-do, and Settings shortcuts; the Settings shortcut opens the dashboard. Use the tray menu to show or hide the pet, open the panel, or quit. Drag the character to reposition it. Linux window manager and compositor behavior affects transparency and always-on-top support.

## Make your own pet

Open the **Create** tab to turn any picture into a pet:

1. Press **Copy prompt**.
2. Paste it into ChatGPT or Gemini (or another AI chat that accepts pictures), add your picture and send.
3. Paste the JSON it replies with, or open it as a file. Check the preview, then press **Add to my pets**.

The app draws the pet from that description, so your picture never goes into the app. Made characters eat, sleep, level up and do their own move like the other pets. You can keep up to 12, and **Copy JSON** lets you share one. There are two to try in [`examples/`](examples).

## Run from source

You need Node.js 20 or newer and a graphical desktop.

```sh
npm install
npm start        # run the app
npm test         # run the tests
npm run dist     # build the .deb and .AppImage into dist/
```

To publish a version, update `version` in `package.json` and push a matching tag such as `v0.1.0`. GitHub Actions builds the installers and attaches them to a draft release for you to check and publish.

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

Each character has a `config.json` describing its identity, animation folders, movement profile, scale, speed and frame rate. The downloaded sprites share a pixel-art 2D style with gentle float motion and a soft shadow for depth. Numbered frames currently run at a modest fixed interval. Sprite-sheet cropping, audio playback, and notification preferences are not implemented yet.

## Data and limitations

Progress is stored in the Electron profile's localStorage, with the companion position stored in the app's user-data directory. No account or server is required. Linux transparency, tray support, login startup and always-on-top vary across desktop environments. Multi-monitor position recovery is implemented, but the app has not been visually exercised across different displays/compositors.

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License and artwork

The code is released under the [MIT License](LICENSE). The license does not cover Pokémon names or artwork, which belong to Nintendo, Creatures Inc. and GAME FREAK inc. This is an unofficial fan project and is not affiliated with or endorsed by them. The installers contain no Pokémon images; the app loads sprites from PokéAPI when online, or uses your own.
