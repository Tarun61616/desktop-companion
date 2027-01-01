// Saves the characters people make, and adds them to the pet list in both windows.
const CustomPets = {
  LIMIT: 12,
  list() {
    const saved = Store.get('custom-pets', []);
    return (Array.isArray(saved) ? saved : []).slice(0, this.LIMIT).flatMap((entry) => {
      try { return /^custom-[a-z0-9]+$/.test(entry.id) ? [{ id: entry.id, character: Character.clean(entry.character) }] : []; } catch { return []; }
    });
  },
  // Rebuilds the custom part of POKEMON; the built-in pets stay first and unchanged.
  sync() {
    const builtIn = POKEMON.filter((p) => !p.custom);
    const made = this.list().map(({ id, character }) => ({ id, name: character.name, type: character.type, custom: character, movement: `custom-${character.movement}`, scale: 1, speed: 1, animations: ['idle'], paths: {} }));
    POKEMON.splice(0, POKEMON.length, ...builtIn, ...made);
  },
  all() { return POKEMON.filter((p) => p.custom); },
  get(id) { return POKEMON.find((p) => p.custom && p.id === id); },
  add(character) {
    const list = this.list();
    if (list.length >= this.LIMIT) throw new Error(`You can have ${this.LIMIT} characters. Delete one to make room.`);
    const id = `custom-${uid()}`;
    Store.set('custom-pets', [...list, { id, character: Character.clean(character) }]);
    PetSystem.syncCustom();
    return id;
  },
  remove(id) {
    if (!this.get(id)) return;
    Store.set('custom-pets', this.list().filter((entry) => entry.id !== id));
    PetSystem.syncCustom();
    delete PetSystem.data.pets[id];
    if (PetSystem.data.selected === id) PetSystem.data.selected = POKEMON[0].id;
    PetSystem.save();
  },
};
