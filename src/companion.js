// Pet display, modes, switches, speech bubbles and creature picker.
const MODES = {
  focus: { label: 'Focus', color: '#5b8cff', lines: ['Heads down. I will keep things quiet.', 'One thing at a time. Want a timer?'] },
  chill: { label: 'Chill', color: '#38c8a4', lines: ['Put on something soft?', 'Vibes only. Hit play on a song.'] },
  play:  { label: 'Play', color: '#ff7ab6', lines: ['Game time! Catch something?', 'Puzzle or memory? Your call.'] },
  work:  { label: 'Work', color: '#f5a623', lines: ['Let us clear one task.', 'Quick note before you forget?'] },
};

const Companion = {
  settings: null,
  bubbleTimer: null,

  init() {
    this.settings = Store.get('settings', {
      creature: 'totodile',
      mode: 'chill',
      bounce: true,
      bubbles: true,
      alerts: true,
      pinned: false,
    });

    if (!CREATURES.some(c => c.id === this.settings.creature)) this.settings.creature = 'totodile';
    this.bindUI();
    PetSystem.init();
    this.settings.creature = PetSystem.data.selected;
    window.addEventListener('storage', (e) => {
      if (e.key !== 'dc:pokemon-save') return;
      const saved = Store.get('pokemon-save');
      if (!saved || !POKEMON.some(p => p.id === saved.selected)) return;
      this.settings.creature = saved.selected;
      this.applyAll();
      this.renderPicker();
    });
    window.addEventListener('pokemon-appearance', () => {
      const pet = document.getElementById('pet');
      pet.dataset.spriteStyle = PetSystem.data.settings.spriteStyle;
      AssetEngine.load(PetSystem.current().id, 'idle').then(found => pet.classList.toggle('using-asset', found && !PetSystem.current().custom));
    });
    this.renderPicker();
    this.applyAll();

    // Idle chatter every few minutes, if speech is on.
    setInterval(() => {
      if (!this.settings.bubbles) return;
      const lines = MODES[this.settings.mode].lines;
      this.say(lines[Math.floor(Math.random() * lines.length)], 5000);
    }, 4 * 60 * 1000);
  },

  save() {
    Store.set('settings', this.settings);
  },

  bindUI() {
    const pet = document.getElementById('pet');
    // Parallax: map cursor position over the pet to -1..1 and feed it to CSS.
    pet.addEventListener('mousemove', (e) => {
      const r = pet.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * 2 - 1;
      const py = ((e.clientY - r.top) / r.height) * 2 - 1;
      pet.style.setProperty('--px', px.toFixed(2));
      pet.style.setProperty('--py', py.toFixed(2));
    });
    pet.addEventListener('mouseleave', () => {
      pet.style.setProperty('--px', 0);
      pet.style.setProperty('--py', 0);
    });
    pet.addEventListener('click', () => {
      pet.classList.remove('hop');
      void pet.offsetWidth; // restart animation
      pet.classList.add('hop');
      const c = creatureById(this.settings.creature);
      this.say(`${c.name} says hi! (${c.type} type)`, 3000);
    });

    document.querySelectorAll('.modes button').forEach((btn) => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    });

    const switches = {
      swBounce: 'bounce',
      swBubbles: 'bubbles',
      swAlerts: 'alerts',
    };
    for (const [elId, key] of Object.entries(switches)) {
      const el = document.getElementById(elId);
      el.checked = !!this.settings[key];
      el.addEventListener('change', () => {
        this.settings[key] = el.checked;
        this.save();
        this.applyAll();
      });
    }
  },

  setMode(mode) {
    if (!MODES[mode]) return;
    this.settings.mode = mode;
    this.save();
    this.applyAll();
    const line = MODES[mode].lines[0];
    this.say(`${MODES[mode].label} mode. ${line}`, 4000);
  },

  setCreature(id) {
    if (POKEMON.some(p => p.id === id)) PetSystem.select(id);
    this.settings.creature = id;
    this.save();
    this.applyAll();
    this.renderPicker();
  },

  applyAll() {
    const c = creatureById(this.settings.creature);
    const mode = MODES[this.settings.mode];

    const app = document.getElementById('app');
    app.className = 'mode-' + this.settings.mode + (this.settings.bounce ? '' : ' no-bounce');
    app.style.setProperty('--accent', mode.color);

    document.querySelectorAll('.modes button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === this.settings.mode);
    });

    document.getElementById('pet').innerHTML = c.custom ? '<img id="assetSprite" class="asset-sprite hidden" alt="" />' + Character.svg(c.custom) : '<img id="assetSprite" class="asset-sprite hidden" alt="" /><div class="asset-placeholder" id="assetPlaceholder"><span>✦</span><small>Loading character sprite…</small></div>';
    document.getElementById('pet').dataset.spriteStyle = PetSystem.data.settings.spriteStyle || 'animated';
    AssetEngine.load(c.id, 'idle').then(found => document.getElementById('pet').classList.toggle('using-asset', found && !PetSystem.current().custom));
    document.getElementById('petName').textContent = `${c.name} · ${c.type}`;

    if (!this.settings.bubbles) this.hideBubble();
  },

  say(text, ms = 4000) {
    if (!this.settings.bubbles) return;
    const b = document.getElementById('bubble');
    b.textContent = text;
    b.classList.remove('hidden');
    clearTimeout(this.bubbleTimer);
    this.bubbleTimer = setTimeout(() => this.hideBubble(), ms);
  },

  hideBubble() {
    document.getElementById('bubble').classList.add('hidden');
  },

  renderPicker() {
    const grid = document.getElementById('petGrid');
    grid.innerHTML = '';
    for (const c of [...CREATURES, ...CustomPets.all()]) {
      const btn = document.createElement('button');
      btn.className = 'pet-card' + (c.id === this.settings.creature ? ' selected' : '');
      btn.innerHTML = `${c.custom ? `<div class="pet-thumb">${Character.svg(c.custom)}</div>` : '<div class="pet-thumb asset-placeholder"><span>✦</span><small>Sprite not added</small></div>'}
                       <div class="pet-label">${escapeHTML(c.name)}</div>
                       <div class="pet-type" style="color:${c.custom ? 'var(--muted)' : TYPE_COLORS[c.type]}">${escapeHTML(c.type)}</div>`;
      btn.addEventListener('click', () => this.setCreature(c.id));
      grid.appendChild(btn);
    }
    const make = document.createElement('button');
    make.className = 'pet-card';
    make.innerHTML = '<div class="pet-thumb asset-placeholder"><span>＋</span></div><div class="pet-label">Make your own</div><div class="pet-type">From any picture</div>';
    make.addEventListener('click', () => showTab('create'));
    grid.appendChild(make);
  },
};
