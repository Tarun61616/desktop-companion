// Turns a character description (JSON written by an AI chat from someone's picture) into a drawn pet.
// The JSON is untrusted: only the choices, hex colours and numbers below reach the SVG, never raw markup.
const CHARACTER_OPTIONS = {
  head: ['round', 'wide', 'tall', 'square'],
  ears: ['none', 'human', 'cat', 'fox', 'dog', 'bear', 'bunny', 'elf'],
  hair: ['none', 'short', 'messy', 'spiky', 'curly', 'bob', 'long', 'ponytail', 'buns', 'mohawk'],
  hat: ['none', 'cap', 'beanie', 'crown', 'bow', 'headphones', 'halo', 'horns', 'unicorn', 'antenna', 'leaf', 'flame'],
  eyes: ['round', 'big', 'dot', 'happy', 'sleepy', 'sharp', 'robot'],
  nose: ['none', 'dot', 'animal', 'snout', 'beak'],
  mouth: ['smile', 'open', 'cat', 'fang', 'flat', 'none'],
  glasses: ['none', 'round', 'square', 'shades'],
  beard: ['none', 'moustache', 'beard'],
  body: ['round', 'slim', 'wide', 'square', 'ghost'],
  outfit: ['none', 'shirt', 'hoodie', 'dress', 'overalls', 'suit', 'armor'],
  extra: ['none', 'scarf', 'cape', 'tie', 'collar', 'backpack'],
  tail: ['none', 'cat', 'fluffy', 'stub', 'lizard', 'fish'],
  wings: ['none', 'bird', 'bat', 'fairy'],
  movement: ['hop', 'walk', 'float'],
  action: ['jump', 'spin', 'flip', 'wiggle', 'dance'],
  effect: ['none', 'sparkles', 'hearts', 'stars', 'music', 'leaves', 'bubbles', 'fire', 'snow'],
};
const CHARACTER_MARKS = ['cheeks', 'freckles', 'whiskers', 'stripes', 'spots', 'mask', 'muzzle'];
const CHARACTER_COLORS = { main: '#f2c9a0', belly: '#fff1df', hair: '#4a3328', outfit: '#4f8fe0', accent: '#ffc94d', eyes: '#2c2a3a' };
const EFFECT_ICONS = { sparkles: '✨', hearts: '💖', stars: '⭐', music: '🎵', leaves: '🍃', bubbles: '🫧', fire: '🔥', snow: '❄️' };
const DETAIL_LIMIT = 30;

const EXAMPLE_CHARACTER = {
  name: 'Biscuit', type: 'Cat',
  colors: { main: '#f0a04b', belly: '#fff0d9', hair: '#c9742a', outfit: '#3f7fd1', accent: '#ffd257', eyes: '#2f6b45' },
  head: 'wide', headSize: 1.05, ears: 'cat', hair: 'none', hat: 'none', eyes: 'big', nose: 'animal', mouth: 'cat', glasses: 'none', beard: 'none',
  marks: ['whiskers', 'stripes', 'muzzle'], body: 'round', outfit: 'none', extra: 'scarf', tail: 'cat', wings: 'none',
  movement: 'hop', action: 'spin', effect: 'hearts', sayings: ['Snack time?', 'Purrrr...', 'Scratch my chin!'],
  details: [{ part: 'body', shape: 'ellipse', x: 75, y: 90, w: 9, h: 7, color: '#c9742a' }],
};

