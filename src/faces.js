// Small Town faces: a friendly clay-style portrait for any person, drawn as an inline SVG string (ST.Faces, also window.Faces).
// Everything is chosen from the person's id and the town's salt with a small hash, so the same person always has the same face
// in one town. Display only: no dice, no clock. Works in the browser and in node.
// Use: ST.Faces.svg(person, size, { bg, day, wear }) with a sim person or { id, sex: 'm' | 'f', age }.
// From S11-C a face shows the life it has had (R82, D16): the day it is drawn for (today, or opts.day: a photograph, a
// decade on the Story tab) gives the age, and what was so that day changes it: a ring while married, a cast for eight weeks,
// a hearing aid, a cane, a drinker's red nose, tired eyes in deep grief, a teenager's dyed hair, a beard grown or shaved,
// the haircut after a divorce, a crew cut for the service, some weight, and the clothes of the job. opts.wear: what was worn
// for a picture ('jersey', 'gown', 'bride', 'suit', or 'none' for their own clothes). Nothing here is saved and nothing in the town reads it.
(function (ST) {
  'use strict';
  const g = typeof window !== 'undefined' ? window : globalThis;
  // The town's salt: person #5 looks different in a different town. Set by Faces.seed(T.seed) when a town loads.
  let salt = 0;

  // ---- a stable "random" number from 0 to 1 for an id and a salt (never a random roll)
  const hash = (id, salt) => {
    let h = (Math.imul(id | 0, 374761393) + Math.imul(salt | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const choose = (list, r) => list[Math.floor(r * list.length) % list.length];

  // ---- colour helpers
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lighter = (c, t) => mix(c, '#ffffff', t);
  const darker = (c, t) => mix(c, '#2a1a12', t);

  // ---- palettes, kept warm and soft so they sit beside the frog
  const SKIN = ['#F6D7C1', '#EFC3A4', '#E2AD88', '#C98E66', '#A86E4C', '#7E4F36'];
  const SKIN_W = [0.2, 0.26, 0.2, 0.14, 0.11, 0.09];
  const HAIR = ['#2B211C', '#4A3326', '#6E4A31', '#9A6A3E', '#C9A267', '#A8502E'];
  const HAIR_W = [0.22, 0.26, 0.2, 0.12, 0.12, 0.08];
  const SHIRT = ['#3E7C74', '#D9A441', '#E07A5F', '#7A9E7E', '#5B7DB1', '#8E6C9E', '#C45C4A', '#4F6D8F', '#B5835A', '#6A8F5B'];
  const BG = ['#DDF0E4', '#FBE3D3', '#FAEEC8', '#DCE9F5', '#E9E1F3', '#F8DDE3', '#E3EDD5', '#D8EEEC'];
  const EYE = '#3A2418';
  const weighted = (list, w, r) => { let s = 0; for (let i = 0; i < list.length; i++) { s += w[i]; if (r < s) return list[i]; } return list[list.length - 1]; };

  const NOST = {}, DYE = ['#4C8BD0', '#D65C97', '#5AA36B', '#1D1B22', '#8A5CC2', '#C93B34'];
  // The clothes of the job: [colour, kind].
  const WEAR = { 'animal control officer': ['#5B6B4A', 'shop'], 'dog warden': ['#5B6B4A', 'shop'], 'line worker': ['#6E8398', 'shop'], machinist: ['#6E8398', 'shop'], foreman: ['#E8E3D6', 'shop'], mechanic: ['#4A6076', 'shop'], plumber: ['#5A7A8C', 'shop'], roofer: ['#8C6A4E', 'shop'], loader: ['#8A7A5C', 'shop'], janitor: ['#7C8A78', 'shop'], 'road crew': ['#E08A2E', 'vest'],
    cook: ['#EDEAE2', 'apron'], server: ['#8FB7A6', 'apron'], bartender: ['#3E3A3C', 'apron'], butcher: ['#EDEAE2', 'apron'], baker: ['#EDEAE2', 'apron'], groomer: ['#8FB7A6', 'apron'], vet: ['#EDEAE2', 'coat'], 'vet tech': ['#7FA6B8', 'coat'], 'counter help': ['#D8B48A', 'apron'], barista: ['#5C6B4E', 'apron'], cashier: ['#C46A54', 'apron'], stocker: ['#C46A54', 'apron'], stylist: ['#4B4350', 'apron'],
    'police chief': ['#2E3F5E', 'badge'], deputy: ['#2E3F5E', 'badge'], doctor: ['#F2F2EE', 'coat'], nurse: ['#A9CBD6', 'plain'], pastor: ['#2B2A2E', 'pastor'], farmhand: ['#4F6E94', 'bib'], coach: ['#3F6E57', 'whistle'] };

  // Children take their colouring from a family-like spread, adults from the town's.
  const looks = (p) => {
    const id = ((p.id | 0) + salt * 100003) | 0, age = p.age == null ? 30 : p.age, sex = p.sex === 'f' ? 'f' : 'm', S = p.s || NOST;
    const skin = weighted(SKIN, SKIN_W, hash(id, 1));
    let hair = weighted(HAIR, HAIR_W, hash(id, 2));
    // Darker skin, darker hair, mostly.
    if (SKIN.indexOf(skin) >= 4 && hash(id, 3) < 0.85) hair = choose(HAIR.slice(0, 2), hash(id, 4));
    // Grey comes in from the fifties.
    const grey = age >= 72 ? 1 : age >= 50 ? Math.min(1, (age - 50) / 22 + (hash(id, 5) - 0.5) * 0.5) : 0;
    let hairC = grey <= 0 ? hair : grey >= 0.85 ? mix('#D9D6D0', '#F3F1EC', hash(id, 6)) : mix(hair, '#CFCBC4', Math.max(0.15, grey));
    const stage = age < 2 ? 'baby' : age < 6 ? 'tot' : age < 13 ? 'kid' : age < 18 ? 'teen' : age < 60 ? 'adult' : 'old';
    let style;
    if (stage === 'baby') style = 'tuft';
    else if (sex === 'f') style = stage === 'tot' || stage === 'kid' ? choose(['pigtails', 'bob', 'long', 'ponytail'], hash(id, 7))
      : stage === 'old' ? choose(['set', 'set', 'bob', 'bun', 'short'], hash(id, 7))
      : choose(['long', 'bob', 'bun', 'ponytail', 'curly', 'long', 'short'], hash(id, 7));
    else style = stage === 'tot' || stage === 'kid' ? choose(['tousled', 'crop', 'curlyshort', 'tousled'], hash(id, 7))
      : stage === 'old' ? choose(['bald', 'bald', 'side', 'crop', 'buzz'], hash(id, 7))
      : stage === 'adult' && age >= 42 ? choose(['side', 'crop', 'bald', 'buzz', 'curlyshort', 'side'], hash(id, 7))
      : choose(['side', 'crop', 'tousled', 'buzz', 'curlyshort', 'side'], hash(id, 7));
    const adultM = sex === 'm' && age >= 20;
    let beard = adultM && hash(id, 8) < (age >= 35 ? 0.32 : 0.2) ? (hash(id, 9) < 0.55 ? 'full' : 'stubble') : '';
    let stache = adultM && !beard && hash(id, 10) < (age >= 50 ? 0.28 : 0.12);
    const glasses = age >= 9 && hash(id, 11) < (age >= 65 ? 0.45 : age >= 40 ? 0.3 : 0.12) ? (hash(id, 12) < 0.6 ? 'round' : 'square') : '';
    const shirt = S.wear === 'jersey' || S.wear === 'gown' ? '#2F6B4F' : S.wear === 'bride' ? '#F4F0E8' : S.wear === 'suit' ? '#3A4456' : S.col || choose(SHIRT, hash(id, 13)), bg = choose(BG, hash(id, 14));
    const smile = choose(['soft', 'soft', 'open', 'grin'], hash(id, 15));
    // What the day changes (S11-C).
    if (S.dye) hairC = DYE[S.dye - 1];
    if (S.beard === 1 && adultM) { beard = hash(id, 9) < 0.7 ? 'full' : 'stubble'; stache = false; } else if (S.beard === 2) { beard = ''; stache = false; }
    if (S.cut === 1) style = sex === 'f' ? (style === 'short' ? 'bob' : 'short') : style === 'bald' ? style : style === 'buzz' ? 'crop' : style === 'crop' ? 'buzz' : 'crop';
    else if (S.cut === 2 && /^(long|ponytail|bun)$/.test(style)) style = 'bob';
    else if (S.cut === 3) { if (sex === 'f') style = 'bun'; else if (style !== 'bald') style = 'buzz'; beard = ''; stache = false; }
    return { id, age, sex, s: S, skin, hair: hairC, grey, stage, style, beard, stache, glasses, shirt, bg, smile, collar: hash(id, 16) };
  };

  // opts (optional): { bg: '#rrggbb' } paints the round backdrop in that colour instead of the face's own pastel.
  // Element ids are fixed for a face (town, person, age, size, backdrop), so the same face gives the same HTML on every
  // draw and the calm redraw leaves it alone. Two copies of one face on a page share identical defs, which is harmless.
  const draw = (p, size, opts) => {
    size = size || 64;
    const L = looks(p), bgKey = (opts && opts.bg ? String(opts.bg).replace(/[^0-9a-z]/gi, '') : ''), k = 'fc' + salt + '_' + (p.id | 0) + '_' + L.age + '_' + size + '_' + bgKey + (p.k ? '_' + p.k : ''), BGC = (opts && opts.bg) || L.bg;
    const skin = L.skin, skinD = darker(skin, 0.16), skinL = lighter(skin, 0.28), line = darker(skin, 0.42);
    const hairL = lighter(L.hair, 0.22), hairD = darker(L.hair, 0.2);
    const small = L.stage === 'baby' || L.stage === 'tot', kid = small || L.stage === 'kid';
    // Children have rounder heads, set a little lower, with bigger eyes and smaller bodies.
    const sc = L.stage === 'baby' ? 0.9 : L.stage === 'tot' ? 0.92 : L.stage === 'kid' ? 0.95 : 1;
    const ty = L.stage === 'baby' ? 10 : L.stage === 'tot' ? 8 : L.stage === 'kid' ? 5 : L.stage === 'teen' ? 2 : 0;
    const S = L.s, wd = S.wide || 0, wear = S.wear;
    const rx = (kid ? 24.5 : L.sex === 'f' ? 22.5 : 23.5) + wd * 1.1, ry = kid ? 24 : 26.5;
    const cx = 60, cy = 52;
    const defs = '<defs>'
      + '<clipPath id="' + k + 'c"><circle cx="60" cy="60" r="60"/></clipPath>'
      + '<radialGradient id="' + k + 's" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="' + skinL + '"/><stop offset=".62" stop-color="' + skin + '"/><stop offset="1" stop-color="' + skinD + '"/></radialGradient>'
      + '<radialGradient id="' + k + 'h" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="' + hairL + '"/><stop offset=".6" stop-color="' + L.hair + '"/><stop offset="1" stop-color="' + hairD + '"/></radialGradient>'
      + '<radialGradient id="' + k + 'b" cx="40%" cy="10%" r="95%"><stop offset="0" stop-color="' + lighter(L.shirt, 0.25) + '"/><stop offset=".7" stop-color="' + L.shirt + '"/><stop offset="1" stop-color="' + darker(L.shirt, 0.2) + '"/></radialGradient>'
      + '<radialGradient id="' + k + 'g" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="' + lighter(BGC, 0.5) + '"/><stop offset="1" stop-color="' + BGC + '"/></radialGradient>'
      + '</defs>';
    const H = 'url(#' + k + 'h)';
    let back = '', front = '';
    // ---- hair, drawn as a back layer (behind the head) and a front layer (over the forehead)
    switch (L.style) {
      case 'tuft':
        front = '<path d="M58 29 C55 22 62 18 65 22 C67 25 64 28 61 27" fill="none" stroke="' + L.hair + '" stroke-width="2.6" stroke-linecap="round"/>';
        break;
      case 'crop':
        front = '<path d="M35.5 55 C33 33 45 22.5 60.5 22.5 C76 22.5 88 33 84.5 55 C83 47 80 42 75 39.5 C67 35.5 52 35.5 45 39.5 C40 42.5 37 48 35.5 55Z" fill="' + H + '"/>';
        break;
      case 'buzz':
        front = '<path d="M36 54 C34.5 33 46 24.5 60 24.5 C74 24.5 86 33 84 54 C82 46 79 41 74 39 C67 36.5 53 36.5 46 39 C41 41 38 46 36 54Z" fill="' + L.hair + '" opacity=".72"/>';
        break;
      case 'side':
        front = '<path d="M35.5 56 C32.5 32 46 21 62 21 C79 21 89 33 84.5 55 C82.5 45 78 39 71 37 C62 35 51 40 45.5 34.5 C41 40 37.5 47 35.5 56Z" fill="' + H + '"/>'
          + '<path d="M47 33 C53 37 62 36.5 70 35.5" fill="none" stroke="' + hairD + '" stroke-width="1.1" stroke-linecap="round" opacity=".5"/>';
        break;
      case 'tousled':
        front = '<path d="M35 55 C31.5 33 45 20.5 60 20.5 C76 20.5 89.5 33 85 55 L81.5 45.5 L77.5 48.5 L73 40.5 L66.5 44.5 L60.5 38.5 L54 43.5 L48 39.5 L44 46.5 L39 44.5Z" fill="' + H + '"/>';
        break;
      case 'curlyshort': {
        let c = ''; const pts = [[38, 48], [40, 39], [46, 31.5], [53.5, 27], [61, 25.5], [68.5, 27], [75, 31.5], [80.5, 39], [82.5, 48], [49, 36], [57, 32.5], [65, 33], [72, 36.5]];
        pts.forEach((q) => { c += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="6.4"/>'; });
        front = '<g fill="' + H + '">' + c + '</g>';
        break;
      }
      case 'bald':
        front = '<path d="M35.5 58 C34.5 50 36 45 38.5 42 C40 47 40.5 52 40.5 58Z M84.5 58 C85.5 50 84 45 81.5 42 C80 47 79.5 52 79.5 58Z" fill="' + H + '"/>'
          + '<ellipse cx="52" cy="33" rx="7" ry="3.2" fill="#fff" opacity=".22" transform="rotate(-18 52 33)"/>';
        break;
      case 'long':
        back = '<path d="M33 52 C30 26 46 17 60 17 C76 17 91 26 87.5 52 L91 96 C78 101 42 101 29 96Z" fill="' + H + '"/>';
        front = '<path d="M36 56 C33.5 31 47.5 20.5 60.5 20.5 C75 20.5 88 31 84.5 57 C81 41 72 33.5 62.5 31.5 C57.5 40 47 46.5 36 56Z" fill="' + H + '"/>';
        break;
      case 'curly': {
        let c = ''; for (let i = 0; i < 15; i++) { const a = Math.PI * (0.92 + i * 1.16 / 14), r = 30; c += '<circle cx="' + (60 + Math.cos(a) * r * 1.02).toFixed(1) + '" cy="' + (58 + Math.sin(a) * r * 1.05).toFixed(1) + '" r="' + (9.5 - Math.abs(i - 7) * 0.25).toFixed(1) + '"/>'; }
        c += '<circle cx="31" cy="76" r="8.5"/><circle cx="89" cy="76" r="8.5"/><circle cx="33" cy="88" r="7"/><circle cx="87" cy="88" r="7"/>';
        back = '<g fill="' + H + '">' + c + '</g>';
        front = '<path d="M36.5 54 C34 33 47 23 60 23 C73 23 86 33 83.5 54 C79 44 71 38.5 60 38.5 C49 38.5 41 44 36.5 54Z" fill="' + H + '"/>'
          + '<g fill="' + H + '"><circle cx="45" cy="38" r="5.5"/><circle cx="53" cy="34" r="5.5"/><circle cx="62" cy="33.5" r="5.5"/><circle cx="70.5" cy="35.5" r="5.5"/><circle cx="77" cy="41" r="5"/></g>';
        break;
      }
      case 'bob':
        back = '<path d="M33 52 C30 26 46 18 60 18 C75 18 90 26 87 52 L88.5 75 C86 80 79 80 76.5 76 L43.5 76 C41 80 34 80 31.5 75Z" fill="' + H + '"/>';
        front = '<path d="M36 51 C35 30.5 48 22.5 60 22.5 C72 22.5 85 30.5 84 51 C76 43.5 44 43.5 36 51Z" fill="' + H + '"/>';
        break;
      case 'bun':
        back = '<circle cx="60" cy="19" r="10.5" fill="' + H + '"/>';
        front = '<path d="M36 55 C34 32 47 23.5 60 23.5 C73 23.5 86 32 84 55 C81 44 72 38 60 38 C48 38 39 44 36 55Z" fill="' + H + '"/>'
          + '<path d="M50 30 C55 33.5 65 33.5 70 30" fill="none" stroke="' + hairD + '" stroke-width="1.1" opacity=".45" stroke-linecap="round"/>';
        break;
      case 'ponytail':
        back = '<path d="M80 40 C96 42 100 62 92 82 C89 88 84 88 85 80 C88 66 86 54 78 48Z" fill="' + H + '"/>';
        front = '<path d="M36 55 C34 32 47 23 60.5 23 C74 23 86 32 84 55 C80 43 71 37 60.5 37 C49 37 40 43 36 55Z" fill="' + H + '"/>'
          + '<circle cx="81.5" cy="43" r="3.4" fill="' + L.shirt + '"/>';
        break;
      case 'pigtails':
        back = '<g fill="' + H + '"><ellipse cx="31" cy="60" rx="7" ry="11" transform="rotate(18 31 60)"/><ellipse cx="89" cy="60" rx="7" ry="11" transform="rotate(-18 89 60)"/></g>'
          + '<circle cx="35.5" cy="49.5" r="3" fill="' + L.shirt + '"/><circle cx="84.5" cy="49.5" r="3" fill="' + L.shirt + '"/>';
        front = '<path d="M36 54 C34 32 47 23 60 23 C73 23 86 32 84 54 C80 44 72 39 60 39 C48 39 40 44 36 54Z" fill="' + H + '"/>'
          + '<path d="M60 23.5 L60 37" stroke="' + hairD + '" stroke-width="1" opacity=".45"/>';
        break;
      case 'set': {
        let c = ''; const pts = [[37, 50], [38.5, 41], [44, 33], [51, 28], [60, 26], [69, 28], [76, 33], [81.5, 41], [83, 50], [48, 37], [56, 34], [64, 34], [72, 37]];
        pts.forEach((q) => { c += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="6.8"/>'; });
        front = '<g fill="' + H + '">' + c + '</g>';
        break;
      }
      case 'short':
        back = '<path d="M34 54 C31 30 46 19 60 19 C75 19 90 30 86 54 L85 64 C82 66 80 64 80 60 L40 60 C40 64 38 66 35 64Z" fill="' + H + '"/>';
        front = '<path d="M36 54 C33.5 31 47 21.5 61 21.5 C76 21.5 87.5 32 84 52 C80 41 70 34 58 36 C51 37 44 42 36 54Z" fill="' + H + '"/>';
        break;
    }

    // ---- face
    const eyeR = small ? 3.9 : kid ? 3.6 : 3.2, eyeY = small ? 57 : 55.5, eyeDX = small ? 9.5 : 9;
    const eyes = [cx - eyeDX, cx + eyeDX].map((x) => '<ellipse cx="' + x + '" cy="' + eyeY + '" rx="' + (eyeR * 0.88).toFixed(2) + '" ry="' + eyeR + '" fill="' + EYE + '"/>'
      + '<circle cx="' + (x + eyeR * 0.32).toFixed(2) + '" cy="' + (eyeY - eyeR * 0.38).toFixed(2) + '" r="' + (eyeR * 0.36).toFixed(2) + '" fill="#fff"/>'
      + '<circle cx="' + (x - eyeR * 0.3).toFixed(2) + '" cy="' + (eyeY + eyeR * 0.35).toFixed(2) + '" r="' + (eyeR * 0.14).toFixed(2) + '" fill="#fff" opacity=".8"/>').join('');
    const browC = L.style === 'bald' || L.grey > 0.5 ? mix(L.hair, '#8d8378', 0.35) : darker(L.hair, 0.05);
    const browLift = hash(L.id, 20) < 0.3 ? 1 : 0;
    const brows = small ? '' : '<path d="M' + (cx - 13) + ' ' + (eyeY - 7 - browLift) + ' Q' + (cx - 9) + ' ' + (eyeY - 10 - browLift) + ' ' + (cx - 5) + ' ' + (eyeY - 7.5) + ' M' + (cx + 5) + ' ' + (eyeY - 7.5) + ' Q' + (cx + 9) + ' ' + (eyeY - 10 - browLift) + ' ' + (cx + 13) + ' ' + (eyeY - 7 - browLift) + '" fill="none" stroke="' + browC + '" stroke-width="' + (L.sex === 'm' ? 2.3 : 1.7) + '" stroke-linecap="round"/>';
    const nose = '<path d="M58 ' + (eyeY + 7.5) + ' Q60 ' + (eyeY + 10) + ' 62 ' + (eyeY + 7.5) + '" fill="none" stroke="' + line + '" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>';
    const my = small ? 69 : 70.5;
    const mouth = L.smile === 'open' || small
      ? '<path d="M53.5 ' + my + ' Q60 ' + (my + 7.5) + ' 66.5 ' + my + ' Z" fill="#8A3B34"/><path d="M56 ' + (my + 3.6) + ' Q60 ' + (my + 6.2) + ' 64 ' + (my + 3.6) + ' Q60 ' + (my + 4.2) + ' 56 ' + (my + 3.6) + 'Z" fill="#E98A86"/>'
      : L.smile === 'grin'
        ? '<path d="M52.5 ' + (my - 0.5) + ' Q60 ' + (my + 6) + ' 67.5 ' + (my - 0.5) + '" fill="none" stroke="#8A3B34" stroke-width="2.1" stroke-linecap="round"/>'
        : '<path d="M54.5 ' + my + ' Q60 ' + (my + 4.2) + ' 65.5 ' + my + '" fill="none" stroke="#8A3B34" stroke-width="2" stroke-linecap="round"/>';
    const cheeks = (S.red ? '<ellipse cx="60" cy="' + (eyeY + 7) + '" rx="4.6" ry="3.6" fill="#D8605A" opacity=".42"/>' : '') + '<g fill="' + (S.red ? '#D8605A' : '#F08C8C') + '" opacity="' + (S.red ? 0.45 : kid ? 0.42 : 0.26) + '"><ellipse cx="' + (cx - 14.5) + '" cy="' + (eyeY + 9.5) + '" rx="5" ry="3.2"/><ellipse cx="' + (cx + 14.5) + '" cy="' + (eyeY + 9.5) + '" rx="5" ry="3.2"/></g>';
    let lines = '';
    if (L.age >= 56) lines += '<path d="M' + (cx - 16.5) + ' ' + (eyeY - 1) + ' l-2.6 -1.2 M' + (cx - 16.5) + ' ' + (eyeY + 1.5) + ' l-2.6 1 M' + (cx + 16.5) + ' ' + (eyeY - 1) + ' l2.6 -1.2 M' + (cx + 16.5) + ' ' + (eyeY + 1.5) + ' l2.6 1" stroke="' + line + '" stroke-width=".9" stroke-linecap="round" opacity=".25"/>';
    if (L.age >= 64) lines += '<path d="M51 ' + (my - 4) + ' q-2 3 -0.5 6 M69 ' + (my - 4) + ' q2 3 0.5 6" fill="none" stroke="' + line + '" stroke-width="1.1" stroke-linecap="round" opacity=".3"/>';
    if (L.age >= 72 && (L.style === 'bald' || L.style === 'buzz')) lines += '<path d="M51 37 q9 -2.5 18 0" fill="none" stroke="' + line + '" stroke-width="1" stroke-linecap="round" opacity=".28"/>';
    if (S.tired) lines += '<path d="M' + (cx - eyeDX - 4) + ' ' + (eyeY + 5) + ' q4 2.6 8 0 M' + (cx + eyeDX - 4) + ' ' + (eyeY + 5) + ' q4 2.6 8 0" fill="none" stroke="#6B5A78" stroke-width="1.7" stroke-linecap="round" opacity=".5"/>';
    if (wd >= 2) lines += '<path d="M50 ' + (cy + ry - 1.5) + ' q10 5 20 0" fill="none" stroke="' + line + '" stroke-width="1.2" stroke-linecap="round" opacity=".3"/>';
    let beard = '';
    if (L.beard === 'full') beard = '<path d="M37 60 C38 78 48 86 60 86 C72 86 82 78 83 60 C80 66 76 70 72 72 C68 68 52 68 48 72 C44 70 40 66 37 60Z" fill="' + H + '"/>'
      + '<path d="M53 ' + (my + 0.5) + ' Q60 ' + (my + 4) + ' 67 ' + (my + 0.5) + '" fill="none" stroke="' + lighter(skin, 0.1) + '" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>';
    else if (L.beard === 'stubble') beard = '<path d="M39 63 C41 78 50 84 60 84 C70 84 79 78 81 63 C77 70 71 74 60 74 C49 74 43 70 39 63Z" fill="' + L.hair + '" opacity=".28"/>';
    const stache = L.stache ? '<path d="M52 ' + (my - 3) + ' C55 ' + (my - 6.5) + ' 59 ' + (my - 5.5) + ' 60 ' + (my - 4) + ' C61 ' + (my - 5.5) + ' 65 ' + (my - 6.5) + ' 68 ' + (my - 3) + ' C64 ' + (my - 2) + ' 62 ' + (my - 2.5) + ' 60 ' + (my - 2.5) + ' C58 ' + (my - 2.5) + ' 56 ' + (my - 2) + ' 52 ' + (my - 3) + 'Z" fill="' + H + '"/>' : '';
    let glasses = '';
    if (L.glasses) {
      const gc = L.age >= 60 ? '#6B5A4E' : '#2F2A28', r = 6.6;
      const lens = (x) => (L.glasses === 'round' ? '<circle cx="' + x + '" cy="' + eyeY + '" r="' + r + '"/>' : '<rect x="' + (x - 7) + '" y="' + (eyeY - 5.4) + '" width="14" height="10.8" rx="3.2"/>');
      glasses = '<g fill="#fff" fill-opacity=".16" stroke="' + gc + '" stroke-width="1.7">' + lens(cx - eyeDX) + lens(cx + eyeDX) + '</g>'
        + '<path d="M' + (cx - 2.4) + ' ' + (eyeY - 0.5) + ' Q60 ' + (eyeY - 2.5) + ' ' + (cx + 2.4) + ' ' + (eyeY - 0.5) + ' M' + (cx - eyeDX - 7) + ' ' + (eyeY - 1) + ' L37 ' + (eyeY - 2.5) + ' M' + (cx + eyeDX + 7) + ' ' + (eyeY - 1) + ' L83 ' + (eyeY - 2.5) + '" fill="none" stroke="' + gc + '" stroke-width="1.5" stroke-linecap="round"/>';
    }

    // ---- body: narrower shoulders for children, a collar for some grown-ups
    const sw = (kid ? 0.78 : L.sex === 'f' ? 0.92 : 1) + (kid ? 0 : wd * 0.05);
    const bx = (x) => (60 + (x - 60) * sw).toFixed(1);
    const body = '<path d="M' + bx(16) + ' 124 C' + bx(18) + ' 100 ' + bx(34) + ' 88 60 88 C' + bx(86) + ' 88 ' + bx(102) + ' 100 ' + bx(104) + ' 124Z" fill="url(#' + k + 'b)"/>';
    const collar = L.stage === 'adult' || L.stage === 'old'
      ? (L.collar < 0.45 ? '<path d="M50 88 L60 100 L70 88 L66 86 L60 93 L54 86Z" fill="' + lighter(L.shirt, 0.55) + '"/>' : L.collar < 0.7 ? '<path d="M51 88 Q60 97 69 88" fill="' + skinD + '"/>' : '')
      : '<path d="M52 88 Q60 95 68 88" fill="' + skinD + '"/>';
    // Over the shirt: the clothes of the job or of the picture, then a sling, a hand with a ring, a cane.
    let over = '';
    if (wear === 'apron') over = '<path d="M44 124 L46 101 Q60 105 74 101 L76 124Z" fill="' + darker(L.shirt, 0.45) + '"/><path d="M46 101 L51 89 M74 101 L69 89" stroke="' + darker(L.shirt, 0.45) + '" stroke-width="2.4"/>';
    else if (wear === 'shop') over = '<rect x="68" y="94" width="11" height="5" rx="1.4" fill="#F3EFE4"/><path d="M70 96.5 h7" stroke="#8A3B34" stroke-width="1.1"/>';
    else if (wear === 'vest') over = '<path d="M44 90 L48 124 M76 90 L72 124" stroke="#F5E663" stroke-width="4"/>';
    else if (wear === 'badge') over = '<path d="M74 91 l2 3.6 4 .5 -2.9 2.8 .8 4 -3.9 -1.9 -3.9 1.9 .8 -4 -2.9 -2.8 4 -.5Z" fill="#E7C24A"/>';
    else if (wear === 'coat') over = '<path d="M52 88 L60 106 L68 88" fill="none" stroke="#C9CCC8" stroke-width="2"/><path d="M50 89 Q46 104 55 104" fill="none" stroke="#5B6B70" stroke-width="1.6"/>';
    else if (wear === 'pastor') over = '<rect x="55.5" y="88.5" width="9" height="4.6" rx="1" fill="#F7F5EF"/>';
    else if (wear === 'bib') over = '<path d="M47 124 L48 99 H72 L73 124Z" fill="#3E5878"/><path d="M48 100 L44 89 M72 100 L76 89" stroke="#3E5878" stroke-width="4"/>';
    else if (wear === 'whistle') over = '<path d="M52 88 L60 101 L68 88" fill="none" stroke="#E9E4D6" stroke-width="1.5"/><circle cx="60" cy="102" r="2.6" fill="#D9A441"/>';
    else if (wear === 'jersey') over = '<path d="M52 88 L60 97 L68 88" fill="none" stroke="#F5EFDC" stroke-width="2.6"/><text x="60" y="104" text-anchor="middle" font-size="8.5" font-weight="800" font-family="Manrope,sans-serif" fill="#F5EFDC">' + (10 + Math.floor(hash(L.id, 77) * 79)) + '</text>';
    else if (wear === 'gown') over = '<path d="M52 88 L60 112 L68 88" fill="none" stroke="#E7C24A" stroke-width="2.4"/>';
    else if (wear === 'bride') over = '<path d="M47 90 Q60 101 73 90" fill="none" stroke="#fff" stroke-width="3"/><circle cx="60" cy="97" r="1.6" fill="#D9C08A"/>';
    else if (wear === 'suit') over = '<path d="M52 88 L60 108 L68 88Z" fill="#F7F5EF"/><path d="M57 91 L63 91 L61.6 94 L63.4 105 L60 108 L56.6 105 L58.4 94Z" fill="#8A3B34"/>';
    if (S.cast) over += '<path d="M50 86 L38 97 M80 97 L70 86" fill="none" stroke="#9DB4C9" stroke-width="3"/><rect x="34" y="92" width="48" height="11" rx="5.5" fill="#F6F3EA" stroke="#D8D2C2" stroke-width="1"/><path d="M44 95.5 l4 4 m0 -4 l-4 4 M56 98 q3 -4 6 0 q3 3 5 -1" fill="none" stroke="#5B7DB1" stroke-width="1.2" stroke-linecap="round"/>';
    else if (S.ring && size >= 40 && wear !== 'jersey' && wear !== 'gown') over += '<g transform="translate(41 97) rotate(-18)"><path d="M-7 12 C-8 3 -6 -2 0 -2 C6 -2 8 3 7 12Z" fill="' + skin + '"/><g stroke="' + skin + '" stroke-width="3.5" stroke-linecap="round"><path d="M-4.8 0 V-5.4"/><path d="M-1.4 -1 V-7.4"/><path d="M2 -1 V-7"/><path d="M5.2 0.6 V-4.4"/></g><path d="M0.2 -2.6 h3.6" stroke="#F2C230" stroke-width="2.2"/><path d="M-3.1 -1 V-4.4 M0.3 -1.4 V-1 M3.6 -0.6 V-4" stroke="' + skinD + '" stroke-width=".7" stroke-linecap="round" opacity=".7"/></g>';
    if (S.cane) over += '<path d="M91 124 V92 C91 84 80 84 80 91" fill="none" stroke="#7A5233" stroke-width="3.6" stroke-linecap="round"/>';
    const neck = '<path d="M52 72 L52 89 Q60 94 68 89 L68 72Z" fill="' + skinD + '"/>';
    const ears = '<g fill="' + skin + '"><ellipse cx="' + (cx - rx + 0.5) + '" cy="' + (eyeY + 2) + '" rx="4.6" ry="6.2"/><ellipse cx="' + (cx + rx - 0.5) + '" cy="' + (eyeY + 2) + '" rx="4.6" ry="6.2"/></g>'
      + '<g fill="' + skinD + '" opacity=".6"><ellipse cx="' + (cx - rx + 0.5) + '" cy="' + (eyeY + 2) + '" rx="2" ry="3.4"/><ellipse cx="' + (cx + rx - 0.5) + '" cy="' + (eyeY + 2) + '" rx="2" ry="3.4"/></g>';
    const aid = S.aid ? '<path d="M' + (cx - rx - 2.4) + ' ' + (eyeY - 2) + ' q-3 4 .6 7.5" fill="none" stroke="#E9DFD0" stroke-width="2.6" stroke-linecap="round"/><path d="M' + (cx - rx - 2.4) + ' ' + (eyeY - 2) + ' q-3 4 .6 7.5" fill="none" stroke="#8C7F70" stroke-width=".7"/>' : '';
    const cap = wear === 'gown' ? '<path d="M38 31 L60 21 L82 31 L60 40Z" fill="#23303F"/><path d="M45 34 V41 Q60 47 75 41 V34 L60 40Z" fill="#1A242F"/><path d="M60 30 L80 33 V44" fill="none" stroke="#E7C24A" stroke-width="1.5"/>' : wear === 'bride' ? '<path d="M36 40 C40 20 80 20 84 40 L80 34 C72 25 48 25 40 34Z" fill="#fff" opacity=".85"/>' : '';
    const head = '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + k + 's)"/>';
    // A soft shadow the head casts on the neck, and a highlight on the forehead, give the clay look.
    const shade = '<ellipse cx="60" cy="' + (cy + ry - 3) + '" rx="' + (rx * 0.55) + '" ry="3" fill="' + darker(skin, 0.3) + '" opacity=".25"/>';
    const shine = '<ellipse cx="' + (cx - 7) + '" cy="' + (cy - ry * 0.55) + '" rx="7" ry="3.6" fill="#fff" opacity=".18" transform="rotate(-14 ' + (cx - 7) + ' ' + (cy - ry * 0.55) + ')"/>';

    const noEars = /^(long|bob|curly|short)$/.test(L.style);
    const headGroup = (noEars ? '' : ears) + head + shine + lines + cheeks + beard + stache + mouth + nose + eyes + brows + glasses + front + (noEars ? '' : aid) + cap;
    const tf = sc !== 1 || ty ? ' transform="translate(0 ' + ty + ') translate(60 52) scale(' + sc + ') translate(-60 -52)"' : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="' + size + '" height="' + size + '" role="img" aria-hidden="true" class="face">' + defs
      + '<g clip-path="url(#' + k + 'c)"><circle cx="60" cy="60" r="60" fill="url(#' + k + 'g)"/>'
      + '<g transform="translate(60 68) scale(1.17) translate(-60 -60)">'
      + '<g' + (kid ? ' transform="translate(0 ' + (ty * 0.6) + ')"' : '') + '>' + body + (wear && wear !== 'apron' && wear !== 'shop' && wear !== 'vest' ? '' : collar) + over + '</g>'
      + '<g' + tf + '>' + back + neck + shade + headGroup + '</g></g></g></svg>';
  };

  // ---------- what the day makes of a face (S11-C, R82 and D16) ----------
  // The few events a face shows, by person: [day, letter]: w a wedding, d a divorce, s the papers or a separation, m called
  // up or home from the service. Read once from the record and added to as days go by; never on the town.
  const EK = { wedding: 'w', divorce: 'd', separated: 's', enlisted: 'm', drafted: 'm', warhome: 'm' };
  let ixT = null, ixAt = -1, ix = {};
  const marks = (id) => {
    const T = ST.T; if (ixT !== T || T.eid < ixAt) { ixT = T; ixAt = -1; ix = {}; }
    if (T.eid !== ixAt) {
      const add = []; for (let i = T.E.length - 1; i >= 0 && T.E[i].i >= ixAt; i--) if (EK[T.E[i].k]) add.push(T.E[i]);
      for (let i = add.length - 1; i >= 0; i--) { const e = add[i], n = EK[e.k] === 'm' ? 1 : 2; for (let k = 0; k < n && k < e.w.length; k++) (ix[e.w[k]] = ix[e.w[k]] || []).push([e.d, EK[e.k]]); }
      ixAt = T.eid;
    }
    return ix[id] || null;
  };
  const YR = 365.25, own = (p, n, a, b) => hash(((p.id | 0) + salt * 100003 + (a || 0) * 7919 + (b || 0) * 104729) | 0, n);
  // The beard of a man's years: some keep one face for life; others grow one or shave it off every few years.
  const beardOf = (p, day) => { if (p.sex === 'f' || day - p.b < 20 * YR || own(p, 31) > 0.45) return 0; const n = Math.floor((day - p.b) / YR / (4 + own(p, 32) * 5)), r = own(p, 33, n); return r < 0.35 ? 1 : r < 0.7 ? 2 : 0; };
  const dyeOf = (p, day) => { const a = (day - p.b) / YR; if (a < 14 || a >= 18.5 || own(p, 34) > (p.sex === 'f' ? 0.3 : 0.16) || ST.year(day) < 1981) return 0; const n = Math.floor(a * 2); return own(p, 35, n) < 0.45 ? 1 + Math.floor(own(p, 36, n) * DYE.length) % DYE.length : 0; };
  // 1: cut the week the papers came (three in five of them). 2: growing out. 3: a crew cut.
  const cutOf = (p, day, M) => { if (!M) return 0; let c = 0; for (let i = 0; i < M.length; i++) { const d = M[i][0], k = M[i][1], n = day - d; if (n < 0 || n > 240) continue; if (k === 'm') c = n <= 60 ? 3 : 0; else if ((k === 's' || k === 'd') && own(p, 37, d) < 0.6) c = n <= 30 ? 1 : 2; } return c; };
  const had = (p, k, day) => { const a = p.hc; if (a) for (let i = 0; i < a.length; i++) if (a[i][0] === k && (a[i][1] || 0) <= day) return a[i][1] || 1; return 0; };
  // From S16-A (D3) by what they weigh: these days p.bd, and on any other day what somebody of their build and age weighed then
  // (ST.bodyAt, pure). Never for anybody under 18.
  const wideOf = (p, day, a) => {
    if (a < 18) return 0; const T = ST.T;
    if (T && T.seed != null && ST.bodyAt) { const b = p.bd, w = b && !p.d && day >= T.day - 60 ? b[1] : b && b.length > 4 && day >= b[4] - 60 && day < T.day ? b[5] : ST.bodyAt(T, p, day), v = w - ST.bodyMid(p); return v < -30 ? -1 : v < 38 ? 0 : v < 72 ? 1 : 2; }
    const r = own(p, 38), j = p.job && (p.job.since || 0) <= day ? p.job.role : '';
    const v = r + (a >= 45 ? 0.14 : a >= 32 ? 0.07 : 0) - (a >= 76 ? 0.2 : 0) + (/clerk|teller|manager|secretary|bartender|cook|baker|driver|chief/.test(j) ? 0.08 : /farmhand|loader|road crew|line worker|coach/.test(j) ? -0.07 : 0) - (p.ill && !p.ill.inj && day >= ST.T.day - 1 ? 0.3 : 0);
    return v < 0.16 ? -1 : v < 0.72 ? 0 : v < 0.93 ? 1 : 2;
  };
  const stateOf = (p, day, wear) => {
    const T = ST.T, a = (day - p.b) / YR, now = day >= T.day - 1, s = {}, M = marks(p.id);
    if (a < 5) return s;
    if (a >= 18) {
      // Married that day, by the weddings and divorces on record, else by the marriage they are in. A ring comes off a year after a death.
      let on = p.sp >= 0 && (p.ms || 0) <= day ? 1 : 0; if (M && !on) for (let i = 0; i < M.length; i++) if (M[i][0] <= day) { if (M[i][1] === 'w') on = 1; else if (M[i][1] === 'd') on = 0; }
      const w = p.wid != null && T.P[p.wid] ? T.P[p.wid] : null; if (w && w.d) { if (day < w.d + 365) { if ((p.ms || 0) <= day && (!M || !M.some((x) => x[1] === 'w' && x[0] > day))) on = 1; } else on = 0; }
      if (on) s.ring = 1;
      if (now && p.drink >= 2) s.red = 1;
      if (now ? p.grief > 60 : p.gl && p.gl.some((g) => g[1] > 60 && day >= g[2] && day < g[2] + 400)) s.tired = 1;
      if ((p.inj && p.inj.some((x) => x[3] === 3 && x[4] <= day)) || (had(p, 'knees', day) && a >= 58) || (had(p, 'arth', day) && a >= 74) || (p.ill && now && p.ill.k === 'a broken hip')) s.cane = 1;
      s.wide = wideOf(p, day, a);
    }
    if (had(p, 'ears', day)) s.aid = 1;
    { const c = had(p, 'arm', day); if ((c && day - c < 56) || (now && p.ill && p.ill.k === 'a broken wrist')) s.cast = 1; }
    const b = beardOf(p, day), dy = dyeOf(p, day), c = cutOf(p, day, M); if (b) s.beard = b; if (dy) s.dye = dy; if (c) s.cut = c;
    if (wear) { if (wear !== 'none') s.wear = wear; } else if (p.job && a >= 16 && (p.job.since || 0) <= day && !p.d && !p.aw && WEAR[p.job.role]) { s.wear = WEAR[p.job.role][1]; s.col = WEAR[p.job.role][0]; }
    return s;
  };
  const stateKey = (s) => { let k = ''; for (const n in s) if (s[n]) k += n + (n === 'col' ? s[n].slice(1) : s[n]); return k; };
  // What about them changed lately (D16): 'hair', 'crew', 'dye', 'beard' or 'shave' when the last 30 days changed it, else ''.
  const change = (p, day) => {
    if (!p || p.b == null || (day - p.b) / YR < 14) return ''; const M = marks(p.id), was = day - 30, c = cutOf(p, day, M), b0 = looks(plain(p, { day: was })), b1 = looks(plain(p, { day: day }));
    if (c === 1 && cutOf(p, was, M) !== 1) return 'hair'; if (c === 3 && cutOf(p, was, M) !== 3) return 'crew';
    const d = dyeOf(p, day); if (d && d !== dyeOf(p, was)) return 'dye';
    const f = (x) => (x.beard === 'full' ? 1 : 0); return f(b1) > f(b0) ? 'beard' : f(b0) > f(b1) ? 'shave' : '';
  };
  // A sim person ({id, sex, b, d}) or a plain {id, sex, age}. Age is in whole years, so a face changes on birthdays, and when
  // the day changes something about it (the state s; k is its short name, for the memo and the drawing's ids).
  const plain = (p, opts) => {
    if (!p) return { id: 0, sex: 'm', age: 30 };
    if (p.b != null && ST.age && ST.T) {
      let day = opts && opts.day != null ? opts.day : ST.T.day; if (p.d && p.d < day) day = p.d;
      const s = stateOf(p, day, opts && opts.wear); return { id: p.id, sex: p.sex, age: Math.max(0, Math.floor((day - p.b) / YR)), s: s, k: stateKey(s) };
    }
    const w = opts && opts.wear; return { id: p.id, sex: p.sex, age: p.age == null ? 30 : Math.max(0, Math.floor(p.age)), s: w ? { wear: w } : null, k: w || '' };
  };
  // Drawn faces are kept until the town changes. The key holds everything the drawing depends on.
  let memo = {}, memoN = 0;
  const svg = (p, size, opts) => {
    const q = plain(p, opts), key = q.id + ':' + q.sex + ':' + q.age + ':' + (size || 64) + ':' + (opts && opts.bg || '') + ':' + (q.k || '');
    let h = memo[key]; if (h) return h;
    if (memoN > 4000) { memo = {}; memoN = 0; }
    h = memo[key] = draw(q, size, opts); memoN++;
    return h;
  };
  // ---------- animals (S13-A, D43) ----------
  // A drawn face for a dog, a cat or a horse: the breed's shape (D.BREEDS), its coat, gray around the muzzle as it ages.
  // Hash only. Never memoed with people: its own key ('a' and its number).
  const COATC = { yellow: '#D9B06A', black: '#3A3634', chocolate: '#6B4630', tan: '#C08E58', brown: '#80552F', red: '#A4552C', gold: '#D59A48', white: '#EFE9DE', gray: '#8D9296', 'blue gray': '#75838F', brindle: '#7C5F42', apricot: '#DDA777', orange: '#D98A3C', cream: '#E9DCC3', buckskin: '#CFA766' };
  const EARS = {
    flop: (c, d) => '<path d="M34 42 C20 40 16 60 24 74 C32 76 38 62 41 48Z" fill="' + d + '"/><path d="M86 42 C100 40 104 60 96 74 C88 76 82 62 79 48Z" fill="' + d + '"/>',
    long: (c, d) => '<path d="M34 40 C18 42 14 72 22 92 C33 95 38 68 41 48Z" fill="' + d + '"/><path d="M86 40 C102 42 106 72 98 92 C87 95 82 68 79 48Z" fill="' + d + '"/>',
    prick: (c, d) => '<path d="M34 50 L30 14 L54 34Z" fill="' + d + '"/><path d="M86 50 L90 14 L66 34Z" fill="' + d + '"/><path d="M37 42 L35 23 L48 34Z" fill="#E3A79A" opacity=".7"/><path d="M83 42 L85 23 L72 34Z" fill="#E3A79A" opacity=".7"/>',
    curl: (c, d) => '<g fill="' + d + '"><circle cx="27" cy="52" r="11"/><circle cx="25" cy="68" r="11"/><circle cx="93" cy="52" r="11"/><circle cx="95" cy="68" r="11"/></g><g fill="' + c + '"><circle cx="48" cy="30" r="11"/><circle cx="60" cy="25" r="12"/><circle cx="72" cy="30" r="11"/></g>'
  };
  const animalDraw = (a, size) => {
    const T = ST.T, B = ST.D.BREEDS[a.br], shape = B[8], coat = ST.coatOf(a), w = coat.split(' and '), c1 = COATC[coat] || COATC[w[0]] || '#8D7355', c2 = w[1] ? COATC[w[1]] : null, dk = darker(c1, 0.22), r = (n) => ST.hashK(T.seed, a.uid, 'face', n);
    const g = a.bd ? a.bd[1] : 0, old = a.fx && a.fx.fl, young = (a.d || T.day) - a.b < 300, k = 'an' + a.i + 's' + size, muz = g > 12 ? mix(c2 || c1, '#D8D6D0', Math.min(0.85, g / 90)) : c2 || lighter(c1, 0.16), ec = a.k === 'cat' ? ['#8FBF5A', '#D9A93C', '#6FA8C9'][Math.floor(r(1) * 3)] : '#33241A', by = young ? 3 : 0;
    const bg = ['#2B4A3E', '#33506A', '#54406A', '#5B4A34', '#3E5A3A'][Math.floor(r(2) * 5)], lid = old ? '<path d="M39 53 h13 M68 53 h13" stroke="' + dk + '" stroke-width="3" stroke-linecap="round"/>' : '';
    let s = '';
    if (a.k === 'horse') {
      s = '<path d="M44 26 L40 6 L54 20Z M76 26 L80 6 L66 20Z" fill="' + dk + '"/><path d="M40 28 C40 14 80 14 80 28 L75 84 C74 104 46 104 45 84Z" fill="' + c1 + '"/><path d="M46 82 C46 104 74 104 74 82 C70 74 50 74 46 82Z" fill="' + (g > 12 ? muz : darker(c1, 0.35)) + '"/>' + (r(3) < 0.55 || c2 ? '<path d="M57 26 L63 26 L64 70 L56 70Z" fill="#EFE9DE" opacity=".9"/>' : '')
        + '<path d="M50 12 C56 22 64 22 70 12 C68 30 62 36 60 40 C57 34 52 28 50 12Z" fill="' + darker(c1, 0.5) + '"/><circle cx="46.5" cy="48" r="4.2" fill="#241813"/><circle cx="73.5" cy="48" r="4.2" fill="#241813"/><circle cx="45.4" cy="46.6" r="1.2" fill="#fff"/><circle cx="72.4" cy="46.6" r="1.2" fill="#fff"/><ellipse cx="53" cy="91" rx="2.4" ry="3.2" fill="#1d1412"/><ellipse cx="67" cy="91" rx="2.4" ry="3.2" fill="#1d1412"/>';
    } else if (a.k === 'cat') {
      const pt = shape === 'point', face0 = pt ? COATC.cream : c1, ear = pt ? '#5A4334' : dk;
      s = (shape === 'fluff' ? '<path d="M22 66 L14 84 L28 82 L30 96 L42 90 L60 104 L78 90 L90 96 L92 82 L106 84 L98 66Z" fill="' + lighter(c1, 0.1) + '"/>' : '') + '<path d="M30 52 L28 18 L54 34Z" fill="' + ear + '"/><path d="M90 52 L92 18 L66 34Z" fill="' + ear + '"/><path d="M34 42 L33 27 L46 35Z M86 42 L87 27 L74 35Z" fill="#E3A79A" opacity=".75"/><ellipse cx="60" cy="63" rx="34" ry="' + (30 + by) + '" fill="' + face0 + '"/>'
        + (shape === 'tabby' ? '<g stroke="' + darker(c1, 0.35) + '" stroke-width="3.4" stroke-linecap="round" fill="none"><path d="M52 37 L54 47 M60 35 V47 M68 37 L66 47"/><path d="M28 60 h9 M29 68 h8 M92 60 h-9 M91 68 h-8"/></g>' : shape === 'calico' ? '<path d="M60 33 C80 32 94 46 93 62 C82 62 70 54 60 44Z" fill="#3A3634"/><path d="M27 60 C28 44 40 34 54 33 C52 46 42 58 27 60Z" fill="#D98A3C"/>' : c2 ? '<path d="M60 40 C66 52 84 66 82 80 C74 92 46 92 38 80 C36 66 54 52 60 40Z" fill="' + c2 + '"/>' : '')
        + (pt ? '<ellipse cx="60" cy="72" rx="17" ry="14" fill="#5A4334" opacity=".85"/>' : '<ellipse cx="60" cy="77" rx="13" ry="9" fill="' + (shape === 'calico' ? '#EFE9DE' : muz) + '"/>')
        + '<ellipse cx="46" cy="59" rx="6.4" ry="6.8" fill="' + (pt ? '#6FA8C9' : ec) + '"/><ellipse cx="74" cy="59" rx="6.4" ry="6.8" fill="' + (pt ? '#6FA8C9' : ec) + '"/><ellipse cx="46" cy="59" rx="2" ry="5.6" fill="#17120f"/><ellipse cx="74" cy="59" rx="2" ry="5.6" fill="#17120f"/><circle cx="44.4" cy="56.6" r="1.3" fill="#fff"/><circle cx="72.4" cy="56.6" r="1.3" fill="#fff"/><path d="M56.5 71 h7 l-3.5 4Z" fill="#C9786C"/><path d="M60 75 q-4 6 -9 3 M60 75 q4 6 9 3" fill="none" stroke="#3b2a24" stroke-width="1.6" stroke-linecap="round"/>'
        + '<g stroke="#F2EEE6" stroke-width="1" opacity=".7"><path d="M42 75 L22 71 M42 78 L23 81 M78 75 L98 71 M78 78 L97 81"/></g>';
    } else {
      const ears = EARS[shape] || EARS.flop, patch = c2 && r(4) < 0.75;
      s = (shape === 'prick' ? ears(c1, c2 ? c1 : dk) : '') + '<ellipse cx="60" cy="59" rx="' + (30 + by) + '" ry="33" fill="' + c1 + '"/>' + (c2 ? '<path d="M56 28 C58 42 54 52 48 64 C44 82 76 82 72 64 C66 52 62 42 64 28Z" fill="' + c2 + '"/>' : '') + (patch ? '<ellipse cx="' + (r(5) < 0.5 ? 46 : 74) + '" cy="53" rx="10" ry="11" fill="' + dk + '"/>' : '')
        + (shape !== 'prick' ? ears(c1, c2 ? darker(c1, 0.1) : dk) : '') + '<ellipse cx="60" cy="77" rx="17" ry="' + (shape === 'curl' ? 12 : 14) + '" fill="' + muz + '"/>' + (g > 45 ? '<path d="M39 46 q7 -5 13 0 M68 46 q7 -5 13 0" stroke="#D8D6D0" stroke-width="3" fill="none" stroke-linecap="round"/>' : '')
        + '<circle cx="46" cy="55" r="5" fill="' + ec + '"/><circle cx="74" cy="55" r="5" fill="' + ec + '"/><circle cx="44.4" cy="53.2" r="1.6" fill="#fff"/><circle cx="72.4" cy="53.2" r="1.6" fill="#fff"/><path d="M53 68 C53 64 67 64 67 68 C67 73 62 75 60 75 C58 75 53 73 53 68Z" fill="#221a18"/><path d="M60 75 V80 M60 80 q-6 6 -12 1 M60 80 q6 6 12 1" fill="none" stroke="#2b1f1a" stroke-width="2" stroke-linecap="round"/>' + (!old && r(6) < 0.45 ? '<path d="M55.5 84 q4.5 2 9 0 v5 q0 5 -4.5 5 t-4.5 -5Z" fill="#D9776E"/>' : '');
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="' + size + '" height="' + size + '" role="img" aria-hidden="true" class="face"><defs><clipPath id="' + k + 'c"><circle cx="60" cy="60" r="60"/></clipPath></defs><g clip-path="url(#' + k + 'c)"><circle cx="60" cy="60" r="60" fill="' + bg + '"/><ellipse cx="60" cy="122" rx="38" ry="30" fill="' + darker(c1, 0.12) + '"/>' + s + lid + '</g></svg>';
  };
  const animal = (a, size) => animalDraw(a, size || 44);
  const seed = (s) => { const n = ST.hash ? Math.floor(ST.hash(s | 0, 1) * 1e9) % 9973 : 0; if (n !== salt) { salt = n; memo = {}; memoN = 0; } return salt; };
  const Faces = { svg: svg, animal: animal, looks: (p, opts) => looks(plain(p, opts)), change: change, hash: hash, seed: seed, salt: () => salt };
  ST.Faces = Faces; g.Faces = Faces;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
