// Fill & Measure mini-game.
const Games = {
  // ---------- shared game switching ----------
  init() {
    document.querySelectorAll('[data-open-game]').forEach((button) => {
      button.addEventListener('click', () => windowControls.openDailyGame(button.dataset.openGame));
    });
    document.querySelectorAll('.subtabs button[data-game]').forEach((btn) => {
      btn.addEventListener('click', () => this.show(btn.dataset.game));
    });
    this.initFillMeasure();
  },

  show(game) {
    document.querySelectorAll('.subtabs button[data-game]').forEach((b) =>
      b.classList.toggle('active', b.dataset.game === game));
    document.querySelectorAll('.game').forEach((g) =>
      g.classList.toggle('hidden', g.id !== 'game-' + game));
    if (game === 'fillmeasure') this.drawMeasureBoard();
  },

  // ---------- Catch ----------
  catchTimer: null,
  catchScore: 0,

  initCatch() {
    this.renderDex();
    this.catchTimer = setInterval(() => this.spawnCatchable(), 1800);
  },

  caughtIds() {
    return Store.get('dex', []);
  },

  spawnCatchable() {
    const area = document.getElementById('catchArea');
    if (!area || document.getElementById('game-catch').classList.contains('hidden')) return;
    if (area.children.length >= 4) return;

    const c = CREATURES[Math.floor(Math.random() * CREATURES.length)];
    const el = document.createElement('div');
    el.className = 'catchable';
    el.innerHTML = creatureSVG(c);
    el.style.left = Math.random() * 80 + '%';
    el.style.top = Math.random() * 70 + '%';
    area.appendChild(el);

    // Wander a little, then leave if not caught.
    const wander = () => {
      el.style.left = Math.random() * 80 + '%';
      el.style.top = Math.random() * 70 + '%';
    };
    const wanderTimer = setInterval(wander, 1200);
    const leaveTimer = setTimeout(() => {
      clearInterval(wanderTimer);
      el.remove();
    }, 4200);

    el.addEventListener('click', () => {
      clearInterval(wanderTimer);
      clearTimeout(leaveTimer);
      el.remove();
      this.catchScore += 1;
      document.getElementById('catchScore').textContent = this.catchScore;

      const dex = this.caughtIds();
      if (!dex.includes(c.id)) {
        dex.push(c.id);
        Store.set('dex', dex);
        Companion.say(`Caught ${c.name}! New Dex entry.`, 4000);
        this.renderDex();
      } else {
        Companion.say(`Caught another ${c.name}.`, 2000);
      }
    });
  },

  renderDex() {
    const grid = document.getElementById('dexGrid');
    if (!grid) return;
    const dex = this.caughtIds();
    grid.innerHTML = '';
    for (const c of CREATURES) {
      const got = dex.includes(c.id);
      const cell = document.createElement('div');
      cell.className = 'dex-cell' + (got ? '' : ' unknown');
      cell.innerHTML = `<div class="dex-thumb">${got ? creatureSVG(c) : creatureSVG(c)}</div>
                        <div class="small">${got ? c.name : '???'}</div>`;
      grid.appendChild(cell);
    }
    document.getElementById('dexCount').textContent = `Dex: ${dex.length} / ${CREATURES.length}`;
  },

  // ---------- Sliding puzzle ----------
  puzzle: [],
  puzzleMoves: 0,

  initPuzzle() {
    const board = document.getElementById('puzzleBoard');
    board.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-i]');
      if (!tile) return;
      this.tryMove(Number(tile.dataset.i));
    });
    document.getElementById('puzzleShuffle').addEventListener('click', () => this.newPuzzle());
    this.newPuzzle();
  },

  newPuzzle() {
    // Start solved, then apply random legal moves so the result is always solvable.
    let p = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    let blank = 8;
    let last = -1;
    for (let k = 0; k < 200; k++) {
      const nbrs = this.neighbors(blank).filter((n) => n !== last);
      const next = nbrs[Math.floor(Math.random() * nbrs.length)];
      [p[blank], p[next]] = [p[next], p[blank]];
      last = blank;
      blank = next;
    }
    this.puzzle = p;
    this.puzzleMoves = 0;
    this.renderPuzzle();
  },

  neighbors(i) {
    const r = Math.floor(i / 3), c = i % 3, out = [];
    if (r > 0) out.push(i - 3);
    if (r < 2) out.push(i + 3);
    if (c > 0) out.push(i - 1);
    if (c < 2) out.push(i + 1);
    return out;
  },

  tryMove(i) {
    const blank = this.puzzle.indexOf(0);
    if (!this.neighbors(blank).includes(i)) return;
    [this.puzzle[blank], this.puzzle[i]] = [this.puzzle[i], this.puzzle[blank]];
    this.puzzleMoves++;
    this.renderPuzzle();
    if (this.puzzle.every((v, idx) => v === (idx + 1) % 9)) {
      Companion.say(`Solved in ${this.puzzleMoves} moves!`, 4000);
    }
  },

  renderPuzzle() {
    const board = document.getElementById('puzzleBoard');
    board.innerHTML = this.puzzle
      .map((v, i) => (v === 0
        ? `<div class="tile blank"></div>`
        : `<div class="tile" data-i="${i}">${v}</div>`))
      .join('');
    document.getElementById('puzzleMoves').textContent = this.puzzleMoves;
  },

  // ---------- Memory match ----------
  memCards: [],
  memFlipped: [],
  memLock: false,
  memMoves: 0,
  memMatched: 0,

  initMemory() {
    document.getElementById('memoryReset').addEventListener('click', () => this.newMemory());
    this.newMemory();
  },

  newMemory() {
    // One pair per creature: 3 creatures x 2 = 6 cards.
    const pairs = CREATURES.flatMap((c) => [c, c]);
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    this.memCards = pairs.map((c, idx) => ({ id: idx, creature: c, open: false, matched: false }));
    this.memFlipped = [];
    this.memLock = false;
    this.memMoves = 0;
    this.memMatched = 0;
    this.renderMemory();
  },

  renderMemory() {
    const board = document.getElementById('memoryBoard');
    board.innerHTML = '';
    for (const card of this.memCards) {
      const el = document.createElement('div');
      el.className = 'mem-card' + (card.open || card.matched ? ' open' : '') + (card.matched ? ' matched' : '');
      el.innerHTML = card.open || card.matched
        ? `<div class="mem-thumb">${creatureSVG(card.creature)}</div>`
        : '<div class="mem-back">?</div>';
      el.addEventListener('click', () => this.flip(card.id));
      board.appendChild(el);
    }
    document.getElementById('memoryMoves').textContent = this.memMoves;
  },

  flip(id) {
    if (this.memLock) return;
    const card = this.memCards[id];
    if (card.open || card.matched) return;

    card.open = true;
    this.memFlipped.push(card);
    this.renderMemory();

    if (this.memFlipped.length === 2) {
      this.memMoves++;
      const [a, b] = this.memFlipped;
      if (a.creature.id === b.creature.id) {
        a.matched = b.matched = true;
        a.open = b.open = false;
        this.memMatched += 2;
        this.memFlipped = [];
        this.renderMemory();
        if (this.memMatched === this.memCards.length) {
          Companion.say(`All pairs found in ${this.memMoves} moves!`, 4000);
        }
      } else {
        this.memLock = true;
        setTimeout(() => {
          a.open = b.open = false;
          this.memFlipped = [];
          this.memLock = false;
          this.renderMemory();
        }, 800);
      }
    }
  },

  // Fill, line measure, and area split challenges.
  measureMode: 'fill',
  measureChallenge: null,
  measureValue: 50,
  measureBest: 0,

  initFillMeasure() {
    this.measureBest = Store.get('fill-measure-best', 0);
    document.getElementById('measureBest').textContent = `Best score: ${this.measureBest}`;
    document.querySelectorAll('[data-measure-mode]').forEach((button) => {
      button.addEventListener('click', () => {
        this.measureMode = button.dataset.measureMode;
        document.querySelectorAll('[data-measure-mode]').forEach((b) => b.classList.toggle('active', b === button));
        this.newMeasureChallenge();
      });
    });
    document.getElementById('measureNext').addEventListener('click', () => this.newMeasureChallenge());
    document.getElementById('measureCheck').addEventListener('click', () => this.checkMeasure());
    document.getElementById('measureValue').addEventListener('input', (event) => {
      this.measureValue = Number(event.target.value);
      this.drawMeasureBoard();
    });
    const canvas = document.getElementById('measureCanvas');
    let drawing = false;
    const setFromPointer = (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * canvas.width / rect.width;
      const y = (event.clientY - rect.top) * canvas.height / rect.height;
      const ch = this.measureChallenge;
      if (ch.mode === 'fill') {
        const [, top, , bottom] = this.shapeBounds(ch.shape);
        this.measureValue = Math.max(0, Math.min(100, Math.round((bottom - y) / (bottom - top) * 100)));
      } else if (ch.mode === 'split') {
        const [left, , right] = this.shapeBounds(ch.shape);
        this.measureValue = Math.max(0, Math.min(100, Math.round((x - left) / (right - left) * 100)));
      } else {
        this.measureValue = Math.max(0, Math.min(100, Math.round((x - ch.startX) / (ch.endX - ch.startX) * 100)));
      }
      document.getElementById('measureValue').value = this.measureValue;
      this.updateMeasureValueText();
      this.drawMeasureBoard();
    };
    canvas.addEventListener('pointerdown', (event) => {
      drawing = true;
      canvas.setPointerCapture(event.pointerId);
      setFromPointer(event);
    });
    canvas.addEventListener('pointermove', (event) => { if (drawing) setFromPointer(event); });
    canvas.addEventListener('pointerup', () => { drawing = false; });
    canvas.addEventListener('pointercancel', () => { drawing = false; });
    this.newMeasureChallenge();
  },

  newMeasureChallenge() {
    const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
    if (this.measureMode === 'fill') {
      const shapes = ['circle', 'square', 'triangle', 'star'];
      this.measureChallenge = { mode: 'fill', shape: shapes[rand(0, shapes.length - 1)], target: rand(18, 82) };
    } else if (this.measureMode === 'split') {
      const shapes = ['circle', 'square', 'rectangle', 'triangle', 'diamond', 'parallelogram', 'trapezoid', 'pentagon', 'hexagon', 'octagon', 'star', 'heart', 'irregular'];
      const shape = shapes[rand(0, shapes.length - 1)];
      const pointCount = rand(6, 9);
      const points = shape === 'irregular'
        ? Array.from({ length: pointCount }, (_, i) => {
            const angle = -Math.PI / 2 + i * Math.PI * 2 / pointCount;
            const radius = 0.68 + Math.random() * 0.32;
            return [240 + Math.cos(angle) * 92 * radius, 116 + Math.sin(angle) * 78 * radius];
          })
        : null;
      this.measureChallenge = { mode: 'split', shape, points, target: rand(15, 85) };
    } else {
      const kind = Math.random() < 0.35 ? 'between' : (Math.random() < 0.5 ? 'from-left' : 'from-right');
      const startX = kind === 'between' ? rand(95, 145) : (kind === 'from-right' ? 430 : 50);
      const endX = kind === 'between' ? rand(335, 385) : (kind === 'from-right' ? 50 : 430);
      this.measureChallenge = { mode: 'measure', kind, startX, endX, target: rand(18, 82) };
    }
    this.measureValue = 50;
    document.getElementById('measureValue').value = this.measureValue;
    document.getElementById('measureResult').textContent = '';
    this.updateMeasureValueText();
    this.drawMeasureBoard();
  },

  shapeBounds(shape) {
    if (this.measureMode === 'split' || ['rectangle', 'diamond', 'parallelogram', 'trapezoid', 'pentagon', 'hexagon', 'octagon', 'heart', 'irregular'].includes(shape)) return [130, 35, 350, 197];
    if (shape === 'square') return [150, 42, 330, 192];
    if (shape === 'triangle') return [145, 38, 335, 192];
    if (shape === 'star') return [145, 38, 335, 192];
    return [155, 40, 325, 192];
  },

  drawShape(ctx, shape) {
    ctx.beginPath();
    if (shape === 'circle') ctx.ellipse(240, 116, 84, 77, 0, 0, Math.PI * 2);
    else if (shape === 'square') ctx.rect(150, 42, 180, 150);
    else if (shape === 'triangle') { ctx.moveTo(240, 38); ctx.lineTo(335, 192); ctx.lineTo(145, 192); ctx.closePath(); }
    else {
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + i * Math.PI / 5;
        const radius = i % 2 === 0 ? 88 : 39;
        const x = 240 + Math.cos(angle) * radius;
        const y = 116 + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
  },

  traceSplitShape(ctx, ch) {
    const [l, t, r, b] = this.shapeBounds(ch.shape);
    const cx = (l + r) / 2, cy = (t + b) / 2;
    const pts = ch.points;
    ctx.beginPath();
    if (ch.shape === 'circle') ctx.ellipse(cx, cy, 88, 75, 0, 0, Math.PI * 2);
    else if (ch.shape === 'square') ctx.rect(160, 43, 160, 150);
    else if (ch.shape === 'rectangle') ctx.rect(140, 60, 200, 112);
    else if (ch.shape === 'triangle') { ctx.moveTo(cx, 38); ctx.lineTo(345, 192); ctx.lineTo(135, 192); ctx.closePath(); }
    else if (ch.shape === 'diamond') { ctx.moveTo(cx, 35); ctx.lineTo(345, cy); ctx.lineTo(cx, 197); ctx.lineTo(135, cy); ctx.closePath(); }
    else if (ch.shape === 'parallelogram') { ctx.moveTo(185, 42); ctx.lineTo(345, 42); ctx.lineTo(295, 190); ctx.lineTo(135, 190); ctx.closePath(); }
    else if (ch.shape === 'trapezoid') { ctx.moveTo(185, 42); ctx.lineTo(295, 42); ctx.lineTo(350, 190); ctx.lineTo(130, 190); ctx.closePath(); }
    else if (ch.shape === 'heart') {
      ctx.moveTo(cx, 190); ctx.bezierCurveTo(215, 155, 132, 105, 148, 72);
      ctx.bezierCurveTo(165, 34, 218, 42, cx, 75); ctx.bezierCurveTo(265, 38, 318, 34, 333, 72);
      ctx.bezierCurveTo(350, 110, 270, 162, cx, 190); ctx.closePath();
    } else {
      const count = ch.shape === 'star' ? 10 : (ch.shape === 'pentagon' ? 5 : ch.shape === 'hexagon' ? 6 : 8);
      const vertices = pts || Array.from({ length: count }, (_, i) => {
        const angle = -Math.PI / 2 + i * Math.PI * 2 / count;
        const radius = ch.shape === 'star' && i % 2 ? 38 : 88;
        return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
      });
      vertices.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
    }
  },

  splitAreaPercent(ch, cutX) {
    const sample = document.createElement('canvas');
    sample.width = 480; sample.height = 230;
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    this.traceSplitShape(ctx, ch);
    ctx.fillStyle = '#fff'; ctx.fill();
    const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
    let total = 0, left = 0;
    for (let y = 0; y < sample.height; y += 2) for (let x = 0; x < sample.width; x += 2) {
      if (pixels[(y * sample.width + x) * 4 + 3] > 0) { total++; if (x <= cutX) left++; }
    }
    return total ? Math.round(left * 100 / total) : 50;
  },

  updateMeasureValueText() {
    const slider = document.getElementById('measureValue');
    slider.value = this.measureValue;
    // For a right-origin task, 0% is physically at the right end and the
    // percentage grows as the marker moves left. Keep the slider thumb aligned
    // with that same direction so it doesn't feel like a reversed control.
    slider.dir = this.measureChallenge?.mode === 'measure' && this.measureChallenge.kind === 'from-right'
      ? 'rtl'
      : 'ltr';
    document.getElementById('measureValueLabel').textContent = this.measureMode === 'fill' ? 'Fill amount' : this.measureMode === 'split' ? 'Cut position' : 'Marker position';
  },

  drawMeasureBoard() {
    const canvas = document.getElementById('measureCanvas');
    if (!canvas || !this.measureChallenge) return;
    const ctx = canvas.getContext('2d');
    const ch = this.measureChallenge;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1b1930'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 230); ctx.stroke(); }

    if (ch.mode === 'fill') {
      document.getElementById('measurePrompt').textContent = `Fill the ${ch.shape} to ${ch.target}%. Click, drag, or use the slider.`;
      const [left, top, right, bottom] = this.shapeBounds(ch.shape);
      this.drawShape(ctx, ch.shape);
      ctx.save(); ctx.clip();
      ctx.fillStyle = 'rgba(60,202,224,.78)';
      ctx.fillRect(0, bottom - (bottom - top) * this.measureValue / 100, canvas.width, bottom);
      ctx.restore();
      this.drawShape(ctx, ch.shape);
      ctx.strokeStyle = '#d7faff'; ctx.lineWidth = 4; ctx.stroke();
    } else if (ch.mode === 'split') {
      const [left, top, right, bottom] = this.shapeBounds(ch.shape);
      const cutX = left + (right - left) * this.measureValue / 100;
      document.getElementById('measurePrompt').textContent = `Cut off ${ch.target}% of the ${ch.shape} from the left. Drag the line to place your cut.`;
      this.traceSplitShape(ctx, ch);
      ctx.fillStyle = 'rgba(60,202,224,.35)'; ctx.fill();
      ctx.save(); this.traceSplitShape(ctx, ch); ctx.clip();
      ctx.fillStyle = 'rgba(60,202,224,.85)'; ctx.fillRect(0, 0, cutX, canvas.height);
      ctx.restore();
      this.traceSplitShape(ctx, ch); ctx.strokeStyle = '#d7faff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(cutX, top - 10); ctx.lineTo(cutX, bottom + 10); ctx.stroke(); ctx.setLineDash([]);
    } else {
      const { startX, endX, kind, target } = ch;
      document.getElementById('measurePrompt').textContent = kind === 'between'
        ? `Place the marker ${target}% of the way from A to B.`
        : `Place the marker ${target}% from the ${kind === 'from-right' ? 'right' : 'left'} end.`;
      const y = 116;
      ctx.strokeStyle = '#d8d4ed'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(Math.min(startX, endX), y); ctx.lineTo(Math.max(startX, endX), y); ctx.stroke();
      ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#c9c3e4';
      ctx.fillText(kind === 'between' ? 'A' : (kind === 'from-right' ? 'RIGHT' : 'LEFT'), startX, 82);
      ctx.fillText(kind === 'between' ? 'B' : (kind === 'from-right' ? 'LEFT' : 'RIGHT'), endX, 82);
      for (let i = 0; i <= 10; i++) {
        const x = startX + (endX - startX) * i / 10;
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9); ctx.stroke();
      }
      const markerX = startX + (endX - startX) * this.measureValue / 100;
      ctx.fillStyle = '#5ce2e6'; ctx.beginPath(); ctx.arc(markerX, y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#efffff'; ctx.lineWidth = 3; ctx.stroke();
    }
  },

  checkMeasure() {
    const ch = this.measureChallenge;
    const estimate = ch.mode === 'split'
      ? this.splitAreaPercent(ch, this.shapeBounds(ch.shape)[0] + (this.shapeBounds(ch.shape)[2] - this.shapeBounds(ch.shape)[0]) * this.measureValue / 100)
      : this.measureValue;
    const error = Math.abs(estimate - ch.target);
    const points = Math.max(0, 100 - Math.round(error * 2));
    const result = document.getElementById('measureResult');
    result.textContent = error === 0
      ? `Perfect! Your estimate was ${estimate}%. The target was ${ch.target}%. +${points} points.`
      : `Your estimate: ${estimate}%. Target: ${ch.target}% (${error}% off). You scored ${points}/100.`;
    this.measureBest = Math.max(this.measureBest, points);
    Store.set('fill-measure-best', this.measureBest);
    document.getElementById('measureBest').textContent = `Best score: ${this.measureBest}`;
  },
};
