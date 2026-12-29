const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadSystem(saved = null) {
  const values = new Map(saved ? [['pokemon-save', saved]] : []);
  const context = {
    Store: { get: (_key, fallback) => values.has(_key) ? values.get(_key) : fallback, set: (key, value) => values.set(key, structuredClone(value)) },
    Companion: { say() {} },
    document: { querySelectorAll: () => [], getElementById: () => null },
    window: { dispatchEvent() {}, addEventListener() {} },
    CustomEvent: function CustomEvent(type, init) { this.type = type; this.detail = init.detail; },
    Event: function Event(type) { this.type = type; },
    setInterval: () => 1,
    clearInterval() {},
    Math,
    Date,
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('src/pet-system.js', 'utf8'), context);
  return { system: vm.runInContext('PetSystem', context), values };
}

test('three distinct character profiles exist with idle and character-specific states', () => {
  const pokemon = vm.runInNewContext(fs.readFileSync('src/pet-system.js', 'utf8') + '; POKEMON');
  assert.deepEqual(Array.from(pokemon, x => x.id), ['totodile', 'gastly', 'mew']);
  assert.equal(pokemon.find(x => x.id === 'totodile').movement, 'energetic');
  assert.ok(pokemon.find(x => x.id === 'gastly').animations.includes('disappear'));
  assert.ok(pokemon.find(x => x.id === 'mew').animations.includes('follow'));
});

test('signature action states have matching visual effects', () => {
  const source = fs.readFileSync('src/pet-system.js', 'utf8');
  const pet = fs.readFileSync('src/pet.js', 'utf8');
  const css = fs.readFileSync('src/pet.css', 'utf8');
  assert.match(source, /watergun/);
  assert.match(pet, /transient\('watergun'/);
  assert.match(pet, /transient\('swirl'/);
  assert.match(css, /data-state="watergun"/);
  assert.match(css, /data-state="swirl"/);
  assert.match(css, /ghostVanish/);
  assert.match(css, /ghostReturn/);
});

test('feeding updates hunger, consumes food and persists the versioned save', () => {
  const { system, values } = loadSystem();
  system.init();
  const before = system.stats().hunger;
  system.care('feed');
  assert.ok(system.stats().hunger > before);
  assert.equal(system.data.inventory.find(x => x.id === 'berry').quantity, 4);
  assert.equal(values.get('pokemon-save').version, 1);
});

test('invalid or missing save data is replaced with recoverable defaults', () => {
  const { system } = loadSystem({ version: 999, pets: {}, inventory: [] });
  system.init();
  assert.equal(system.data.version, 1);
  assert.ok(system.data.pets.totodile);
  assert.equal(system.data.selected, 'totodile');
});

test('sprite style selection persists for the next launch', () => {
  const { system, values } = loadSystem();
  system.init();
  system.setSpriteStyle('2.5d');
  assert.equal(system.data.settings.spriteStyle, '2.5d');
  assert.equal(values.get('pokemon-save').settings.spriteStyle, '2.5d');
});

test('sprite folders and per-character configuration files are present', () => {
  for (const id of ['totodile', 'gastly', 'mew']) {
    assert.ok(fs.existsSync(`assets/pokemon/${id}/config.json`));
    assert.ok(fs.existsSync(`assets/pokemon/${id}/idle`));
  }
});

test('floating shortcuts route to music, tasks, and settings', () => {
  const html = fs.readFileSync('pet.html', 'utf8');
  const main = fs.readFileSync('main.js', 'utf8');
  const app = fs.readFileSync('src/app.js', 'utf8');
  assert.match(html, /data-open="music"/);
  assert.match(html, /data-open="tasks"/);
  assert.match(html, /data-open="settings"/);
  assert.match(main, /ipcMain\.on\('pet:open-panel', \(e, route\) => showPanel\(route\)\)/);
  assert.match(app, /windowControls\.onPanelRoute/);
});

test('desktop shortcut bar stays hidden until the Pokémon is right-clicked', () => {
  const html = fs.readFileSync('pet.html', 'utf8');
  const js = fs.readFileSync('src/pet.js', 'utf8');
  const css = fs.readFileSync('src/pet.css', 'utf8');
  assert.match(css, /\.pet-toolbar\s*\{\s*display:none/);
  assert.match(css, /\.pet\.toolbar-open\s*~\s*\.pet-toolbar\s*\{\s*display:flex/);
  assert.match(js, /addEventListener\('contextmenu'/);
  assert.match(html, /data-open="music"/);
});

test('double-tap is detected as a single care interaction', () => {
  const pet = fs.readFileSync('src/pet.js', 'utf8');
  assert.match(pet, /function registerTap\(\)/);
  assert.match(pet, /if \(tapTimer\)[\s\S]*?interact\(true\)/);
  assert.match(pet, /PetSystem\.care\('pet'\)/);
  assert.match(pet, /\}, 280\)/);
});

test('YouTube playback opens externally instead of embedding a player', () => {
  const music = fs.readFileSync('src/music.js', 'utf8');
  const main = fs.readFileSync('main.js', 'utf8');
  assert.doesNotMatch(music, /<iframe/);
  assert.match(music, /windowControls\.openYouTube\(cur\.id, mode\)/);
  assert.match(music, /shuffleAndPlay\(\)/);
  assert.match(main, /shell\.openExternal\([^\n]*videoId/);
  assert.match(main, /list=RD\$\{videoId\}&start_radio=1/);
});

test('the supplied YouTube tracks are seeded into the persistent playlist', () => {
  const music = fs.readFileSync('src/music.js', 'utf8');
  const ids = ['VqFn3FvVjk4','udgrClXV26Y','GVizJ_jpUnw','HoCwa6gnmM0','jazrixVDB3o','jGY7avSBmAQ','UDHklYvDkv8','nWxGhq_lBII','ilrP4VipjiM','NOeMYlFuEmk','CG-I7aNLh04','o1RducJbUdc','MQM7CNoAsBI'];
  for (const id of ids) assert.ok(music.includes(`'${id}'`), `${id} is in the starter playlist`);
  assert.match(music, /this\.save\(\)/);
});

test('Fill & Measure includes randomized shape fill, line directions, and saved best score', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const games = fs.readFileSync('src/games.js', 'utf8');
  assert.match(html, /data-game="fillmeasure"/);
  assert.match(games, /\['circle', 'square', 'triangle', 'star'\]/);
  assert.match(games, /from-right/);
  assert.match(games, /between/);
  assert.match(games, /fill-measure-best/);
});
