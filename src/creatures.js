// Original type-themed creatures. Designs are drawn here from scratch (SVG),
// not copied from any existing franchise.
const CREATURES = [
  { id: 'gastly',   name: 'Gastly',   type: 'Ghost',   color: '#9a8ee0', belly: '#ddd8ff', tail: 'none', top: 'none', ghost: true },
  { id: 'mew',      name: 'Mew',      type: 'Psychic', color: '#e58ad0', belly: '#ffe3f5', tail: 'orb',  top: 'curl' },
  { id: 'totodile', name: 'Totodile', type: 'Water',   color: '#4fa3e0', belly: '#d5ecff', tail: 'curl', top: 'fins' },
];

const TYPE_COLORS = {
  Electric: '#ffd84d', Fire: '#ff8a4c', Grass: '#6cc96c', Water: '#4fa3e0',
  Normal: '#f7a8c8', Psychic: '#a77de0', Ice: '#8fe6f2', Rock: '#b9a583',
  Ghost: '#9a8ee0', Steel: '#aab8c8',
};

function creatureById(id) {
  const made = typeof CustomPets !== 'undefined' && CustomPets.get(id);
  return CREATURES.find((c) => c.id === id) || made || CREATURES[0];
}

function tailSVG(c) {
  switch (c.tail) {
    case 'bolt':
      return `<polyline points="88,92 102,84 96,80 110,66" fill="none" stroke="#ffb300" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
    case 'flame':
      return `<path d="M88 92 Q106 88 104 66 Q112 80 108 96 Q104 104 96 100 Z" fill="#ff6a2b"/>
              <path d="M96 92 Q102 86 100 76 Q106 88 102 96 Z" fill="#ffd34d"/>`;
    case 'leaf':
      return `<path d="M88 92 Q110 84 108 62 Q92 70 88 92 Z" fill="#3fa84a"/>
              <path d="M90 90 L104 70" stroke="#2c7a36" stroke-width="2"/>`;
    case 'curl':
      return `<path d="M86 96 Q108 100 108 80 Q108 66 96 70" fill="none" stroke="${c.color}" stroke-width="9" stroke-linecap="round"/>`;
    case 'orb':
      return `<line x1="88" y1="90" x2="100" y2="74" stroke="${c.color}" stroke-width="6" stroke-linecap="round"/>
              <circle cx="104" cy="68" r="9" fill="#e9d5ff" stroke="#b77dff" stroke-width="3"/>`;
    case 'spike':
      return `<polygon points="86,92 114,80 96,98" fill="#cdf6ff" stroke="#6fd3e6" stroke-width="2"/>`;
    case 'wisp':
      return `<path d="M86 92 Q100 100 104 88 Q108 76 100 66 Q96 60 102 52" fill="none" stroke="#cfc8ff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`;
    case 'none':
      return '';
    case 'stub':
    default:
      return `<circle cx="90" cy="94" r="7" fill="${c.color}"/>`;
  }
}

