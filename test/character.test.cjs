const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { Character, CHARACTER_OPTIONS, CHARACTER_MARKS, EXAMPLE_CHARACTER } = require('../src/character.js');

function loadApp(values = new Map()) {
  const context = {
    Store: { get: (key, fallback) => values.has(key) ? structuredClone(values.get(key)) : fallback, set: (key, value) => values.set(key, JSON.parse(JSON.stringify(value))) },
    uid: (() => { let n = 0; return () => `id${++n}`; })(),
    Companion: { say() {} }, document: { querySelectorAll: () => [], getElementById: () => null },
    window: { dispatchEvent() {}, addEventListener() {} }, setInterval: () => 1, clearInterval() {},
    CustomEvent: function CustomEvent() {}, Event: function Event() {}, Math, Date,
  };
  vm.createContext(context);
  for (const file of ['character', 'custom-pets', 'pet-system']) vm.runInContext(fs.readFileSync(`src/${file}.js`, 'utf8'), context);
  const [pets, system, pokemon] = vm.runInContext('[CustomPets, PetSystem, POKEMON]', context);
  system.init();
  return { pets, system, pokemon, values };
}

test('a chat reply with extra text, fences, curly quotes and trailing commas still works', () => {
  const json = JSON.stringify(EXAMPLE_CHARACTER);
  for (const reply of [json, `Here you go!\n\`\`\`json\n${json}\n\`\`\`\nEnjoy!`, json.replace(/"/g, (_, i) => i % 2 ? '“' : '”'), json.replace(/}$/, ',}')]) {
    assert.equal(Character.parse(reply).name, 'Biscuit');
  }
});

test('unusable replies explain what to do next', () => {
  assert.throws(() => Character.parse(''), /Paste the JSON/);
  assert.throws(() => Character.parse('I cannot see a picture'), /can't find a character/);
  assert.throws(() => Character.parse('{"name":"A","colors":{"main":"#fff"} "x"}'), /broken or cut off/);
  assert.throws(() => Character.parse('{"hello":1}'), /isn't a character/);
});

test('unknown or missing values fall back instead of failing', () => {
  const c = Character.clean({ name: 'Zed', colors: { main: 'red', hair: '#ABC' }, ears: 'dragon', hair: 'SPIKY', headSize: 99, marks: 'x', details: [{ shape: 'blob' }, null] });
  assert.equal(c.colors.main, '#f2c9a0');
  assert.equal(c.colors.hair, '#aabbcc');
  assert.deepEqual([c.ears, c.hair, c.headSize, c.marks, c.details], ['none', 'spiky', 1.15, [], []]);
});

test('markup hidden in the JSON never reaches the drawing', () => {
  const bad = '"><img src=x onerror=alert(1)><script>';
  const svg = Character.svg({ name: bad, type: bad, colors: { main: bad, hair: `#fff${bad}` }, ears: bad, hat: 'constructor', sayings: [bad], marks: [bad],
    details: [{ part: bad, shape: 'ellipse', x: bad, y: 1, w: 1, h: 1, color: '#ffffff' }, { shape: 'rect', x: 1, y: 1, w: 1, h: 1, rotate: bad, color: '#ffffff' }, { shape: 'line', points: [[bad, 1], [1, 1], [2, 2]], width: bad, color: '#ffffff' }, { shape: 'rect', x: 1, y: 1, w: 1, h: 1, color: bad }] });
  assert.doesNotMatch(svg, /<img|<script|onerror=|undefined|NaN/);
});

test('every option draws, and the prompt offers every option', () => {
  const prompt = Character.prompt();
  for (const [key, options] of Object.entries(CHARACTER_OPTIONS)) {
    assert.ok(prompt.includes(`"${key}": ${options.join(' | ')}`));
    for (const option of options) assert.doesNotMatch(Character.svg({ ...EXAMPLE_CHARACTER, [key]: option }), /undefined|NaN/, `${key}: ${option}`);
  }
  assert.doesNotMatch(Character.svg({ ...EXAMPLE_CHARACTER, marks: CHARACTER_MARKS }), /undefined|NaN/);
});

test('example characters need no corrections', () => {
  for (const file of fs.readdirSync('examples')) {
    const raw = JSON.parse(fs.readFileSync(`examples/${file}`, 'utf8')), c = Character.clean(raw);
    for (const key of Object.keys(CHARACTER_OPTIONS)) assert.equal(c[key], raw[key], `${file} ${key}`);
    assert.equal(c.details.length, raw.details.length);
  }
});

test('a made character is saved with its own stats and can be deleted', () => {
  const { pets, system, pokemon, values } = loadApp();
  const id = pets.add(EXAMPLE_CHARACTER);
  system.select(id);
  assert.equal(system.current().name, 'Biscuit');
  system.care('play');
  assert.equal(system.stats(id).experience, 5);

  const reopened = loadApp(values);
  assert.equal(reopened.system.current().name, 'Biscuit');
  assert.equal(reopened.system.stats().experience, 5);
  reopened.pets.remove(id);
  assert.equal(reopened.system.data.selected, 'totodile');
  assert.equal(reopened.system.data.pets[id], undefined);
  assert.deepEqual(Array.from(reopened.pokemon, (p) => p.id), ['totodile', 'gastly', 'mew']);
  assert.equal(pokemon.length, 4);
});

test('a save pointing at a character that no longer exists opens on a built-in pet', () => {
  const values = new Map();
  const first = loadApp(values);
  first.system.select(first.pets.add(EXAMPLE_CHARACTER));
  values.set('custom-pets', 'damaged');
  assert.equal(loadApp(values).system.data.selected, 'totodile');
});

test('there is a limit on how many characters can be kept', () => {
  const { pets } = loadApp();
  for (let i = 0; i < pets.LIMIT; i++) pets.add(EXAMPLE_CHARACTER);
  assert.throws(() => pets.add(EXAMPLE_CHARACTER), /Delete one/);
});
