// Tasks (with optional reminders), notes, timers, and the reminder checker.
const Tasks = {
  tasks: [],
  notes: [],
  timers: [],
  currentNoteId: null,

  init() {
    this.tasks = Store.get('tasks', []);
    this.notes = Store.get('notes', []);
    this.timers = Store.get('timers', []);
    if (this.notes.length === 0) this.notes.push(this.newNote());
    this.currentNoteId = this.notes[0].id;

    this.bindTasks();
    this.bindNotes();
    this.bindTimers();
    this.renderTasks();
    this.renderNotes();
    this.renderTimers();

    // Check reminders and timers every 10 seconds.
    setInterval(() => this.checkDue(), 10 * 1000);
    this.checkDue();
  },

  // ---------- Tasks ----------
  bindTasks() {
    const add = () => {
      const input = document.getElementById('taskInput');
      const timeEl = document.getElementById('taskTime');
      const text = input.value.trim();
      if (!text) return;
      const remindAt = timeEl.value ? new Date(timeEl.value).getTime() : null;
      this.tasks.push({ id: uid(), text, done: false, remindAt, notified: false });
      input.value = '';
      timeEl.value = '';
      this.saveTasks();
      this.renderTasks();
    };
    document.getElementById('taskAdd').addEventListener('click', add);
    document.getElementById('taskInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') add();
    });
  },

  saveTasks() {
    Store.set('tasks', this.tasks);
  },

  renderTasks() {
    const list = document.getElementById('taskList');
    list.innerHTML = '';
    if (this.tasks.length === 0) {
      list.innerHTML = '<li class="muted">No tasks yet.</li>';
      return;
    }
    // Open tasks first, then done.
    const sorted = [...this.tasks].sort((a, b) => Number(a.done) - Number(b.done));
    for (const t of sorted) {
      const li = document.createElement('li');
      li.className = t.done ? 'done' : '';
      const when = t.remindAt ? ` · ⏰ ${new Date(t.remindAt).toLocaleString()}` : '';
      li.innerHTML = `<input type="checkbox" ${t.done ? 'checked' : ''} />
                      <span class="item-text"></span>
                      <span class="muted small">${when}</span>
                      <button class="danger">×</button>`;
      li.querySelector('.item-text').textContent = t.text;
      li.querySelector('input').addEventListener('change', (e) => {
        t.done = e.target.checked;
        this.saveTasks();
        this.renderTasks();
      });
      li.querySelector('button').addEventListener('click', () => {
        this.tasks = this.tasks.filter((x) => x.id !== t.id);
        this.saveTasks();
        this.renderTasks();
      });
      list.appendChild(li);
    }
  },

  // ---------- Notes ----------
  newNote() {
    return { id: uid(), title: 'Untitled', body: '', updated: Date.now() };
  },

  bindNotes() {
    const titleEl = document.getElementById('noteTitle');
    const bodyEl = document.getElementById('noteBody');

    const saveCurrent = () => {
      const n = this.notes.find((x) => x.id === this.currentNoteId);
      if (!n) return;
      n.title = titleEl.value || 'Untitled';
      n.body = bodyEl.value;
      n.updated = Date.now();
      Store.set('notes', this.notes);
      document.getElementById('noteStatus').textContent = 'Saved ' + new Date(n.updated).toLocaleTimeString();
      this.renderNotes(false);
    };
    titleEl.addEventListener('input', saveCurrent);
    bodyEl.addEventListener('input', saveCurrent);

    document.getElementById('noteNew').addEventListener('click', () => {
      const n = this.newNote();
      this.notes.unshift(n);
      this.currentNoteId = n.id;
      Store.set('notes', this.notes);
      this.renderNotes();
      titleEl.focus();
    });

    document.getElementById('noteDelete').addEventListener('click', () => {
      if (this.notes.length <= 1) {
        this.notes = [this.newNote()];
      } else {
        this.notes = this.notes.filter((x) => x.id !== this.currentNoteId);
      }
      this.currentNoteId = this.notes[0].id;
      Store.set('notes', this.notes);
      this.renderNotes();
    });
  },

  renderNotes(refreshEditor = true) {
    const list = document.getElementById('noteList');
    list.innerHTML = '';
    for (const n of this.notes) {
      const li = document.createElement('li');
      li.className = 'note-item' + (n.id === this.currentNoteId ? ' selected' : '');
      li.textContent = n.title || 'Untitled';
      li.addEventListener('click', () => {
        this.currentNoteId = n.id;
        this.renderNotes();
      });
      list.appendChild(li);
    }
    if (refreshEditor) {
      const n = this.notes.find((x) => x.id === this.currentNoteId);
      document.getElementById('noteTitle').value = n ? n.title : '';
      document.getElementById('noteBody').value = n ? n.body : '';
      document.getElementById('noteStatus').textContent = n
        ? 'Last edited ' + new Date(n.updated).toLocaleString()
        : '';
    }
  },

  // ---------- Timers ----------
  bindTimers() {
    document.querySelectorAll('[data-min]').forEach((btn) => {
      btn.addEventListener('click', () => this.addTimer(btn.dataset.min, ''));
    });
    document.getElementById('timerAdd').addEventListener('click', () => {
      const mins = Number(document.getElementById('timerMin').value);
      const label = document.getElementById('timerLabel').value.trim();
      this.addTimer(mins, label);
      document.getElementById('timerLabel').value = '';
    });
  },

  addTimer(mins, label) {
    mins = Number(mins);
    if (!mins || mins < 1) return;
    this.timers.push({
      id: uid(),
      label: label || `${mins} min timer`,
      endAt: Date.now() + mins * 60 * 1000,
      done: false,
    });
    this.saveTimers();
    this.renderTimers();
    Companion.say(`Timer started: ${mins} min.`, 3000);
  },

  saveTimers() {
    Store.set('timers', this.timers);
  },

  renderTimers() {
    const list = document.getElementById('timerList');
    list.innerHTML = '';
    if (this.timers.length === 0) {
      list.innerHTML = '<li class="muted">No timers running.</li>';
      return;
    }
    for (const t of this.timers) {
      const li = document.createElement('li');
      li.className = t.done ? 'done' : '';
      li.innerHTML = `<span class="item-text"></span>
                      <span class="timer-left small"></span>
                      <button class="danger">×</button>`;
      li.querySelector('.item-text').textContent = t.label;
      li.querySelector('button').addEventListener('click', () => {
        this.timers = this.timers.filter((x) => x.id !== t.id);
        this.saveTimers();
        this.renderTimers();
      });
      list.appendChild(li);
      this._timerLabels = this._timerLabels || new Map();
      this._timerLabels.set(t.id, li.querySelector('.timer-left'));
    }
    this.tickTimers();
  },

  tickTimers() {
    if (!this._timerLabels) return;
    for (const t of this.timers) {
      const el = this._timerLabels.get(t.id);
      if (!el) continue;
      if (t.done) {
        el.textContent = 'done';
        continue;
      }
      const ms = Math.max(0, t.endAt - Date.now());
      const m = Math.floor(ms / 60000);
      const s = Math.floor((ms % 60000) / 1000);
      el.textContent = `${m}:${String(s).padStart(2, '0')}`;
    }
  },

  // ---------- Reminders + timer completion ----------
  checkDue() {
    const now = Date.now();
    let changed = false;

    for (const t of this.tasks) {
      if (!t.done && !t.notified && t.remindAt && t.remindAt <= now) {
        t.notified = true;
        changed = true;
        this.alert('Reminder', t.text);
      }
    }
    for (const t of this.timers) {
      if (!t.done && t.endAt <= now) {
        t.done = true;
        changed = true;
        this.alert('Timer done', t.label);
      }
    }

    if (changed) {
      this.saveTasks();
      this.saveTimers();
      this.renderTasks();
      this.renderTimers();
    }
    this.tickTimers();
  },

  alert(title, body) {
    Companion.say(`${title}: ${body}`, 8000);
    Companion.setMode('work'); // nudge the user toward working on it
    if (!Companion.settings.alerts) return;
    try {
      if ('Notification' in window) {
        if (Notification.permission === 'granted') {
          new Notification(title, { body });
        } else if (Notification.permission !== 'denied') {
          Notification.requestPermission().then((p) => {
            if (p === 'granted') new Notification(title, { body });
          });
        }
      }
    } catch {
      // Notifications unavailable on this system; the speech bubble still shows.
    }
  },
};
