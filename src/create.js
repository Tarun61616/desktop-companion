// Create tab: copy the prompt, paste the chat's JSON, preview the character and add it as a pet.
const Create = {
  draft: null,
  init() {
    const el = (id) => document.getElementById(id);
    el('createPrompt').value = Character.prompt();
    el('copyPrompt').addEventListener('click', async (e) => this.flash(e.currentTarget, await this.copy(Character.prompt()) ? 'Copied!' : 'Select the text below to copy it'));
    document.querySelectorAll('[data-ai]').forEach((b) => b.addEventListener('click', () => windowControls.openAIChat(b.dataset.ai)));
    el('createJson').addEventListener('input', () => this.preview(el('createJson').value));
    el('createFile').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = ''; // lets the same file be picked again
      if (!file) return;
      el('createJson').value = file.size > 200000 ? '' : await file.text();
      this.preview(el('createJson').value, file.size > 200000 ? 'That file is too big to be a character.' : '');
    });
    el('createFileBtn').addEventListener('click', () => el('createFile').click());
    el('createExample').addEventListener('click', () => { el('createJson').value = JSON.stringify(EXAMPLE_CHARACTER, null, 2); this.preview(el('createJson').value); });
    el('createName').addEventListener('input', () => { if (this.draft) this.draft.name = el('createName').value; });
    el('createAdd').addEventListener('click', () => this.add());
    el('createList').addEventListener('click', (e) => this.listClick(e));
    this.renderList();
  },
  async copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
  },
  flash(button, text) {
    button.dataset.label ||= button.textContent;
    button.textContent = text;
    clearTimeout(button.flashTimer);
    button.flashTimer = setTimeout(() => { button.textContent = button.dataset.label; }, 2200);
  },
  preview(text, problem = '') {
    const error = document.getElementById('createError'), box = document.getElementById('createPreview');
    this.draft = null;
    if (!problem && text.trim()) {
      try { this.draft = Character.parse(text); } catch (e) { problem = e.message; }
    }
    error.textContent = problem;
    error.classList.toggle('hidden', !problem);
    box.classList.toggle('hidden', !this.draft);
    if (!this.draft) return;
    document.getElementById('createArt').innerHTML = Character.svg(this.draft);
    document.getElementById('createName').value = this.draft.name;
  },
  add() {
    if (!this.draft) return;
    try {
      const character = Character.clean(this.draft);
      const id = CustomPets.add(character);
      Companion.setCreature(id);
      Companion.say(character.sayings[0], 4000);
      document.getElementById('createJson').value = '';
      this.preview('');
      this.renderList();
      showTab('pet');
    } catch (e) {
      const error = document.getElementById('createError');
      error.textContent = e.message;
      error.classList.remove('hidden');
    }
  },
  renderList() {
    const pets = CustomPets.all();
    document.getElementById('createMine').classList.toggle('hidden', !pets.length);
    document.getElementById('createList').innerHTML = pets.map((p) => `<li data-id="${p.id}"><div class="create-thumb">${Character.svg(p.custom)}</div><div class="create-info"><b>${escapeHTML(p.name)}</b><small>${escapeHTML(p.type)}</small></div><button data-do="share">Copy JSON</button><button data-do="delete">Delete</button></li>`).join('');
  },
  async listClick(e) {
    const button = e.target.closest('button[data-do]');
    if (!button) return;
    const id = button.closest('li').dataset.id;
    if (button.dataset.do === 'share') {
      this.flash(button, await this.copy(JSON.stringify(CustomPets.get(id).custom, null, 2)) ? 'Copied!' : 'Couldn\'t copy');
      return;
    }
    // Deleting also loses the pet's level, so ask for a second click.
    if (!button.dataset.sure) {
      button.dataset.sure = '1';
      button.textContent = 'Really delete?';
      setTimeout(() => { delete button.dataset.sure; button.textContent = 'Delete'; }, 3500);
      return;
    }
    CustomPets.remove(id);
    Companion.setCreature(PetSystem.data.selected);
    this.renderList();
  },
};
