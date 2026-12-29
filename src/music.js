// Local YouTube playlist. Playback opens in the user's default browser.
const Music = {
  state: null,
  titleLookupTimer: null,
  titleLookupToken: 0,

  starterTracks: [
    'VqFn3FvVjk4', 'udgrClXV26Y', 'GVizJ_jpUnw', 'HoCwa6gnmM0',
    'jazrixVDB3o', 'jGY7avSBmAQ', 'UDHklYvDkv8', 'nWxGhq_lBII',
    'ilrP4VipjiM', 'NOeMYlFuEmk', 'CG-I7aNLh04', 'o1RducJbUdc', 'MQM7CNoAsBI',
  ],

  init() {
    const saved = Store.get('music', { list: [], index: 0 });
    this.state = saved && Array.isArray(saved.list) ? saved : { list: [], index: 0 };
    let changed = false;
    for (const id of this.starterTracks) {
      if (!this.state.list.some((track) => track.id === id)) {
        this.state.list.push({ id, title: `Track ${String(this.state.list.length + 1).padStart(2, '0')}` });
        changed = true;
      }
    }
    if (!Number.isInteger(this.state.index) || this.state.index < 0 || this.state.index >= this.state.list.length) {
      this.state.index = 0;
      changed = true;
    }
    if (changed) this.save();
    this.bind();
    this.render();
    this.refreshStarterTitles();
  },

  async fetchTitle(id) {
    try { return await windowControls.getYouTubeTitle(id); } catch { return null; }
  },

  async refreshStarterTitles() {
    const untitled = this.state.list.filter((track) => /^Track \d+$/.test(track.title) || /^Song [A-Za-z0-9_-]{11}$/.test(track.title));
    const titles = await Promise.all(untitled.map((track) => this.fetchTitle(track.id)));
    let changed = false;
    untitled.forEach((track, index) => {
      const title = titles[index];
      if (title && (/^Track \d+$/.test(track.title) || /^Song [A-Za-z0-9_-]{11}$/.test(track.title))) { track.title = title; changed = true; }
    });
    if (changed) { this.save(); this.render(); }
  },

  save() {
    Store.set('music', this.state);
  },

  // Accepts a full YouTube URL, a youtu.be link, a shorts link, or a bare 11-char ID.
  parseId(input) {
    const s = (input || '').trim();
    const m =
      s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/) ||
      s.match(/^([A-Za-z0-9_-]{11})$/);
    return m ? m[1] : null;
  },

  bind() {
    const urlInput = document.getElementById('ytInput');
    const titleInput = document.getElementById('ytTitle');
    titleInput.addEventListener('input', () => { titleInput.dataset.manual = titleInput.value.trim() ? 'true' : ''; });
    urlInput.addEventListener('input', () => {
      clearTimeout(this.titleLookupTimer);
      const id = this.parseId(urlInput.value);
      if (!id || titleInput.dataset.manual === 'true') return;
      const token = ++this.titleLookupToken;
      this.titleLookupTimer = setTimeout(async () => {
        const title = await this.fetchTitle(id);
        if (title && token === this.titleLookupToken && this.parseId(urlInput.value) === id && titleInput.dataset.manual !== 'true') {
          titleInput.value = title;
        }
      }, 450);
    });
    document.getElementById('player').addEventListener('click', (event) => {
      const action = event.target.closest('[data-music-action]')?.dataset.musicAction;
      if (!action) return;
      if (action === 'shuffle') this.shuffleAndPlay();
      else this.playCurrent(action);
    });
    document.getElementById('ytOpen').addEventListener('click', (event) => {
      if (!this.state.list[this.state.index]) return;
      event.preventDefault();
      this.playCurrent('video');
    });
    document.getElementById('ytAdd').addEventListener('click', async () => {
      const input = document.getElementById('ytInput');
      const titleEl = document.getElementById('ytTitle');
      const id = this.parseId(input.value);
      if (!id) {
        Companion.say('That does not look like a YouTube link.', 3000);
        return;
      }
      const title = titleEl.value.trim() || await this.fetchTitle(id) || `YouTube video (${id})`;
      this.state.list.push({ id, title });
      if (this.state.list.length === 1) this.state.index = 0;
      input.value = '';
      titleEl.value = '';
      titleEl.dataset.manual = '';
      this.titleLookupToken++;
      this.save();
      this.render();
    });

    document.getElementById('ytPrev').addEventListener('click', () => this.step(-1));
    document.getElementById('ytNext').addEventListener('click', () => this.step(1));
    document.getElementById('ytRemove').addEventListener('click', () => {
      if (this.state.list.length === 0) return;
      this.state.list.splice(this.state.index, 1);
      if (this.state.index >= this.state.list.length) this.state.index = 0;
      this.save();
      this.render();
    });

    document.getElementById('ytList').addEventListener('click', (e) => {
      const li = e.target.closest('li[data-index]');
      if (!li) return;
      this.state.index = Number(li.dataset.index);
      this.save();
      this.render();
    });
  },

  playCurrent(mode = 'video') {
    const cur = this.state.list[this.state.index];
    if (cur) windowControls.openYouTube(cur.id, mode);
  },

  shuffleAndPlay() {
    const n = this.state.list.length;
    if (!n) return;
    if (n > 1) {
      const offset = 1 + Math.floor(Math.random() * (n - 1));
      this.state.index = (this.state.index + offset) % n;
    }
    this.save();
    this.render();
    this.playCurrent('mix');
  },

  step(dir) {
    const n = this.state.list.length;
    if (n === 0) return;
    this.state.index = (this.state.index + dir + n) % n;
    this.save();
    this.render();
  },

  render() {
    const player = document.getElementById('player');
    const list = document.getElementById('ytList');
    const openLink = document.getElementById('ytOpen');
    const cur = this.state.list[this.state.index];

    if (!cur) {
      player.innerHTML = '<div class="player-empty muted">Add a YouTube link to play it in your browser.</div>';
      openLink.textContent = '';
      openLink.removeAttribute('href');
    } else {
      const ready = document.createElement('div');
      ready.className = 'player-empty browser-ready';
      const label = document.createElement('span');
      label.textContent = `Ready in your browser · ${cur.title}`;
      const makeAction = (action, text) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.musicAction = action;
        button.textContent = text;
        return button;
      };
      const actions = document.createElement('div');
      actions.className = 'browser-actions';
      actions.append(
        makeAction('video', '▶ Play selected'),
        makeAction('mix', '♫ Start YouTube Mix'),
        makeAction('shuffle', '🔀 Shuffle + Mix')
      );
      ready.append(label, actions);
      player.replaceChildren(ready);
      openLink.textContent = 'Play selected in Chrome';
      openLink.href = `https://www.youtube.com/watch?v=${cur.id}`;
    }

    list.innerHTML = '';
    if (this.state.list.length === 0) {
      list.innerHTML = '<li class="muted">Your playlist is empty.</li>';
      return;
    }
    this.state.list.forEach((s, i) => {
      const li = document.createElement('li');
      li.dataset.index = i;
      li.className = i === this.state.index ? 'selected' : '';
      li.textContent = (i === this.state.index ? '▶ ' : '') + s.title;
      list.appendChild(li);
    });
  },
};