function topSVG(c) {
  switch (c.top) {
    case 'spikes':
      return `<polygon points="44,28 46,4 56,24" fill="#ffd84d" stroke="#e0a800" stroke-width="1.5"/>
              <polygon points="54,22 60,-2 66,22" fill="#ffd84d" stroke="#e0a800" stroke-width="1.5"/>
              <polygon points="64,24 74,4 76,28" fill="#ffd84d" stroke="#e0a800" stroke-width="1.5"/>`;
    case 'flame':
      return `<path d="M60 22 Q52 8 60 0 Q56 12 66 10 Q70 4 68 -2 Q76 10 68 22 Z" fill="#ffb13b"/>`;
    case 'sprout':
      return `<path d="M60 20 Q44 8 56 -4 Q66 6 60 20 Z" fill="#3fa84a"/><path d="M60 20 Q74 8 64 -4 Q56 6 60 20 Z" fill="#2c7a36"/>`;
    case 'fins':
      return `<path d="M34 40 L18 34 L32 52 Z" fill="#2f7fc0"/><path d="M86 40 L102 34 L88 52 Z" fill="#2f7fc0"/>`;
    case 'round':
      return `<circle cx="36" cy="22" r="9" fill="${c.color}"/><circle cx="84" cy="22" r="9" fill="${c.color}"/>`;
    case 'curl':
      return `<path d="M60 20 Q60 4 74 2" stroke="#e9d5ff" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    case 'crystal':
      return `<polygon points="46,28 50,8 54,28" fill="#dff9ff" stroke="#7fd6ea" stroke-width="1.5"/>
              <polygon points="66,28 70,4 74,28" fill="#dff9ff" stroke="#7fd6ea" stroke-width="1.5"/>`;
    default:
      return '';
  }
}

// Returns an SVG string. Animation classes: .eyes (blink), .pet-body (bob).
function creatureSVG(c) {
  const rocks = c.rocky
    ? `<circle cx="34" cy="72" r="7" fill="#8c7a5a"/><circle cx="86" cy="72" r="7" fill="#8c7a5a"/>`
    : '';
  const visor = c.visor
    ? `<rect x="36" y="38" width="48" height="8" rx="4" fill="#33414f" opacity=".85"/>`
    : '';
  // Ghosts float: no legs or feet.
  const feet = c.ghost
    ? ''
    : `<ellipse cx="46" cy="110" rx="9" ry="6" fill="${c.color}"/><ellipse cx="74" cy="110" rx="9" ry="6" fill="${c.color}"/>`;
  const opacity = c.ghost ? ' opacity="0.9"' : '';
  // Ghost gas: soft translucent puffs around a single round body.
  const gas = c.ghost
    ? `<circle cx="34" cy="58" r="13" fill="${c.color}" opacity=".22"/>
       <circle cx="88" cy="60" r="12" fill="${c.color}" opacity=".22"/>
       <circle cx="60" cy="30" r="14" fill="${c.color}" opacity=".2"/>
       <circle cx="40" cy="92" r="11" fill="${c.color}" opacity=".2"/>
       <circle cx="82" cy="94" r="10" fill="${c.color}" opacity=".2"/>
       <circle cx="60" cy="110" r="12" fill="${c.color}" opacity=".18"/>`
    : '';

  // 2.5D: shaded gradients, a ground shadow, and separate depth layers
  // (.layer-back / .layer-body / .layer-head) that shift with the cursor.
  const gid = `g-${c.id}`;
  const defs = `
    <defs>
      <radialGradient id="${gid}-body" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stop-color="#fff" stop-opacity=".35"/>
        <stop offset="60%" stop-color="${c.color}" stop-opacity="1"/>
        <stop offset="100%" stop-color="#000" stop-opacity=".25"/>
      </radialGradient>
      <radialGradient id="${gid}-head" cx="35%" cy="28%" r="75%">
        <stop offset="0%" stop-color="#fff" stop-opacity=".4"/>
        <stop offset="60%" stop-color="${c.color}" stop-opacity="1"/>
        <stop offset="100%" stop-color="#000" stop-opacity=".22"/>
      </radialGradient>
    </defs>`;

  return `
<svg class="sprite" viewBox="0 -14 120 136" xmlns="http://www.w3.org/2000/svg" aria-label="${c.name}">
  ${defs}
  <ellipse class="shadow" cx="60" cy="118" rx="26" ry="5" fill="#000" opacity=".25"/>
  <g${opacity}>
    ${gas}
    <g class="layer-back">${tailSVG(c)}</g>
    <g class="layer-body">
      <ellipse cx="60" cy="88" rx="30" ry="24" fill="url(#${gid}-body)"/>
      <ellipse cx="60" cy="94" rx="18" ry="13" fill="${c.belly}" opacity=".95"/>
      <ellipse cx="50" cy="78" rx="7" ry="4" fill="#fff" opacity=".25" transform="rotate(-20 50 78)"/>
      ${feet}
      ${rocks}
    </g>
    <g class="layer-head">
      ${topSVG(c)}
      <circle cx="60" cy="46" r="28" fill="url(#${gid}-head)"/>
      <ellipse cx="46" cy="30" rx="8" ry="4" fill="#fff" opacity=".3" transform="rotate(-25 46 30)"/>
      ${visor}
      <g class="eyes">
        <circle cx="50" cy="44" r="5.5" fill="#fff"/>
        <circle cx="70" cy="44" r="5.5" fill="#fff"/>
        <circle cx="51" cy="45" r="3" fill="#222"/>
        <circle cx="71" cy="45" r="3" fill="#222"/>
        <circle cx="49.5" cy="43.5" r="1" fill="#fff"/>
        <circle cx="69.5" cy="43.5" r="1" fill="#fff"/>
      </g>
      <circle cx="42" cy="54" r="4" fill="#ff9aa8" opacity=".6"/>
      <circle cx="78" cy="54" r="4" fill="#ff9aa8" opacity=".6"/>
      <path d="M54 58 Q60 63 66 58" stroke="#3a2a2a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;
}
