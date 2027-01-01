// Desktop companion: pointer-aware reactions, drag movement and quick actions.
(function () {
  const petEl = document.getElementById('pet');
  const bubble = document.getElementById('petBubble');
  let bubbleTimer = null;
  let press = null;
  let moved = false;
  let moveTimer = null;
  let interactionUntil = 0;
  let tapTimer = null;
  let gastlyVisible = false;
  let renderedCharacter = null;

  const selected = () => PetSystem.current();

  function say(text, ms = 2600) {
    bubble.textContent = text;
    bubble.classList.remove('hidden');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.add('hidden'), ms);
  }

  // A slow sprite search may finish after switching to a made character, which is always drawn
  function showAsset(found) { petEl.classList.toggle('using-asset', found && !selected().custom); }

  async function render() {
    const pokemon = selected();
    const sleeping = PetSystem.stats().sleeping;
    if (renderedCharacter !== pokemon.id) {
      renderedCharacter = pokemon.id;
      gastlyVisible = pokemon.id !== 'gastly';
    }
    petEl.classList.toggle('gastly-hidden', pokemon.id === 'gastly' && !gastlyVisible);
    petEl.dataset.movement = pokemon.movement;
    petEl.dataset.spriteStyle = PetSystem.data.settings.spriteStyle || 'animated';
    petEl.style.setProperty('--scale', PetSystem.data.settings.scale * pokemon.scale);
    petEl.classList.toggle('sleeping', sleeping);

    const changed = petEl.dataset.character !== pokemon.id || petEl.dataset.sleeping !== String(sleeping);
    if (!changed) return;
    petEl.dataset.character = pokemon.id;
    petEl.dataset.sleeping = String(sleeping);
    if (pokemon.custom) petEl.dataset.action = pokemon.custom.action; else delete petEl.dataset.action;
    petEl.innerHTML = pokemon.custom ? customMarkup(pokemon.custom) : `<img id="assetSprite" class="asset-sprite hidden" alt="" />
      <div class="asset-placeholder" id="assetPlaceholder"><span>✦</span><small>Looking for ${pokemon.name} sprites…</small></div>
      <div class="water-spray" aria-hidden="true"><svg viewBox="0 0 110 72">
        <defs><linearGradient id="waterBody" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#efffff"/><stop offset=".3" stop-color="#8cecff"/><stop offset=".72" stop-color="#30bceF"/><stop offset="1" stop-color="#27a9e6" stop-opacity=".72"/></linearGradient></defs>
        <path class="water-glow" d="M3 37 C27 36 47 29 65 24 C82 19 96 19 107 22 L107 55 C94 56 81 52 64 47 C45 41 25 41 3 41 C9 40 9 38 3 37 Z" />
        <path class="water-jet" d="M3 37 C27 36 47 29 65 24 C82 19 96 19 107 22 L107 55 C94 56 81 52 64 47 C45 41 25 41 3 41 C9 40 9 38 3 37 Z" />
        <path class="water-highlight" d="M7 38 C31 37 49 31 67 27 C82 23 94 23 104 25" />
        <path class="water-splash" d="M96 29 l8 -12 M100 30 l10 -2 M98 34 l8 9 M93 29 l-2 -11" />
        <circle class="water-drop drop-a" cx="78" cy="13" r="3"/><circle class="water-drop drop-b" cx="86" cy="49" r="2.4"/><circle class="water-drop drop-c" cx="56" cy="14" r="2"/>
      </svg></div>`;
    // The other window may have woken the pet, so don't keep a leftover sleep pose
    if (!sleeping && PetSystem.stateForAnimation === 'sleep') PetSystem.stateForAnimation = 'idle';
    const state = sleeping ? 'sleep' : (PetSystem.stateForAnimation || 'idle');
    petEl.dataset.state = state;
    petEl.classList.toggle('toolbar-open', false);
    const found = await AssetEngine.load(pokemon.id, state);
    showAsset(found);
  }

  function customMarkup(character) {
    const icon = EFFECT_ICONS[character.effect];
    return `<img id="assetSprite" class="asset-sprite hidden" alt="" />${Character.svg(character)}${icon ? `<div class="pet-effect" aria-hidden="true"><i>${icon}</i><i>${icon}</i><i>${icon}</i></div>` : ''}`;
  }

  function speak(character) { say(character.sayings[Math.floor(Math.random() * character.sayings.length)]); }

  function transient(state, duration) {
    interactionUntil = Date.now() + duration;
    PetSystem.animate(state);
    setTimeout(() => {
      if (PetSystem.stateForAnimation === state && !press) PetSystem.animate('idle');
    }, duration);
  }

  function interact(doubleTap = false) {
    petEl.classList.remove('toolbar-open');
    if (doubleTap) PetSystem.care('pet');
    const pokemon = selected();
    if (pokemon.custom) {
      if (!doubleTap) speak(pokemon.custom);
      transient('act', 1150);
    } else if (pokemon.id === 'totodile') {
      const state = Math.random() < 0.55 ? 'jump' : 'watergun';
      if (state === 'watergun') say('Water Gun!', 1100);
      transient(state, state === 'jump' ? 800 : 1150);
    } else if (pokemon.id === 'mew') {
      if (Math.random() < 0.5) transient('swirl', 1250);
      else { say('Mew giggles!'); transient('laugh', 1050); }
    } else {
      interactionUntil = Date.now() + 1700;
      PetSystem.animate('disappear');
      setTimeout(() => {
        if (PetSystem.stateForAnimation !== 'disappear') return;
        PetSystem.animate('reappear');
        setTimeout(() => {
          if (PetSystem.stateForAnimation === 'reappear') PetSystem.animate('idle');
        }, 750);
      }, 800);
    }
  }

  function registerTap() {
    if (selected().id === 'gastly') {
      clearTimeout(tapTimer);
      tapTimer = null;
      if (gastlyVisible) {
        petEl.classList.remove('gastly-appearing');
        petEl.classList.add('gastly-vanishing');
        PetSystem.animate('disappear');
        setTimeout(() => {
          if (selected().id === 'gastly') {
            gastlyVisible = false;
            petEl.classList.remove('gastly-vanishing');
            petEl.classList.add('gastly-hidden');
          }
        }, 550);
      } else {
        gastlyVisible = true;
        petEl.classList.remove('gastly-hidden', 'gastly-vanishing');
        petEl.classList.add('gastly-appearing');
        PetSystem.animate('reappear');
        setTimeout(() => {
          petEl.classList.remove('gastly-appearing');
          if (gastlyVisible && PetSystem.stateForAnimation === 'reappear') PetSystem.animate('idle');
        }, 750);
      }
      return;
    }
    if (tapTimer) {
      clearTimeout(tapTimer);
      tapTimer = null;
      interact(true);
      return;
    }
    tapTimer = setTimeout(() => {
      tapTimer = null;
      interact(false);
    }, 280);
  }

  function endDrag(event, allowClick = true) {
    if (!press || (event && event.pointerId !== press.pointerId)) return;
    const active = press;
    press = null;
    petEl.classList.remove('dragging');
    petEl.style.setProperty('--drag-tilt', '0deg');
    if (petEl.hasPointerCapture?.(active.pointerId)) {
      try { petEl.releasePointerCapture(active.pointerId); } catch {}
    }
    if (allowClick && !moved) registerTap();
    else if (moved && PetSystem.stateForAnimation === 'drag') {
      interactionUntil = Date.now() + 450;
      PetSystem.animate('idle');
    }
    moved = false;
  }

  petEl.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    press = { x: event.screenX, y: event.screenY, pointerId: event.pointerId };
    moved = false;
    petEl.classList.add('dragging');
    try { petEl.setPointerCapture(event.pointerId); } catch {}
  });

  window.addEventListener('pointermove', (event) => {
    if (press && event.pointerId === press.pointerId) {
      const dx = event.screenX - press.x;
      const dy = event.screenY - press.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      press = { ...press, x: event.screenX, y: event.screenY };
      petEl.style.setProperty('--drag-tilt', `${Math.max(-16, Math.min(16, dx * 0.45))}deg`);
      if (PetSystem.stateForAnimation !== 'drag') {
        interactionUntil = Date.now() + 3000;
        PetSystem.animate('drag');
      }
      petControls.moveBy(dx, dy);
      return;
    }
    const rect = petEl.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 9;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 7;
    petEl.style.setProperty('--look-x', `${x.toFixed(1)}px`);
    petEl.style.setProperty('--look-y', `${y.toFixed(1)}px`);
  });

  window.addEventListener('pointerup', (event) => endDrag(event));
  window.addEventListener('pointercancel', (event) => endDrag(event, false));
  petEl.addEventListener('lostpointercapture', (event) => endDrag(event, false));
  window.addEventListener('blur', () => {
    endDrag(null, false);
    petEl.classList.remove('toolbar-open', 'attentive');
  });

  petEl.addEventListener('pointerenter', () => {
    petEl.classList.add('attentive');
    if (!press && !PetSystem.stats().sleeping) {
      interactionUntil = Date.now() + 900;
      PetSystem.animate('look');
    }
  });
  petEl.addEventListener('pointerleave', () => {
    petEl.classList.remove('attentive');
    petEl.style.setProperty('--look-x', '0px');
    petEl.style.setProperty('--look-y', '0px');
    if (!press && PetSystem.stateForAnimation === 'look') PetSystem.animate('idle');
  });

  petEl.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (selected().id === 'gastly' && !gastlyVisible) return;
    petEl.classList.toggle('toolbar-open');
  });

  document.querySelectorAll('.pet-toolbar [data-open]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      petEl.classList.remove('toolbar-open');
      if (button.dataset.open === 'music') {
        petControls.openPanel('music');
        return;
      }
      petControls.openPanel(button.dataset.open);
    });
  });

  window.addEventListener('pokemon-selection', render);
  window.addEventListener('pokemon-save', render);
  window.addEventListener('pokemon-settings', () => {
    petEl.style.setProperty('--scale', PetSystem.data.settings.scale * selected().scale);
  });
  window.addEventListener('pokemon-appearance', () => {
    petEl.dataset.spriteStyle = PetSystem.data.settings.spriteStyle;
    AssetEngine.load(selected().id, PetSystem.stateForAnimation || 'idle')
      .then(showAsset);
  });
  window.addEventListener('pokemon-animation', (event) => {
    if (petEl.dataset.state === event.detail) {
      petEl.dataset.state = '';
      void petEl.offsetWidth;
    }
    petEl.dataset.state = event.detail;
    petEl.classList.toggle('sleeping', event.detail === 'sleep');
    AssetEngine.load(selected().id, event.detail)
      .then(showAsset);
  });
  window.addEventListener('storage', (event) => {
    if (event.key === 'dc:pokemon-save') {
      PetSystem.adopt(Store.get('pokemon-save'));
      render();
    }
    if (event.key === 'dc:settings') render();
  });

  function wander() {
    clearTimeout(moveTimer);
    const pokemon = selected();
    const stats = PetSystem.stats();
    moveTimer = setTimeout(async () => {
      if (!stats.sleeping && !press && Date.now() >= interactionUntil && !(pokemon.id === 'gastly' && !gastlyVisible)) {
        let dx, dy;
        if (pokemon.custom) {
          const floats = pokemon.custom.movement === 'float';
          dx = (Math.random() - 0.5) * (floats ? 85 : 120);
          dy = (Math.random() - 0.5) * (floats ? 105 : 40);
          if (Math.random() < 0.3) { transient('act', 1150); if (Math.random() < 0.4) speak(pokemon.custom); }
          else transient('move', 900);
        } else if (pokemon.movement === 'energetic') {
          dx = (Math.random() - 0.5) * 125;
          dy = (Math.random() - 0.5) * 55;
          const roll = Math.random();
          if (roll < 0.16) { transient('watergun', 1100); say('Water Gun!', 1200); }
          else if (roll < 0.57) transient('jump', 780);
          else transient('walk', 900);
        } else if (pokemon.movement === 'float') {
          dx = (Math.random() - 0.5) * 80;
          dy = (Math.random() - 0.5) * 115;
          if (pokemon.id !== 'gastly' && Math.random() < 0.26) {
            interactionUntil = Date.now() + 1700;
            PetSystem.animate('disappear');
            setTimeout(() => {
              if (PetSystem.stateForAnimation !== 'disappear') return;
              PetSystem.animate('reappear');
              setTimeout(() => { if (PetSystem.stateForAnimation === 'reappear') PetSystem.animate('idle'); }, 750);
            }, 800);
          } else transient('drift', 1100);
        } else if (Math.random() < 0.25) {
          const [[x, y], cursor] = await Promise.all([petControls.getPosition(), petControls.getCursorPosition()]);
          dx = Math.max(-70, Math.min(70, (cursor.x - (x + 80)) * 0.16));
          dy = Math.max(-70, Math.min(70, (cursor.y - (y + 80)) * 0.16));
          transient('follow', 900);
        } else {
          dx = (Math.random() - 0.5) * 100;
          dy = (Math.random() - 0.5) * 90;
          const state = Math.random() < 0.32 ? 'swirl' : (Math.random() < 0.5 ? 'play' : 'hover');
          transient(state, state === 'swirl' ? 1250 : 900);
        }
        petControls.moveBy(dx * PetSystem.data.settings.speed, dy * PetSystem.data.settings.speed);
      }
      wander();
    }, 3500 + Math.random() * 7500);
  }

  // Care messages go through Companion, which only the dashboard loads; here they use this window's bubble
  window.Companion = { say };
  PetSystem.init();
  render();
  wander();
})();
