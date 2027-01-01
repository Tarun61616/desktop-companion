# Contributing

Bug reports, ideas and pull requests are welcome.

## Set up

You need Node.js 20 or newer and a graphical desktop.

```sh
git clone https://github.com/Tarun61616/desktop-companion.git
cd desktop-companion
npm install
npm start
```

## Make a change

1. Create a branch from `main`.
2. Keep the change small and focused on one thing.
3. Run `npm test`, and add a test when you change how pet care, saves or needs work.
4. Open a pull request that says what changed and how you checked it.

## Where things are

- `main.js`, `preload.js`, `autostart.js`: windows, tray, and what the pages may ask the system to do
- `pet.html`, `src/pet.js`: the floating pet
- `index.html`, `src/app.js` and the other `src` files: the dashboard
- `src/character.js`: checks a character's JSON, draws it, and writes the prompt. To add an option such as a new hat, add it to `CHARACTER_OPTIONS` and draw it in `svg`; the prompt updates itself
- `src/custom-pets.js`, `src/create.js`: saving made characters, and the Create tab
- `src/pet-system.js`: pet care, saves and sprite loading, shared by both windows

## Artwork

Only add artwork you made or have the right to share. Please don't add more Pokémon images.
