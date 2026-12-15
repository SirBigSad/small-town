// Small Town faces: a friendly clay-style portrait for any person, drawn as an inline SVG string (ST.Faces, also window.Faces).
// Everything is chosen from the person's id and the town's salt with a small hash, so the same person always has the same face
// in one town. Display only: no dice, no clock. Works in the browser and in node.
// Use: ST.Faces.svg(person, size, { bg }) with a sim person or { id, sex: 'm' | 'f', age }.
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

  // Children take their colouring from a family-like spread, adults from the town's.
  const looks = (p) => {
    const id = ((p.id | 0) + salt * 100003) | 0, age = p.age == null ? 30 : p.age, sex = p.sex === 'f' ? 'f' : 'm';
    const skin = weighted(SKIN, SKIN_W, hash(id, 1));
    let hair = weighted(HAIR, HAIR_W, hash(id, 2));
    // Darker skin, darker hair, mostly.
    if (SKIN.indexOf(skin) >= 4 && hash(id, 3) < 0.85) hair = choose(HAIR.slice(0, 2), hash(id, 4));
    // Grey comes in from the fifties.
    const grey = age >= 72 ? 1 : age >= 50 ? Math.min(1, (age - 50) / 22 + (hash(id, 5) - 0.5) * 0.5) : 0;
    const hairC = grey <= 0 ? hair : grey >= 0.85 ? mix('#D9D6D0', '#F3F1EC', hash(id, 6)) : mix(hair, '#CFCBC4', Math.max(0.15, grey));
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
    const beard = adultM && hash(id, 8) < (age >= 35 ? 0.32 : 0.2) ? (hash(id, 9) < 0.55 ? 'full' : 'stubble') : '';
    const stache = adultM && !beard && hash(id, 10) < (age >= 50 ? 0.28 : 0.12);
    const glasses = age >= 9 && hash(id, 11) < (age >= 65 ? 0.45 : age >= 40 ? 0.3 : 0.12) ? (hash(id, 12) < 0.6 ? 'round' : 'square') : '';
    const shirt = choose(SHIRT, hash(id, 13)), bg = choose(BG, hash(id, 14));
    const smile = choose(['soft', 'soft', 'open', 'grin'], hash(id, 15));
    return { id, age, sex, skin, hair: hairC, grey, stage, style, beard, stache, glasses, shirt, bg, smile, collar: hash(id, 16) };
  };

  // opts (optional): { bg: '#rrggbb' } paints the round backdrop in that colour instead of the face's own pastel.
  // Element ids are fixed for a face (town, person, age, size, backdrop), so the same face gives the same HTML on every
  // draw and the calm redraw leaves it alone. Two copies of one face on a page share identical defs, which is harmless.
  const draw = (p, size, opts) => {
    size = size || 64;
    const L = looks(p), bgKey = (opts && opts.bg ? String(opts.bg).replace(/[^0-9a-z]/gi, '') : ''), k = 'fc' + salt + '_' + (p.id | 0) + '_' + L.age + '_' + size + '_' + bgKey, BGC = (opts && opts.bg) || L.bg;
    const skin = L.skin, skinD = darker(skin, 0.16), skinL = lighter(skin, 0.28), line = darker(skin, 0.42);
    const hairL = lighter(L.hair, 0.22), hairD = darker(L.hair, 0.2);
    const small = L.stage === 'baby' || L.stage === 'tot', kid = small || L.stage === 'kid';
    // Children have rounder heads, set a little lower, with bigger eyes and smaller bodies.
    const sc = L.stage === 'baby' ? 0.9 : L.stage === 'tot' ? 0.92 : L.stage === 'kid' ? 0.95 : 1;
    const ty = L.stage === 'baby' ? 10 : L.stage === 'tot' ? 8 : L.stage === 'kid' ? 5 : L.stage === 'teen' ? 2 : 0;
    const rx = kid ? 24.5 : L.sex === 'f' ? 22.5 : 23.5, ry = kid ? 24 : 26.5;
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
    const cheeks = '<g fill="#F08C8C" opacity="' + (kid ? 0.42 : 0.26) + '"><ellipse cx="' + (cx - 14.5) + '" cy="' + (eyeY + 9.5) + '" rx="5" ry="3.2"/><ellipse cx="' + (cx + 14.5) + '" cy="' + (eyeY + 9.5) + '" rx="5" ry="3.2"/></g>';
    let lines = '';
    if (L.age >= 56) lines += '<path d="M' + (cx - 16.5) + ' ' + (eyeY - 1) + ' l-2.6 -1.2 M' + (cx - 16.5) + ' ' + (eyeY + 1.5) + ' l-2.6 1 M' + (cx + 16.5) + ' ' + (eyeY - 1) + ' l2.6 -1.2 M' + (cx + 16.5) + ' ' + (eyeY + 1.5) + ' l2.6 1" stroke="' + line + '" stroke-width=".9" stroke-linecap="round" opacity=".25"/>';
    if (L.age >= 64) lines += '<path d="M51 ' + (my - 4) + ' q-2 3 -0.5 6 M69 ' + (my - 4) + ' q2 3 0.5 6" fill="none" stroke="' + line + '" stroke-width="1.1" stroke-linecap="round" opacity=".3"/>';
    if (L.age >= 72 && (L.style === 'bald' || L.style === 'buzz')) lines += '<path d="M51 37 q9 -2.5 18 0" fill="none" stroke="' + line + '" stroke-width="1" stroke-linecap="round" opacity=".28"/>';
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
    const sw = kid ? 0.78 : L.sex === 'f' ? 0.92 : 1;
    const bx = (x) => (60 + (x - 60) * sw).toFixed(1);
    const body = '<path d="M' + bx(16) + ' 124 C' + bx(18) + ' 100 ' + bx(34) + ' 88 60 88 C' + bx(86) + ' 88 ' + bx(102) + ' 100 ' + bx(104) + ' 124Z" fill="url(#' + k + 'b)"/>';
    const collar = L.stage === 'adult' || L.stage === 'old'
      ? (L.collar < 0.45 ? '<path d="M50 88 L60 100 L70 88 L66 86 L60 93 L54 86Z" fill="' + lighter(L.shirt, 0.55) + '"/>' : L.collar < 0.7 ? '<path d="M51 88 Q60 97 69 88" fill="' + skinD + '"/>' : '')
      : '<path d="M52 88 Q60 95 68 88" fill="' + skinD + '"/>';
    const neck = '<path d="M52 72 L52 89 Q60 94 68 89 L68 72Z" fill="' + skinD + '"/>';
    const ears = '<g fill="' + skin + '"><ellipse cx="' + (cx - rx + 0.5) + '" cy="' + (eyeY + 2) + '" rx="4.6" ry="6.2"/><ellipse cx="' + (cx + rx - 0.5) + '" cy="' + (eyeY + 2) + '" rx="4.6" ry="6.2"/></g>'
      + '<g fill="' + skinD + '" opacity=".6"><ellipse cx="' + (cx - rx + 0.5) + '" cy="' + (eyeY + 2) + '" rx="2" ry="3.4"/><ellipse cx="' + (cx + rx - 0.5) + '" cy="' + (eyeY + 2) + '" rx="2" ry="3.4"/></g>';
    const head = '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + k + 's)"/>';
    // A soft shadow the head casts on the neck, and a highlight on the forehead, give the clay look.
    const shade = '<ellipse cx="60" cy="' + (cy + ry - 3) + '" rx="' + (rx * 0.55) + '" ry="3" fill="' + darker(skin, 0.3) + '" opacity=".25"/>';
    const shine = '<ellipse cx="' + (cx - 7) + '" cy="' + (cy - ry * 0.55) + '" rx="7" ry="3.6" fill="#fff" opacity=".18" transform="rotate(-14 ' + (cx - 7) + ' ' + (cy - ry * 0.55) + ')"/>';

    const noEars = /^(long|bob|curly|short)$/.test(L.style);
    const headGroup = (noEars ? '' : ears) + head + shine + lines + cheeks + beard + stache + mouth + nose + eyes + brows + glasses + front;
    const tf = sc !== 1 || ty ? ' transform="translate(0 ' + ty + ') translate(60 52) scale(' + sc + ') translate(-60 -52)"' : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="' + size + '" height="' + size + '" role="img" aria-hidden="true" class="face">' + defs
      + '<g clip-path="url(#' + k + 'c)"><circle cx="60" cy="60" r="60" fill="url(#' + k + 'g)"/>'
      + '<g transform="translate(60 68) scale(1.17) translate(-60 -60)">'
      + '<g' + (kid ? ' transform="translate(0 ' + (ty * 0.6) + ')"' : '') + '>' + body + collar + '</g>'
      + '<g' + tf + '>' + back + neck + shade + headGroup + '</g></g></g></svg>';
  };

  // A sim person ({id, sex, b, d}) or a plain {id, sex, age}. Age is in whole years, so a face changes on birthdays.
  const plain = (p) => {
    if (!p) return { id: 0, sex: 'm', age: 30 };
    if (p.b != null && ST.age && ST.T) return { id: p.id, sex: p.sex, age: Math.max(0, ST.age(p, ST.T.day)) };
    return { id: p.id, sex: p.sex, age: p.age == null ? 30 : Math.max(0, Math.floor(p.age)) };
  };
  // Drawn faces are kept until the town changes. The key holds everything the drawing depends on.
  let memo = {}, memoN = 0;
  const svg = (p, size, opts) => {
    const q = plain(p), key = q.id + ':' + q.sex + ':' + q.age + ':' + (size || 64) + ':' + (opts && opts.bg || '');
    let h = memo[key]; if (h) return h;
    if (memoN > 4000) { memo = {}; memoN = 0; }
    h = memo[key] = draw(q, size, opts); memoN++;
    return h;
  };
  const seed = (s) => { const n = ST.hash ? Math.floor(ST.hash(s | 0, 1) * 1e9) % 9973 : 0; if (n !== salt) { salt = n; memo = {}; memoN = 0; } return salt; };
  const Faces = { svg: svg, looks: (p) => looks(plain(p)), hash: hash, seed: seed, salt: () => salt };
  ST.Faces = Faces; g.Faces = Faces;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