const Character = {
  // ---------- Reading what the AI wrote ----------
  // Chats often wrap JSON in text, code fences or curly quotes, so find the object first.
  parse(text) {
    const source = String(text || '').trim();
    if (!source) throw new Error('Paste the JSON from ChatGPT or Gemini first.');
    if (source.length > 60000) throw new Error('That text is too long to be a character.');
    const start = source.indexOf('{'), end = source.lastIndexOf('}');
    if (start < 0 || end < start) throw new Error('I can\'t find a character in that text. Copy the whole reply, from the first { to the last }.');
    const body = source.slice(start, end + 1);
    const tidy = (s) => s.replace(/,\s*([}\]])/g, '$1');
    for (const attempt of [body, tidy(body), tidy(body.replace(/[“”]/g, '"'))]) {
      try { return this.clean(JSON.parse(attempt)); } catch (error) { if (error.friendly) throw error; }
    }
    throw new Error('That JSON is broken or cut off. Ask the chat to "send the full JSON again", then paste the new reply.');
  },

  // Returns a complete, safe character. Anything missing or unknown falls back to a default.
  clean(input) {
    const raw = input && typeof input === 'object' && !Array.isArray(input) ? (input.character || input) : null;
    if (!raw || typeof raw !== 'object' || !(raw.name || raw.colors)) {
      const error = new Error('That JSON isn\'t a character. Use the prompt from step 1 so the chat knows what to write.');
      error.friendly = true;
      throw error;
    }
    const word = (value, max, fallback) => (typeof value === 'string' ? value.replace(/[^\p{L}\p{N}\p{M} .,!?'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '') || fallback;
    const number = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
    const color = (value, fallback) => {
      const hex = typeof value === 'string' ? value.trim().toLowerCase() : '';
      if (/^#[0-9a-f]{6}$/.test(hex)) return hex;
      return /^#[0-9a-f]{3}$/.test(hex) ? '#' + [...hex.slice(1)].map((c) => c + c).join('') : fallback;
    };
    const out = { version: 1, name: word(raw.name, 18, 'My pet'), type: word(raw.type, 14, 'Custom'), colors: {} };
    const colors = raw.colors && typeof raw.colors === 'object' ? raw.colors : {};
    for (const [key, fallback] of Object.entries(CHARACTER_COLORS)) out.colors[key] = color(colors[key], fallback);
    for (const [key, options] of Object.entries(CHARACTER_OPTIONS)) {
      const value = typeof raw[key] === 'string' ? raw[key].trim().toLowerCase() : '';
      out[key] = options.includes(value) ? value : options[0];
    }
    out.headSize = number(raw.headSize, 0.85, 1.15, 1);
    out.marks = (Array.isArray(raw.marks) ? raw.marks : []).map((m) => String(m).toLowerCase()).filter((m, i, all) => CHARACTER_MARKS.includes(m) && all.indexOf(m) === i);
    out.sayings = (Array.isArray(raw.sayings) ? raw.sayings : []).slice(0, 5).map((s) => word(s, 40, '')).filter(Boolean);
    if (!out.sayings.length) out.sayings = ['Hi there!'];
    out.details = (Array.isArray(raw.details) ? raw.details : []).slice(0, DETAIL_LIMIT).map((d) => {
      if (!d || typeof d !== 'object') return null;
      const part = ['head', 'body', 'back'].includes(d.part) ? d.part : 'head';
      const fill = color(d.color, null);
      if (!fill) return null;
      if (d.shape === 'polygon' || d.shape === 'line') {
        const points = (Array.isArray(d.points) ? d.points : []).slice(0, 16)
          .filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
          .map(([x, y]) => [number(x, -5, 125), number(y, -14, 122)]);
        if (points.length < (d.shape === 'line' ? 2 : 3)) return null;
        return { part, shape: d.shape, points, color: fill, ...(d.shape === 'line' && { width: number(d.width, 0.5, 10, 2) }) };
      }
      if (d.shape !== 'ellipse' && d.shape !== 'rect') return null;
      if (![d.x, d.y, d.w, d.h].every(Number.isFinite)) return null;
      return { part, shape: d.shape, x: number(d.x, -5, 125), y: number(d.y, -14, 122), w: number(d.w, 0.5, 70), h: number(d.h, 0.5, 70), rotate: number(d.rotate, -180, 180, 0), color: fill };
    }).filter(Boolean);
    return out;
  },

  // ---------- The text people copy into ChatGPT or Gemini ----------
  prompt() {
    const list = Object.entries(CHARACTER_OPTIONS).map(([key, options]) => `- "${key}": ${options.join(' | ')}`).join('\n');
    return `I have added a picture. Turn who or what is in it into a small, cute desktop pet by writing a JSON description. An app will draw the pet from your JSON.

Look closely at the picture first: the main colours, face shape, ears, hair, glasses, clothes, markings, and the two or three things that make it easy to recognise. Then choose the closest options. Make a fun cartoon version, not a realistic portrait. If there is no picture, ask me for one and stop.

Reply with ONLY one JSON object in a code block. No comments and no other text.

Fields:
- "name": a short name, 18 characters or fewer
- "type": one or two words, such as Cat, Robot, Human or Plant
- "colors": hex colours like "#f0a04b" for "main" (skin, fur or main surface), "belly" (tummy and muzzle), "hair" (hair, stripes and spots), "outfit" (clothes), "accent" (hat, scarf, trim) and "eyes"
${list}
- "headSize": a number from 0.85 to 1.15
- "marks": a list with any of ${CHARACTER_MARKS.join(', ')}
- "sayings": 3 short things it would say, 40 characters or fewer each
- "details": 5 to 20 small extra shapes for what the options above can't show, such as a logo, a scar, an eye patch, a fringe or a collar tag

How "details" works: the canvas goes from x 0 (left) to 120 (right) and y -14 (top) to 122 (bottom). The head is centred at x 60, y 46 and is about 60 wide and 56 tall. The eyes are at x 48 and x 72, y 48, and the mouth is at x 60, y 61. The body is centred at x 60, y 94 and is about 46 wide and 40 tall. Later shapes are drawn on top of earlier ones. Don't cover the eyes or mouth. Each shape has "part" (head, body or back) and is one of:
- {"part":"body","shape":"ellipse","x":60,"y":94,"w":10,"h":8,"rotate":0,"color":"#ffffff"} (x and y are the centre)
- {"part":"body","shape":"rect","x":60,"y":94,"w":10,"h":8,"rotate":0,"color":"#ffffff"} (x and y are the centre)
- {"part":"head","shape":"polygon","points":[[50,20],[60,10],[70,20]],"color":"#ffffff"}
- {"part":"head","shape":"line","points":[[40,40],[45,44]],"width":2,"color":"#ffffff"}

Here is the format, filled in for a different picture (an orange cat). Don't copy its values:
${JSON.stringify(EXAMPLE_CHARACTER)}`;
  },

  // ---------- Drawing ----------
  shade(hex, amount) {
    const target = amount < 0 ? 0 : 255, mix = Math.abs(amount);
    return '#' + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (target - v) * mix).toString(16).padStart(2, '0'); }).join('');
  },

  count: 0,
  // Same canvas, layers and class names as creatureSVG, so the existing blink and cursor effects apply.
  svg(input) {
    const c = this.clean(input), k = c.colors, id = `ch${++this.count}`;
    const line = this.shade(k.main, -0.38), stroke = `stroke="${line}" stroke-width="1.6" stroke-linejoin="round"`;
    const out = (hex) => `fill="${hex}" stroke="${this.shade(hex, -0.35)}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
    const both = (shape) => `${shape}<g transform="matrix(-1 0 0 1 120 0)">${shape}</g>`; // mirror to the other side
    const has = (mark) => c.marks.includes(mark);
    const [rx, ry] = { round: [30, 28], wide: [33, 26], tall: [27, 31], square: [29, 26] }[c.head];
    const headShape = (attrs) => c.head === 'square' ? `<rect x="${60 - rx}" y="${46 - ry}" width="${rx * 2}" height="${ry * 2}" rx="11" ${attrs}/>` : `<ellipse cx="60" cy="46" rx="${rx}" ry="${ry}" ${attrs}/>`;
    const L = 60 - rx, R = 60 + rx, T = 46 - ry;
    const bodyShape = (attrs) => ({
      round: `<ellipse cx="60" cy="94" rx="23" ry="20" ${attrs}/>`,
      slim: `<rect x="43" y="74" width="34" height="39" rx="15" ${attrs}/>`,
      wide: `<ellipse cx="60" cy="95" rx="29" ry="19" ${attrs}/>`,
      square: `<rect x="38" y="73" width="44" height="40" rx="8" ${attrs}/>`,
      ghost: `<path d="M38 84 Q38 70 60 70 Q82 70 82 84 L85 112 Q79 119 74 111 Q69 105 64 112 Q60 118 55 112 Q50 105 45 111 Q40 119 35 112 Z" ${attrs}/>`,
    }[c.body]);

    const details = (part) => c.details.filter((d) => d.part === part).map((d) => {
      if (d.shape === 'line') return `<polyline points="${d.points.join(' ')}" fill="none" stroke="${d.color}" stroke-width="${d.width}" stroke-linecap="round" stroke-linejoin="round"/>`;
      if (d.shape === 'polygon') return `<polygon points="${d.points.join(' ')}" fill="${d.color}" stroke="${d.color}" stroke-width=".8" stroke-linejoin="round"/>`;
      const turn = d.rotate ? ` transform="rotate(${d.rotate} ${d.x} ${d.y})"` : '';
      return d.shape === 'ellipse' ? `<ellipse cx="${d.x}" cy="${d.y}" rx="${d.w / 2}" ry="${d.h / 2}" fill="${d.color}"${turn}/>`
        : `<rect x="${d.x - d.w / 2}" y="${d.y - d.h / 2}" width="${d.w}" height="${d.h}" rx="${Math.min(d.w, d.h) * 0.15}" fill="${d.color}"${turn}/>`;
    }).join('');

    const wings = { none: '',
      bird: both(`<path d="M42 88 Q20 62 5 70 Q7 78 13 81 Q8 85 12 90 Q17 91 20 91 Q20 98 27 98 Q36 98 42 94 Z" ${out(k.accent)}/>`),
      bat: both(`<path d="M42 90 Q28 66 5 64 Q11 74 8 86 Q16 82 19 92 Q26 87 30 97 Q36 92 42 96 Z" ${out(k.accent)}/>`),
      fairy: both(`<g opacity=".72"><ellipse cx="24" cy="76" rx="18" ry="10" transform="rotate(32 24 76)" ${out(k.accent)}/><ellipse cx="27" cy="97" rx="12" ry="7" transform="rotate(-18 27 97)" ${out(k.accent)}/></g>`) }[c.wings];
    const curve = (d, width) => `<path d="${d}" fill="none" stroke="${line}" stroke-width="${width + 3}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${k.main}" stroke-width="${width}" stroke-linecap="round"/>`;
    const tail = { none: '',
      cat: curve('M78 104 Q100 108 99 90 Q98 78 107 76', 6.5),
      fluffy: `<path d="M76 106 Q96 112 106 96 Q114 78 101 66 Q102 80 91 87 Q80 93 76 106 Z" ${out(k.main)}/><path d="M101 66 Q102 75 97 81 Q104 84 109 84 Q110 74 101 66 Z" fill="${k.belly}"/>`,
      stub: `<circle cx="85" cy="102" r="7" ${out(k.main)}/>`,
      lizard: `<path d="M76 90 Q92 98 98 108 Q106 114 114 104 Q108 120 92 117 Q80 115 72 108 Z" ${out(k.main)}/>`,
      fish: `<path d="M78 100 Q90 100 96 92 Q104 82 112 84 Q106 94 112 108 Q102 110 95 104 Q88 106 78 106 Z" ${out(k.accent)}/>` }[c.tail];
    const hairBack = { long: `<path d="M${L - 3} 42 Q${L - 8} 78 ${L + 1} 94 Q60 102 ${R - 1} 94 Q${R + 8} 78 ${R + 3} 42 Z" ${out(k.hair)}/>`,
      bob: `<path d="M${L - 3} 40 Q${L - 7} 62 ${L + 1} 73 Q60 80 ${R - 1} 73 Q${R + 7} 62 ${R + 3} 40 Z" ${out(k.hair)}/>`,
      ponytail: `<path d="M${R - 8} 22 Q${R + 22} 16 ${R + 18} 48 Q${R + 15} 62 ${R + 6} 66 Q${R + 10} 46 ${R - 4} 34 Z" ${out(k.hair)}/><circle cx="${R - 3}" cy="27" r="4" fill="${k.accent}"/>`,
      buns: both(`<circle cx="${L + 5}" cy="${T + 2}" r="10.5" ${out(k.hair)}/>`) }[c.hair] || '';
    const back = (c.extra === 'cape' ? `<path d="M44 76 Q28 96 26 116 Q60 122 94 116 Q92 96 76 76 Z" ${out(k.accent)}/>` : '')
      + (c.extra === 'backpack' ? `<rect x="31" y="76" width="58" height="30" rx="11" ${out(k.accent)}/>` : '');

    const sleeves = ['shirt', 'hoodie', 'suit', 'armor'].includes(c.outfit);
    const armX = { round: 37, slim: 42, wide: 31, square: 36, ghost: 37 }[c.body];
    const arms = both(`<ellipse cx="${armX}" cy="91" rx="5.5" ry="10.5" transform="rotate(24 ${armX} 91)" ${out(sleeves ? k.outfit : k.main)}/>${sleeves ? `<circle cx="${armX - 4}" cy="99.5" r="4.6" ${out(k.main)}/>` : ''}`);
    const feet = c.body === 'ghost' ? '' : both(`<ellipse cx="48" cy="113" rx="9" ry="5.6" ${out(['overalls', 'suit', 'armor', 'hoodie', 'shirt'].includes(c.outfit) ? k.accent : k.main)}/>`);
    const dark = this.shade(k.outfit, -0.28), light = this.shade(k.outfit, 0.22);
    const outfit = { none: `<ellipse cx="60" cy="98" rx="14" ry="13.5" fill="${k.belly}"/>`,
      shirt: `<rect x="25" y="66" width="70" height="36" fill="${k.outfit}"/><rect x="25" y="101" width="70" height="20" fill="${dark}"/><path d="M50 72 Q60 84 70 72 Z" fill="${k.main}"/>`,
      hoodie: `<rect x="25" y="66" width="70" height="56" fill="${k.outfit}"/><path d="M48 98 L72 98 L76 109 L44 109 Z" fill="${dark}"/><path d="M42 73 Q60 90 78 73 L78 68 L42 68 Z" fill="${light}"/><path d="M55 80 V91 M65 80 V91" stroke="${k.accent}" stroke-width="1.8" stroke-linecap="round"/>`,
      dress: `<rect x="25" y="66" width="70" height="56" fill="${k.outfit}"/><path d="M50 72 Q60 84 70 72 Z" fill="${k.main}"/><rect x="25" y="90" width="70" height="4.5" fill="${k.accent}"/>`,
      overalls: `<rect x="25" y="66" width="70" height="26" fill="${k.accent}"/><rect x="25" y="91" width="70" height="30" fill="${k.outfit}"/><rect x="49" y="82" width="22" height="16" rx="3" fill="${k.outfit}"/><path d="M51 84 L45 70 M69 84 L75 70" stroke="${k.outfit}" stroke-width="5"/><circle cx="52" cy="86" r="1.7" fill="${k.belly}"/><circle cx="68" cy="86" r="1.7" fill="${k.belly}"/>`,
      suit: `<rect x="25" y="66" width="70" height="56" fill="${k.outfit}"/><path d="M49 70 L60 98 L71 70 Z" fill="#fbfbff"/><path d="M49 70 L60 98 L52 96 L44 78 Z M71 70 L60 98 L68 96 L76 78 Z" fill="${light}"/><circle cx="60" cy="103" r="1.7" fill="${k.accent}"/>`,
      armor: `<rect x="25" y="66" width="70" height="56" fill="${k.outfit}"/><path d="M42 78 Q60 90 78 78 L75 95 Q60 103 45 95 Z" fill="${light}"/><rect x="25" y="103" width="70" height="4" fill="${dark}"/><circle cx="60" cy="90" r="4.2" fill="${k.accent}"/>` }[c.outfit];
    const extra = { scarf: `<path d="M41 75 Q60 87 79 75 L80 82 Q60 94 40 82 Z" ${out(k.accent)}/><path d="M69 84 L77 82 L80 99 L71 100 Z" ${out(k.accent)}/>`,
      tie: `<path d="M57 77 L63 77 L62 82 L65 96 L60 101 L55 96 L58 82 Z" ${out(k.accent)}/>`,
      collar: `<path d="M44 76 Q60 86 76 76 L76 80 Q60 90 44 80 Z" ${out(k.accent)}/><circle cx="60" cy="88" r="3.8" ${out('#ffd257')}/>`,
      cape: `<path d="M44 74 Q60 84 76 74 L76 78 Q60 88 44 78 Z" ${out(k.accent)}/>`,
      backpack: both(`<path d="M46 74 Q43 84 45 96" fill="none" stroke="${k.accent}" stroke-width="4" stroke-linecap="round"/>`) }[c.extra] || '';

    const inner = this.shade(k.main, -0.14), pink = '#f7a9b0';
    const ears = { none: '',
      human: both(`<ellipse cx="${L}" cy="49" rx="5" ry="7" ${out(k.main)}/>`),
      cat: both(`<path d="M${L + 2} 36 L${L + 3} 7 L${L + 24} ${T + 3} Z" ${out(k.main)}/><path d="M${L + 6} 28 L${L + 7} 14 L${L + 17} ${T + 4} Z" fill="${pink}"/>`),
      fox: both(`<path d="M${L + 1} 38 L${L - 3} 2 L${L + 24} ${T + 4} Z" ${out(k.main)}/><path d="M${L + 5} 30 L${L + 1} 11 L${L + 16} ${T + 5} Z" fill="${k.belly}"/>`),
      dog: '', // floppy ears hang in front of the head
      bear: both(`<circle cx="${L + 7}" cy="${T + 5}" r="10" ${out(k.main)}/><circle cx="${L + 7}" cy="${T + 5}" r="5" fill="${k.belly}"/>`),
      bunny: both(`<ellipse cx="45" cy="6" rx="7.5" ry="19" transform="rotate(-8 45 6)" ${out(k.main)}/><ellipse cx="45" cy="7" rx="3.6" ry="13" transform="rotate(-8 45 7)" fill="${pink}"/>`),
      elf: both(`<path d="M${L + 3} 42 L${L - 15} 36 Q${L - 9} 52 ${L + 3} 56 Z" ${out(k.main)}/>`) }[c.ears];
    const earsFront = c.ears === 'dog' ? both(`<path d="M${L + 11} ${T + 5} Q${L - 11} ${T + 4} ${L - 8} 54 Q${L - 2} 62 ${L + 4} 50 Q${L + 5} 34 ${L + 11} ${T + 5} Z" ${out(this.shade(k.main, -0.22))}/>`) : '';

    const marks = (has('muzzle') ? `<ellipse cx="60" cy="60" rx="15" ry="11" fill="${k.belly}"/>` : '')
      + (has('mask') ? `<path d="M${L} 46 Q${L + 2} 38 46 38 Q56 38 60 44 Q64 38 74 38 Q${R - 2} 38 ${R} 46 Q${R - 4} 58 72 58 Q64 58 60 52 Q56 58 48 58 Q${L + 4} 58 ${L} 46 Z" fill="${k.hair}"/>` : '')
      + (has('stripes') ? `<path d="M60 ${T} V${T + 10} M51 ${T + 1} L53 ${T + 9} M69 ${T + 1} L67 ${T + 9}" stroke="${k.hair}" stroke-width="3.4" stroke-linecap="round"/>${both(`<path d="M${L} 54 L${L + 7} 55 M${L + 2} 61 L${L + 8} 60" stroke="${k.hair}" stroke-width="2.6" stroke-linecap="round"/>`)}` : '')
      + (has('spots') ? `<ellipse cx="73" cy="46" rx="11" ry="12" fill="${k.hair}" opacity=".85"/><ellipse cx="44" cy="27" rx="7" ry="5" fill="${k.hair}" opacity=".85"/>` : '')
      + (has('cheeks') ? both('<ellipse cx="40" cy="57" rx="4.8" ry="3.2" fill="#ff8f9f" opacity=".6"/>') : '')
      + (has('freckles') ? both(`<g fill="${this.shade(k.main, -0.3)}"><circle cx="40" cy="56" r="1"/><circle cx="44" cy="58" r="1"/><circle cx="41" cy="60" r="1"/></g>`) : '')
      + (has('whiskers') ? both(`<path d="M42 58 L27 55 M42 61 L27 62" stroke="${this.shade(k.main, -0.5)}" stroke-width="1.2" stroke-linecap="round"/>`) : '');

    // Light lines on a dark face, dark lines on a light one.
    const faceTone = has('muzzle') ? k.belly : k.main;
    const bright = [1, 3, 5].reduce((sum, i, n) => sum + parseInt(faceTone.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][n], 0);
    const ink = bright < 85 ? '#f4efff' : '#3a2a2a';
    const eye = (rim, pupil) => both(`<circle cx="48" cy="48" r="${rim}" fill="#fff" stroke="#2b2433" stroke-width=".8"/>`) + [48, 72].map((x) => `<circle cx="${x}" cy="48.6" r="${pupil}" fill="${k.eyes}"/><circle cx="${x}" cy="48.6" r="${pupil * 0.55}" fill="#17131f"/><circle cx="${x - 1.5}" cy="46.6" r="${pupil * 0.36}" fill="#fff"/>`).join('');
    const eyes = { round: () => eye(5.6, 3.7), big: () => eye(7.6, 5.6),
      dot: () => both(`<circle cx="48" cy="48" r="3.3" fill="${bright < 85 && !has('mask') ? '#fff' : k.eyes}"/>`),
      happy: () => both(`<path d="M42.5 50 Q48 42 53.5 50" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`),
      sleepy: () => eye(5.8, 3.7) + both(`<path d="M41.6 48 A6.4 6.4 0 0 1 54.4 48 Z" fill="${inner}" stroke="${line}" stroke-width="1"/>`),
      sharp: () => eye(5.8, 3.7) + both(`<path d="M40.5 41 L54.5 46.5 L54 41 Z" fill="${has('mask') ? k.hair : k.main}"/><path d="M41 41.5 L54.5 46.5" stroke="${line}" stroke-width="2.4" stroke-linecap="round"/>`),
      robot: () => both(`<rect x="41.5" y="42" width="13" height="12" rx="3.5" fill="#15202b"/><rect x="44.5" y="45" width="7" height="6" rx="2" fill="${k.eyes}"/>`) }[c.eyes]();
    const asleep = both(`<path d="M42.5 48 Q48 53 53.5 48" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`);
    const nose = { none: '', dot: `<ellipse cx="60" cy="55" rx="2.6" ry="1.9" fill="${this.shade(k.main, -0.22)}"/>`, animal: '<path d="M56 53.4 Q60 51.6 64 53.4 Q63 57.4 60 57.6 Q57 57.4 56 53.4 Z" fill="#3b2a33"/>',
      snout: `<ellipse cx="60" cy="56.5" rx="9" ry="6" ${out(this.shade(k.main, -0.1))}/><circle cx="56.8" cy="56.5" r="1.5" fill="${line}"/><circle cx="63.2" cy="56.5" r="1.5" fill="${line}"/>`,
      beak: `<path d="M51 55 Q60 49 69 55 Q62 65 60 65 Q58 65 51 55 Z" ${out(k.accent)}/>` }[c.nose];
    const beard = { none: '', moustache: `<path d="M60 57.5 Q52 54.5 46 61 Q54 63.5 60 60 Q66 63.5 74 61 Q68 54.5 60 57.5 Z" ${out(k.hair)}/>`,
      beard: `<path d="M${L + 2} 52 Q${L + 1} 78 60 80 Q${R - 1} 78 ${R - 2} 52 Q${R - 8} 59 70 57.5 Q60 55.5 50 57.5 Q${L + 8} 59 ${L + 2} 52 Z" ${out(k.hair)}/>` }[c.beard];
    const my = c.nose === 'snout' ? 65.5 : 61, lip = c.beard === 'beard' ? '#f7e6e0' : ink, pen = `fill="none" stroke="${lip}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;
    const mouth = c.nose === 'beak' ? '' : { none: '', smile: `<path d="M54 ${my} Q60 ${my + 5.5} 66 ${my}" ${pen}/>`, flat: `<path d="M55 ${my + 1} H65" ${pen}/>`,
      open: `<path d="M53 ${my - 0.5} H67 Q66 ${my + 8.5} 60 ${my + 8.5} Q54 ${my + 8.5} 53 ${my - 0.5} Z" fill="#7c2f3d" stroke="${lip}" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="60" cy="${my + 6}" rx="3.8" ry="2" fill="#ff8f9f"/>`,
      cat: `<path d="M53 ${my - 0.5} Q56.5 ${my + 4.5} 60 ${my - 0.5} Q63.5 ${my + 4.5} 67 ${my - 0.5}" ${pen}/>`,
      fang: `<path d="M54 ${my} Q60 ${my + 5.5} 66 ${my}" ${pen}/><path d="M56 ${my + 1.6} L58 ${my + 6} L60 ${my + 2.8} Z" fill="#fff" stroke="${lip}" stroke-width=".6"/>` }[c.mouth];

    // Hair sits on a cap that follows the head; each style changes the fringe.
    const cap = (fringe, lift = 4) => `<path d="M${L - 1} 47 C${L - 4} ${T - lift - 4} ${R + 4} ${T - lift - 4} ${R + 1} 47 ${fringe} Z" ${out(k.hair)}/>`;
    const side = `Q${R - 1} 38 ${R - 6} 34`;
    const hair = { none: '',
      short: cap(`${side} Q74 37 64 29 Q54 38 ${L + 6} 35 Q${L + 1} 39 ${L - 1} 47`),
      messy: cap(`L${R - 5} 36 L75 41 L70 33 L61 40 L56 32 L46 40 L43 34 L${L + 3} 40 L${L - 1} 47`, 5) + `<path d="M50 ${T - 2} L47 ${T - 10} L58 ${T - 4} L64 ${T - 12} L69 ${T - 2} Z" ${out(k.hair)}/>`,
      spiky: `<path d="M${L - 1} 45 L${L - 9} 28 L${L + 3} 27 L${L + 1} 9 L${L + 14} 16 L51 -2 L60 11 L71 -3 L${R - 13} 16 L${R + 1} 9 L${R - 3} 27 L${R + 9} 28 L${R + 1} 45 L${R - 7} 34 L73 39 L66 31 L58 38 L51 31 L44 39 L${L + 7} 34 Z" ${out(k.hair)}/>`,
      curly: `<g ${out(k.hair)}>${[[L + 1, 38, 8], [L + 3, 26, 9], [L + 12, 17, 10], [52, 13, 10], [66, 13, 10], [R - 12, 17, 10], [R - 3, 26, 9], [R - 1, 38, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M${L + 2} 36 Q${L + 6} 18 60 15 Q${R - 6} 18 ${R - 2} 36 Q74 29 60 31 Q46 29 ${L + 2} 36 Z" fill="${k.hair}"/>`,
      bob: cap(`L${R - 5} 37 Q60 41 ${L + 5} 37 L${L - 1} 47`),
      long: cap(`Q${R - 3} 34 62 27 Q56 38 ${L + 4} 39 L${L - 1} 47`),
      ponytail: cap(`${side} Q66 35 54 28 Q46 36 ${L + 5} 36 L${L - 1} 47`),
      buns: cap(`L${R - 5} 36 Q72 33 60 26 Q48 33 ${L + 5} 36 L${L - 1} 47`),
      mohawk: `<path d="M48 ${T + 9} L45 ${T - 8} L53 ${T - 4} L56 ${T - 16} L62 ${T - 6} L70 ${T - 14} L69 ${T - 3} L76 ${T - 4} L72 ${T + 9} Q60 ${T + 14} 48 ${T + 9} Z" ${out(k.hair)}/>` }[c.hair];
    const hairShine = ['short', 'bob', 'long', 'ponytail', 'buns'].includes(c.hair) ? `<path d="M${L + 10} 27 Q${L + 15} 21 ${L + 23} 20" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".3"/>` : '';
    const glasses = { none: '', round: both(`<circle cx="48" cy="48" r="9.3" fill="#fff" fill-opacity=".14" stroke="#2b2433" stroke-width="2"/><path d="M38.8 47 L${L + 1} 45" stroke="#2b2433" stroke-width="2"/>`) + '<path d="M57 47 Q60 45 63 47" fill="none" stroke="#2b2433" stroke-width="2"/>',
      square: both(`<rect x="38.5" y="40.5" width="18" height="14" rx="3" fill="#fff" fill-opacity=".14" stroke="#2b2433" stroke-width="2"/><path d="M38.5 46 L${L + 1} 45" stroke="#2b2433" stroke-width="2"/>`) + '<path d="M56.5 46 H63.5" stroke="#2b2433" stroke-width="2"/>',
      shades: both(`<path d="M37.5 41 H58 Q58 55 48 55 Q38.5 55 37.5 41 Z" fill="#1c1a26"/><path d="M41 44 L46 44 L42.5 50 Z" fill="#fff" opacity=".28"/><path d="M39 43 L${L + 1} 44" stroke="#1c1a26" stroke-width="2.4"/>`) + '<path d="M56 42.5 H64" stroke="#1c1a26" stroke-width="3"/>' }[c.glasses];
    const gold = this.shade(k.accent, 0.12);
    const hat = { none: '',
      cap: `<path d="M${L} 33 C${L + 2} ${T - 11} ${R - 2} ${T - 11} ${R} 33 Q60 25 ${L} 33 Z" ${out(k.accent)}/><path d="M${L + 2} 32 Q60 23 ${R - 2} 32 Q${R + 14} 34 ${R + 12} 38 Q${R - 6} 33 60 32 Q${L + 10} 32 ${L + 2} 32 Z" ${out(this.shade(k.accent, -0.2))}/><circle cx="60" cy="${T - 7}" r="2.4" fill="${this.shade(k.accent, -0.2)}"/>`,
      beanie: `<path d="M${L + 1} 32 C${L + 2} ${T - 13} ${R - 2} ${T - 13} ${R - 1} 32 Z" ${out(k.accent)}/><rect x="${L - 1}" y="27" width="${rx * 2 + 2}" height="9" rx="4.5" ${out(this.shade(k.accent, 0.3))}/><circle cx="60" cy="${T - 9}" r="5.5" ${out(this.shade(k.accent, 0.3))}/>`,
      crown: `<path d="M43 ${T + 4} L40 ${T - 14} L51 ${T - 6} L60 ${T - 18} L69 ${T - 6} L80 ${T - 14} L77 ${T + 4} Q60 ${T - 1} 43 ${T + 4} Z" ${out(gold)}/><circle cx="60" cy="${T - 5}" r="2.4" fill="#e5484d"/>`,
      bow: `<g transform="translate(${R - 12} ${T + 4}) rotate(22)"><path d="M0 0 L-13 -8 L-13 8 Z M0 0 L13 -8 L13 8 Z" ${out(k.accent)}/><circle r="3.8" ${out(this.shade(k.accent, -0.15))}/></g>`,
      headphones: `<path d="M${L - 2} 46 C${L - 4} ${T - 14} ${R + 4} ${T - 14} ${R + 2} 46" fill="none" stroke="#2b2836" stroke-width="5" stroke-linecap="round"/>${both(`<rect x="${L - 7}" y="38" width="11" height="20" rx="5.5" ${out(k.accent)}/>`)}`,
      halo: `<ellipse cx="60" cy="${T - 10}" rx="17" ry="4.6" fill="none" stroke="#e0a92e" stroke-width="5"/><ellipse cx="60" cy="${T - 10}" rx="17" ry="4.6" fill="none" stroke="#ffe27a" stroke-width="3"/>`,
      horns: both(`<path d="M${L + 8} ${T + 9} Q${L + 1} ${T - 5} ${L + 7} ${T - 15} Q${L + 11} ${T - 3} ${L + 19} ${T + 2} Z" ${out(k.accent)}/>`),
      unicorn: `<path d="M54 ${T + 5} L60 ${T - 21} L66 ${T + 5} Z" ${out(gold)}/><path d="M55.5 ${T - 1} L65 ${T - 5} M57.5 ${T - 9} L63 ${T - 11}" stroke="${this.shade(gold, -0.3)}" stroke-width="1.4"/>`,
      antenna: `<path d="M60 ${T + 2} V${T - 12}" stroke="${line}" stroke-width="3"/><circle cx="60" cy="${T - 14}" r="5" ${out(k.accent)}/>`,
      leaf: `<path d="M60 ${T + 2} Q59 ${T - 6} 60 ${T - 8}" stroke="#3b7a3f" stroke-width="2.6"/><path d="M60 ${T - 7} Q44 ${T - 20} 39 ${T - 8} Q47 ${T} 60 ${T - 7} Z M60 ${T - 7} Q74 ${T - 22} 81 ${T - 9} Q73 ${T - 1} 60 ${T - 7} Z" ${out('#5dbb5f')}/>`,
      flame: `<path d="M48 ${T + 5} Q44 ${T - 9} 54 ${T - 13} Q54 ${T - 7} 58 ${T - 8} Q56 ${T - 18} 65 ${T - 24} Q63 ${T - 13} 71 ${T - 10} Q76 ${T - 3} 71 ${T + 5} Q60 ${T} 48 ${T + 5} Z" ${out('#ff7a2f')}/><path d="M54 ${T + 2} Q54 ${T - 5} 61 ${T - 11} Q61 ${T - 5} 66 ${T + 2} Q60 ${T} 54 ${T + 2} Z" fill="#ffd34d"/>` }[c.hat];

    const gradient = (name) => `<radialGradient id="${id}-${name}" cx="36%" cy="26%" r="80%"><stop offset="0%" stop-color="#fff" stop-opacity=".34"/><stop offset="52%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".2"/></radialGradient>`;
    return `<svg class="sprite custom-sprite" viewBox="0 -14 120 136" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${c.name.replace(/"/g, '')}">
  <defs>${gradient('shine')}<clipPath id="${id}-body">${bodyShape('')}</clipPath><clipPath id="${id}-head">${headShape('')}</clipPath></defs>
  <ellipse class="shadow" cx="60" cy="118" rx="27" ry="4" fill="#000" opacity=".22"/>
  <g class="layer-back">${wings}${tail}${back}<g transform="translate(60 74) scale(${c.headSize}) translate(-60 -74)">${hairBack}</g>${details('back')}</g>
  <g class="layer-body">${feet}${bodyShape(`fill="${k.main}"`)}<g clip-path="url(#${id}-body)">${outfit}</g>${bodyShape(`fill="url(#${id}-shine)" ${stroke}`)}${details('body')}${arms}</g>
  <g class="layer-body">${extra}</g>
  <g class="layer-head"><g transform="translate(60 74) scale(${c.headSize}) translate(-60 -74)">
    ${ears}${headShape(`fill="${k.main}"`)}<g clip-path="url(#${id}-head)">${marks}</g>${headShape(`fill="url(#${id}-shine)" ${stroke}`)}
    ${beard}${nose}${mouth}<g class="eyes">${eyes}</g><g class="eyes-asleep">${asleep}</g>${hair}${hairShine}${earsFront}${glasses}${details('head')}${hat}
  </g></g>
</svg>`;
  },
};
if (typeof module !== 'undefined') module.exports = { Character, CHARACTER_OPTIONS, CHARACTER_MARKS, EXAMPLE_CHARACTER, EFFECT_ICONS };
