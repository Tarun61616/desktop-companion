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

const MIN = 60000;
// Advances the running app one minute at a time
function run(system, minutes) {
  for (let i = 0; i < minutes; i++) system.tick(system.data.lastTick + MIN);
}

test('a sleeping pet regains energy, then wakes by itself', () => {
  const { system, values } = loadSystem();
  system.init();
  const s = () => system.stats();
  Object.assign(s(), { energy: 60, sleeping: true, sleepSince: system.data.lastTick });
  system.save();
  system.stateForAnimation = 'sleep';
  run(system, 19);
  assert.equal(s().sleeping, true);
  run(system, 1);
  assert.equal(s().energy, 100);
  assert.equal(s().sleeping, false);
  assert.equal(system.stateForAnimation, 'idle');
  assert.match(system.data.activity[0].text, /woke up/);
  assert.equal(values.get('pokemon-save').pets.totodile.sleeping, false);
});

test('a nap started at full energy still lasts ten minutes', () => {
  const { system } = loadSystem();
  system.init();
  Object.assign(system.stats(), { energy: 100, sleeping: true, sleepSince: system.data.lastTick });
  system.save();
  run(system, 9);
  assert.equal(system.stats().sleeping, true);
  run(system, 1);
  assert.equal(system.stats().sleeping, false);
});

test('hunger and happiness drop while the app runs, slower asleep, and stop at a floor', () => {
  const { system } = loadSystem();
  system.init();
  Object.assign(system.data.pets.mew, { energy: 0, sleeping: true, sleepSince: system.data.lastTick });
  system.save();
  run(system, 30);
  assert.ok(Math.abs(system.stats('totodile').hunger - 69) < 0.01);
  assert.ok(Math.abs(system.stats('totodile').happiness - 70) < 0.01);
  assert.ok(Math.abs(system.stats('mew').hunger - 70.5) < 0.01);
  run(system, 60 * 30);
  assert.equal(system.stats('totodile').hunger, 10);
  assert.equal(system.stats('totodile').happiness, 10);
});

test('two open windows do not make needs drop twice as fast', () => {
  const a = loadSystem();
  a.system.init();
  const start = a.system.data.lastTick;
  const b = loadSystem(a.values.get('pokemon-save'));
  b.system.init();
  // Share one store, as localStorage does; the second window ticks 30 seconds after the first
  const link = (from, to) => to.values.set('pokemon-save', structuredClone(from.values.get('pokemon-save')));
  for (let i = 1; i <= 60; i++) {
    a.system.tick(start + i * MIN); link(a, b);
    b.system.tick(start + i * MIN + 30000); link(b, a);
  }
  assert.ok(Math.abs(b.system.stats().hunger - 66) < 0.1);
});

test('time away is gentle, capped, counted once, and lets a sleeping pet wake', () => {
  const first = loadSystem();
  first.system.init();
  const saved = structuredClone(first.values.get('pokemon-save'));
  saved.lastTick -= 72 * 60 * MIN;
  Object.assign(saved.pets.mew, { energy: 20, sleeping: true, hunger: 15 });
  const { system, values } = loadSystem(saved);
  system.init();
  assert.ok(Math.abs(system.stats('totodile').hunger - (72 - 9.6)) < 0.01);
  assert.ok(Math.abs(system.stats('totodile').happiness - (72 - 8)) < 0.01);
  assert.equal(system.stats('mew').hunger, 15, 'an already hungry pet is not changed');
  assert.equal(system.stats('mew').sleeping, false);
  const again = loadSystem(values.get('pokemon-save'));
  again.system.init();
  assert.equal(again.system.stats('totodile').hunger, system.stats('totodile').hunger);
});

test('saves from before the shared clock still load', () => {
  const first = loadSystem();
  first.system.init();
  const old = structuredClone(first.values.get('pokemon-save'));
  delete old.lastTick;
  for (const p of Object.values(old.pets)) p.lastInteraction -= 60 * MIN;
  const { system } = loadSystem(old);
  system.init();
  assert.ok(Math.abs(system.stats().hunger - 70.8) < 0.01);
  assert.ok(system.data.lastTick > 0);
});

test('the floating pet window provides the Companion that care messages need', () => {
  const html = fs.readFileSync('pet.html', 'utf8');
  const pet = fs.readFileSync('src/pet.js', 'utf8');
  assert.doesNotMatch(html, /src\/companion\.js/);
  assert.ok(pet.indexOf('window.Companion = { say }') > 0);
  assert.ok(pet.indexOf('window.Companion = { say }') < pet.indexOf('PetSystem.init()'));
});

test('turning food and mood off stops needs dropping, and turning it on does not charge for the gap', () => {
  const { system } = loadSystem();
  system.init();
  system.data.settings.needs = false;
  system.save();
  run(system, 120);
  assert.equal(system.stats().hunger, 72);
  assert.equal(system.stats().happiness, 72);
  system.data.settings.needs = true;
  system.save();
  run(system, 60);
  assert.ok(Math.abs(system.stats().hunger - 66) < 0.01);
});

test('turning sleep off wakes pets, stops naps and stops playing from tiring them', () => {
  const { system } = loadSystem();
  system.init();
  Object.assign(system.stats(), { energy: 10, sleeping: true });
  system.data.settings.sleep = false;
  system.save();
  run(system, 1);
  assert.equal(system.stats().sleeping, false);
  run(system, 300);
  assert.equal(system.stats().sleeping, false);
  system.care('sleep');
  assert.equal(system.stats().sleeping, false);
  system.care('play');
  assert.equal(system.stats().energy, 10);
});

test('both care switches are on by default, including for older saves', () => {
  const first = loadSystem();
  first.system.init();
  const old = structuredClone(first.values.get('pokemon-save'));
  delete old.settings.needs;
  delete old.settings.sleep;
  const { system } = loadSystem(old);
  system.init();
  assert.equal(system.needsOn() && system.sleepOn(), true);
});
