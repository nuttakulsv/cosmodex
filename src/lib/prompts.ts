// Image prompts and short descriptions from catalog values.
// A prompt describes an artist's impression. Its facts list what was measured.
import dictionary from '../data/fields.json' with { type: 'json' };
import { byId, children } from './catalog.ts';
import type { Body } from './types.ts';

const headers = dictionary.headers as Record<string, string[]>;
export type Cells = Record<string, (string | null)[]>;
export type Prompt = { prompt: string; facts: string[]; basis: string };
// The closing sentence sets the look of the image. Every prompt is built with the photo style.
export const promptStyles = {
  photo: 'Photorealistic space art, scientifically plausible, natural colours, high detail.',
  painting: 'Traditional space painting in gouache and oil, rich colour, soft glow, visible brushwork, scientifically plausible.',
  textbook: 'Clean educational illustration for a school science book, flat colours, crisp outlines, plain dark background, scientifically plausible.',
  sketch: 'Graphite and ink sketch on cream paper, as in an astronomer’s observing notebook, fine hatching, no colour.',
  pixel: 'Pixel art with a limited 32-colour palette, crisp square pixels, retro game style, dark starry background.',
} as const;
export type PromptStyle = keyof typeof promptStyles;
const plain = ' No text, labels, logos or watermark.';
const style = promptStyles.photo + plain;
export function withStyle<T extends Prompt>(p: T, name: PromptStyle): T & { style: PromptStyle } {
  return { ...p, prompt: p.prompt.slice(0, p.prompt.length - style.length) + promptStyles[name] + plain, style: name };
}
// Readable numbers: grouped thousands, exponents for very large or small values.
function round(x: number, n = 3) {
  const y = Number(x.toPrecision(n)),
    a = Math.abs(y);
  if (a >= 1e9 || (a > 0 && a < 1e-3)) return y.toExponential().replace(/e\+?(-?)(\d+)$/, '×10^$1$2');
  return a >= 1e4 ? y.toLocaleString('en-US', { maximumFractionDigits: 0 }) : String(y);
}
const constellations: Record<string, string> = {
  And: 'Andromeda', Ant: 'Antlia', Aps: 'Apus', Aql: 'Aquila', Aqr: 'Aquarius', Ara: 'Ara', Ari: 'Aries', Aur: 'Auriga',
  Boo: 'Bootes', CMa: 'Canis Major', CMi: 'Canis Minor', CVn: 'Canes Venatici', Cae: 'Caelum', Cam: 'Camelopardalis',
  Cap: 'Capricornus', Car: 'Carina', Cas: 'Cassiopeia', Cen: 'Centaurus', Cep: 'Cepheus', Cet: 'Cetus',
  Cha: 'Chamaeleon', Cir: 'Circinus', Cnc: 'Cancer', Col: 'Columba', Com: 'Coma Berenices', CrA: 'Corona Australis',
  CrB: 'Corona Borealis', Crt: 'Crater', Cru: 'Crux', Crv: 'Corvus', Cyg: 'Cygnus', Del: 'Delphinus', Dor: 'Dorado',
  Dra: 'Draco', Equ: 'Equuleus', Eri: 'Eridanus', For: 'Fornax', Gem: 'Gemini', Gru: 'Grus', Her: 'Hercules',
  Hor: 'Horologium', Hya: 'Hydra', Hyi: 'Hydrus', Ind: 'Indus', LMi: 'Leo Minor', Lac: 'Lacerta', Leo: 'Leo',
  Lep: 'Lepus', Lib: 'Libra', Lup: 'Lupus', Lyn: 'Lynx', Lyr: 'Lyra', Men: 'Mensa', Mic: 'Microscopium',
  Mon: 'Monoceros', Mus: 'Musca', Nor: 'Norma', Oct: 'Octans', Oph: 'Ophiuchus', Ori: 'Orion', Pav: 'Pavo',
  Peg: 'Pegasus', Per: 'Perseus', Phe: 'Phoenix', Pic: 'Pictor', PsA: 'Piscis Austrinus', Psc: 'Pisces',
  Pup: 'Puppis', Pyx: 'Pyxis', Ret: 'Reticulum', Scl: 'Sculptor', Sco: 'Scorpius', Sct: 'Scutum', Ser: 'Serpens',
  Se1: 'Serpens', Se2: 'Serpens', Sex: 'Sextans', Sge: 'Sagitta', Sgr: 'Sagittarius', Tau: 'Taurus',
  Tel: 'Telescopium', TrA: 'Triangulum Australe', Tri: 'Triangulum', Tuc: 'Tucana', UMa: 'Ursa Major',
  UMi: 'Ursa Minor', Vel: 'Vela', Vir: 'Virgo', Vol: 'Volans', Vul: 'Vulpecula',
};
const article = (s: string) => (/^[aeiou]/i.test(s) && !/^(one|uni|eu)/i.test(s) ? 'an ' : 'a ') + s;
const EARTH_KM = 6371.0084,
  SUN_KM = 695700;

// Appearance from spacecraft and telescope images.
const seen: Record<string, string> = {
  sun: 'a white-yellow star with a granulated surface, dark sunspots, bright faculae and magenta prominences arching from the limb',
  mercury: 'a small grey airless world covered in craters, bright ray systems and long cliff-like scarps under a black sky',
  venus: 'a planet wrapped in a smooth pale yellow-white cloud deck of sulfuric acid, hiding a hot volcanic surface',
  earth: 'a blue ocean planet with swirling white clouds, green and brown continents, polar ice and a thin blue atmospheric limb',
  moon: 'a grey cratered world with dark basaltic maria, bright highlands and rayed craters, airless under a black sky',
  mars: 'a rust-red desert planet with dark volcanic plains, the canyon Valles Marineris, the giant volcano Olympus Mons, white polar ice caps and a thin pinkish sky',
  phobos: 'a small dark potato-shaped moon scored by long grooves and the large crater Stickney',
  deimos: 'a small dark irregular moon with a smooth dust-covered surface',
  jupiter: 'a gas giant banded in cream, tan, orange and brown cloud belts, with the Great Red Spot and white storm ovals',
  io: 'a volcanic moon mottled yellow, orange, red and white by sulfur, with active plumes and dark lava flows',
  europa: 'an icy moon with a bright white and beige surface criss-crossed by long reddish-brown cracks and ridges',
  ganymede: 'a large icy moon with dark ancient cratered regions and lighter grooved terrain',
  callisto: 'a dark, heavily cratered icy moon dotted with bright craters and the giant ringed basin Valhalla',
  saturn: 'a pale golden gas giant with soft cloud bands, a hexagonal north polar jet stream and broad bright rings of ice',
  mimas: 'a small icy moon dominated by the huge crater Herschel',
  enceladus: 'a brilliant white icy moon with long fractures near its south pole venting plumes of water ice',
  tethys: 'a bright icy moon with the large crater Odysseus and the long canyon Ithaca Chasma',
  dione: 'an icy moon with cratered plains and bright wispy ice cliffs',
  rhea: 'a bright, heavily cratered icy moon',
  titan: 'a moon hidden by a thick orange haze, with methane lakes, dunes and icy highlands beneath',
  hyperion: 'a sponge-like irregular moon full of deep dark-floored craters',
  iapetus: 'a two-toned moon, one hemisphere coal-dark and the other bright white, with a high equatorial ridge',
  uranus: 'a pale cyan ice giant with an almost featureless methane-tinted atmosphere and thin dark rings, tilted on its side',
  miranda: 'a small icy moon with a patchwork of grooved terrain and enormous cliffs',
  ariel: 'a bright icy moon cut by long fault valleys',
  umbriel: 'a dark icy moon with a bright ring on the floor of one crater',
  titania: 'a large grey icy moon with canyons and craters',
  oberon: 'a dark, cratered icy moon',
  neptune: 'a deep blue ice giant with bright white methane clouds and dark storm spots',
  triton: 'a pinkish icy moon with wrinkled terrain, a bright polar cap and dark streaks from nitrogen geysers',
  pluto: 'a dwarf planet with a bright heart-shaped plain of nitrogen ice, reddish-brown terrain, water-ice mountains and a thin blue haze',
  charon: 'a grey icy moon with a dark reddish north polar cap and long canyons',
  ceres: 'a dark grey dwarf planet with cratered terrain and bright salt deposits in the crater Occator',
};
function starLook(type = '', temp?: number) {
  const m = /^(sd|d|g|c)?\s*([OBAFGKMLTYWCSNPD])/.exec(type);
  const letter = m?.[2];
  const colour = letter
    ? ({
        O: 'blue',
        B: 'blue-white',
        A: 'white',
        F: 'yellow-white',
        G: 'yellow',
        K: 'orange',
        M: 'red-orange',
        L: 'dim deep-red',
        T: 'dim magenta',
        Y: 'very dim dark',
        W: 'blue-white',
        C: 'deep red',
        S: 'red',
        N: 'deep red',
        D: 'brilliant white',
        P: 'blue-white',
      } as Record<string, string>)[letter]
    : temp
      ? temp > 30000
        ? 'blue'
        : temp > 10000
          ? 'blue-white'
          : temp > 7500
            ? 'white'
            : temp > 6000
              ? 'yellow-white'
              : temp > 5200
                ? 'yellow'
                : temp > 3700
                  ? 'orange'
                  : 'red-orange'
      : 'yellow-white';
  // The luminosity class follows the subclass, as in K0III, M2Iab or F5IV-V.
  const lum = /(?:^|[\d.\s:/-])(Ia0|Ia\+?|Iab|Ib|III|II|IV|VI|V|I)(?![IVab])/.exec(type)?.[1];
  const cls = /^(Ia0|Ia\+?|Iab|Ib|I)$/.test(lum ?? '') || m?.[1] === 'c'
    ? 'supergiant'
    : lum === 'III' || m?.[1] === 'g'
      ? 'giant'
      : lum === 'II'
        ? 'bright giant'
        : lum === 'IV'
          ? 'subgiant'
          : letter === 'D'
            ? 'white dwarf'
            : 'LTY'.includes(letter ?? '-')
              ? 'brown dwarf'
              : letter === 'W'
                ? 'Wolf-Rayet star'
                : 'main-sequence star';
  const surface = ({
    supergiant: 'an enormous, swollen star with a mottled surface of giant convection cells and an extended glowing envelope',
    giant: 'a swollen giant star with a mottled surface of large convection cells',
    'bright giant': 'a large luminous star with a mottled surface',
    subgiant: 'a star slightly swollen as it ages, with a granulated surface',
    'white dwarf': 'a tiny, dense stellar remnant glowing intensely against black space',
    'brown dwarf': 'a dim failed star with banded cloud layers glowing faintly in infrared',
    'Wolf-Rayet star': 'a hot massive star shedding powerful winds into a surrounding nebula',
    'main-sequence star': 'a star with a granulated surface, spots and flares at the limb',
  } as Record<string, string>)[cls];
  return { colour, cls, surface };
}
function planetLook(radius?: number, massKg?: number, temp?: number) {
  const r = radius && radius / EARTH_KM,
    m = massKg && massKg / 5.97217e24;
  const kind = r
    ? r < 0.8
      ? 'small rocky planet'
      : r < 1.25
        ? 'Earth-sized rocky planet'
        : r < 1.7
          ? 'rocky super-Earth'
          : r < 3.9
            ? 'sub-Neptune with a deep hydrogen-rich atmosphere'
            : r < 8
              ? 'Neptune-like ice giant'
              : 'gas giant'
    : m
      ? m < 2
        ? 'rocky planet'
        : m < 10
          ? 'super-Earth or sub-Neptune'
          : m < 50
            ? 'Neptune-like giant'
            : 'gas giant'
      : 'planet';
  const giant = /giant|Neptune/.test(kind);
  let surface;
  if (!temp) surface = giant ? 'with banded clouds' : 'with an uncertain surface';
  else if (temp > 2000) surface = giant ? 'with a glowing incandescent dayside and an inflated, partly evaporating atmosphere' : 'with a dayside of molten lava glowing orange-red';
  else if (temp > 1000) surface = giant ? 'with a dark dayside, glowing hot spots and thick hazes' : 'with a scorched surface of lava plains under a thin vapour atmosphere';
  else if (temp > 400) surface = giant ? 'with hazy, muted cloud bands' : 'with a hot, barren desert surface';
  else if (temp >= 180) surface = giant ? 'with water and ammonia cloud bands' : 'with temperatures where liquid water could exist, shown with oceans, clouds and rocky continents as one possibility';
  else surface = giant ? 'with pale banded clouds of ammonia and methane' : 'with an icy frozen surface';
  return { kind, surface };
}
const ly = (d: number) => (d >= 1e9 ? round(d / 1e9) + ' billion' : d >= 1e6 ? round(d / 1e6) + ' million' : round(d));
function result(subject: string, look: string, scene: string, facts: string[], basis: string): Prompt {
  return {
    prompt: (subject + ', ' + look + '. ' + scene + ' ' + style).replace(/\s+/g, ' ').trim(),
    facts,
    basis,
  };
}

// Catalog bodies from the bundled tree.
export function bodyPrompt(b: Body) {
  const parent = b.parent ? byId.get(b.parent) : undefined;
  const facts: string[] = [];
  const distance = b.distance?.[0];
  if (b.radius) facts.push('Diameter about ' + round(2 * b.radius[0]) + ' km (' + round(b.radius[0] / EARTH_KM) + ' × Earth).');
  if (b.mass && b.kind !== 'star') facts.push('Mass about ' + round(b.mass[0] / 5.97217e24) + ' × Earth.');
  if (b.temp) facts.push((b.tempKind === 'equilibrium' ? 'Equilibrium temperature' : 'Temperature') + ' about ' + round(b.temp[0]) + ' K.');
  if (b.year && b.kind !== 'star') facts.push('Orbital period ' + round(b.year[0]) + ' days.');
  if (distance && b.kind !== 'galaxy' && b.parent !== 'sun' && b.kind !== 'moon') facts.push('About ' + ly(distance) + ' light-years from Earth.');
  if (seen[b.id]) {
    const scene =
      b.kind === 'moon'
        ? 'Seen from orbit, with ' + parent!.name + ' in the background.'
        : b.id === 'sun'
          ? 'Close-up view from space.'
          : 'Seen from space, lit by the Sun.';
    return result(b.name, seen[b.id], scene, facts, 'Appearance based on spacecraft and telescope images.');
  }
  if (b.kind === 'galaxy') {
    const g: Partial<NonNullable<Body['galaxy']>> = b.galaxy ?? {};
    const t = b.type;
    const look = /spiral/.test(t)
      ? (/barred/.test(t) ? 'a barred spiral galaxy with a central bar of old yellow stars, ' : 'a spiral galaxy with ') +
        'blue star-forming arms dotted with pink nebulae, dark dust lanes and a warm golden core'
      : /elliptical/.test(t)
        ? 'a smooth, featureless oval glow of old yellow-red stars fading softly at the edges'
        : /lenticular/.test(t)
          ? 'a disk galaxy with a bright bulge and no spiral arms'
          : /spheroidal/.test(t)
            ? 'a faint, diffuse swarm of old stars, barely denser than the stars in front of it'
            : /irregular/.test(t)
              ? 'an irregular cloud of stars with bright knots of blue star formation and pink nebulae'
              : 'a galaxy of billions of stars';
    if (g.diameter) facts.push('Diameter about ' + round(g.diameter[0]) + ' light-years.');
    if (distance && b.id !== 'milky-way') facts.push('About ' + ly(distance) + ' light-years from Earth.');
    if (g.morphology) facts.push('Morphology ' + g.morphology + '.');
    const scene = b.id === 'milky-way' ? 'Seen face-on from far outside the galaxy.' : 'Deep telescope view against a dark sky with distant background galaxies.';
    return result(b.name, look, scene, facts, b.id === 'milky-way' ? 'No image from outside exists. Structure follows maps of the galaxy.' : 'Shape follows the cataloged type. Colours and detail are illustrative.');
  }
  if (b.kind === 'system') {
    const stars = children(b);
    const planets = stars.flatMap((s) => children(s)).filter((p) => p.kind === 'planet');
    const star = stars[0];
    const look = starLook(star?.type, star?.temp?.[0]);
    const worlds = planets
      .slice(0, 8)
      .map((p) => p.name + (p.radius ? ' (' + round(p.radius[0] / EARTH_KM, 2) + ' × Earth radius)' : ''));
    const text =
      'a ' + look.colour + ' ' + look.cls + (stars.length > 1 ? ' with ' + (stars.length - 1) + ' companion star' + (stars.length > 2 ? 's' : '') : '') +
      (planets.length ? ', orbited by ' + planets.length + ' known planet' + (planets.length > 1 ? 's' : '') + (worlds.length ? ': ' + worlds.join(', ') : '') : '');
    return result(
      'Wide view of the ' + b.name + ' star system',
      text,
      'Planets shown along their orbits with sizes relative to each other.',
      facts,
      planets.length ? 'Planet sizes come from catalog radii where measured. Orbits and surfaces are illustrative.' : 'Star colour follows the cataloged type. Companions and surroundings are illustrative.',
    );
  }
  if (b.kind === 'star') {
    const look = starLook(b.type, b.temp?.[0]);
    if (b.type && !['star', 'catalog host'].includes(b.type)) facts.push('Spectral type ' + b.type + '.');
    if (b.radius) facts.splice(0, 1, 'Radius about ' + round(b.radius[0] / SUN_KM) + ' × the Sun.');
    const planets = children(b).length;
    return result(
      b.name + ', ' + article(look.colour + ' ' + look.cls),
      look.surface,
      planets ? 'Seen from one of its ' + planets + ' known planet' + (planets > 1 ? 's' : '') + '.' : 'Seen up close from space against a field of distant stars.',
      facts,
      'No image resolves this star’s surface. Colour and size follow its spectral type and catalog values.',
    );
  }
  // Planets and moons without a resolved image.
  const host = b.kind === 'planet' ? parent : parent?.parent ? byId.get(parent.parent) : undefined;
  const star = host?.kind === 'star' ? starLook(host.type, host.temp?.[0]) : undefined;
  if (b.kind === 'moon') {
    const r = b.radius?.[0];
    const look = r == null || r < 100 ? 'a small irregular, potato-shaped moon covered in craters' : r < 300 ? 'a round icy moon covered in craters' : 'a large icy moon with cratered and fractured terrain';
    return result(b.name, look, 'Seen from close range, with ' + parent!.name + ' in the background.', facts, 'Shape and surface are illustrative unless imaged. Size follows catalog values.');
  }
  const look = planetLook(b.radius?.[0], b.mass?.[0], b.temp?.[0]);
  const sky =
    host?.id === 'sun'
      ? 'The distant Sun shines in the background.'
      : star
    ? 'Its ' + star.colour + ' host star ' + host!.name + (b.circumbinary ? ' and companion star shine' : ' shines') + ' in the background' + (b.year && b.year[0] < 10 ? ', large and close' : '') + '.'
    : 'Seen from space.';
  return result(
    b.name + ', ' + article(look.kind),
    look.surface,
    sky,
    facts,
    b.type === 'dwarf planet'
      ? 'Shape and surface are illustrative unless imaged.'
      : 'No image resolves this planet. Its appearance is inferred from measured size, mass, temperature and host star.',
  );
}

// Asset-only objects, from their source cells.
export function objectText(o: { name: string; kind: string; type: string; tables: Cells }) {
  const v: Record<string, string | null> = {};
  for (const [table, cells] of Object.entries(o.tables))
    headers[table].forEach((k, i) => (v[table + '.' + k] = cells[i]));
  const n = (k: string) => (v[k] == null || v[k] === '' || !Number.isFinite(+v[k]!) ? null : +v[k]!);
  const facts: string[] = [];
  let description: string, subject: string, look: string, scene: string, basis: string;
  if (o.kind === 'asteroid' || o.kind === 'comet') {
    const d = n('smallbodies.diameter'),
      a = n('smallbodies.a'),
      per = n('smallbodies.per_y'),
      q = n('smallbodies.q'),
      e = n('smallbodies.e');
    const albedo = n('smallbodies.albedo'),
      rot = n('smallbodies.rot_per'),
      sats = n('smallbodies.sats');
    const spec = v['smallbodies.spec_B'] ?? v['smallbodies.spec_T'];
    if (d) facts.push('Diameter about ' + round(d) + ' km.');
    if (v['smallbodies.extent']) facts.push('Dimensions ' + v['smallbodies.extent'] + ' km.');
    if (albedo) facts.push('Geometric albedo ' + albedo + '.');
    if (spec) facts.push('Spectral type ' + spec + '.');
    if (rot) facts.push('Rotation period ' + round(rot) + ' hours.');
    if (per) facts.push('Orbital period ' + round(per) + ' years.');
    if (q) facts.push('Closest to the Sun at ' + round(q) + ' au.');
    if (sats) facts.push(sats + ' known satellite' + (sats > 1 ? 's' : '') + '.');
    description =
      o.name + ' is ' + article(o.type) + (d ? ' about ' + round(d) + ' km across' : '') + '.' +
      (per ? ' It orbits the Sun every ' + round(per) + ' years.' : (e ?? 0) >= 1 ? ' Its orbit is open and it will not return.' : '') +
      (v['smallbodies.pha'] === 'Y' ? ' It is classed as potentially hazardous.' : '');
    if (o.kind === 'comet') {
      subject = o.name + ', ' + article(o.type);
      look =
        'an icy nucleus ' + (d ? 'about ' + round(d) + ' km wide ' : '') +
        'releasing gas and dust near the Sun, with a glowing coma, a straight blue ion tail and a curved white dust tail';
      scene = 'Seen in space with the Sun’s light coming from one side and stars behind.';
      basis = 'Shows the comet active near perihelion. The nucleus shape is illustrative unless imaged.';
    } else {
      const outer = /trans-Neptunian|centaur/.test(o.type);
      const tone =
        albedo == null
          ? outer
            ? 'icy reddish'
            : 'grey'
          : albedo < 0.1
            ? 'very dark, charcoal-like'
            : albedo < 0.2
              ? 'grey-brown rocky'
              : outer
                ? 'bright icy'
                : 'bright stony';
      const shape = d && d > 400 ? 'a nearly round' : d && d < 1 ? 'a small rubble-pile, boulder-strewn' : 'an irregular, lumpy';
      subject = o.name + ', ' + article(o.type);
      look = shape + ' ' + tone + ' body covered in impact craters' + (/^[MX]/.test(spec ?? '') ? ' with a faint metallic sheen' : '') + (sats ? ', with a small moon nearby' : '');
      scene = outer ? 'Lit faintly by the distant Sun in the outer Solar System.' : 'Lit by the Sun against black space.';
      basis = 'Shape is illustrative unless imaged. Size, albedo and spectral type come from the catalog where listed.';
    }
  } else if (o.kind === 'deep_sky') {
    const code = v['ngc.Type'];
    const major = n('ngc.MajAx'),
      mag = n('ngc.V-Mag') ?? n('ngc.B-Mag');
    const common = v['ngc.Common names']?.split(',')[0];
    if (common) facts.push('Also known as ' + common + '.');
    const sky = constellations[v['ngc.Const'] ?? ''] ?? v['ngc.Const'];
    if (sky) facts.push('In the constellation ' + sky + '.');
    if (major) facts.push('Apparent size ' + round(major) + (n('ngc.MinAx') ? ' × ' + round(n('ngc.MinAx')!) : '') + ' arcminutes.');
    if (mag != null) facts.push('Apparent magnitude ' + mag + '.');
    if (v['ngc.Hubble']) facts.push('Morphological type ' + v['ngc.Hubble'] + '.');
    description =
      o.name + (common ? ' (' + common + ')' : '') + ' is ' + article(o.type.replace(/ \(.*\)$/, '')) +
      (sky ? ' in the constellation ' + sky : '') + '.' +
      (major ? ' It spans about ' + round(major) + ' arcminutes on the sky.' : '');
    const h = v['ngc.Hubble'] ?? '';
    const looks: Record<string, string> = {
      OCl: 'a loose, sparkling group of young blue-white and a few orange stars',
      GCl: 'a dense spherical swarm of hundreds of thousands of old yellow-orange stars, crowded toward a blazing core',
      'Cl+N': 'a cluster of young hot stars embedded in glowing red and pink hydrogen gas with dark dust lanes',
      PN: 'a glowing shell of gas in teal, blue and red, thrown off by a dying star with a hot white dwarf at the centre',
      HII: 'a vast cloud of glowing red hydrogen gas carved by young hot stars, with dark dust lanes and bright rims',
      EmN: 'a cloud of glowing red and pink emission from ionised hydrogen, with dark dust lanes',
      RfN: 'a soft blue haze of dust reflecting the light of nearby bright stars',
      DrkN: 'a dark, opaque cloud of dust silhouetted against a glowing background nebula and stars',
      Neb: 'a cloud of glowing gas and dust',
      SNR: 'a tangled web of glowing filaments in red, blue and green, the expanding debris of an exploded star',
      Nova: 'a star flaring brightly in a sudden outburst',
      '*Ass': 'a scattered association of young blue-white stars',
      '*': 'a single star in a rich star field',
      '**': 'a pair of stars close together in the sky',
      GPair: 'two galaxies close together, possibly interacting with tidal streams of stars',
      GTrpl: 'three galaxies close together in space',
      GGroup: 'a compact group of galaxies',
      Other: 'a faint object in a rich star field',
    };
    look =
      code === 'G'
        ? /^SB/.test(h)
          ? 'a barred spiral galaxy with blue star-forming arms, pink nebulae, dark dust lanes and a golden core'
          : /^S0/.test(h)
            ? 'a lens-shaped disk galaxy with a bright bulge and no spiral arms'
            : /^S/.test(h)
              ? 'a spiral galaxy with blue star-forming arms, pink nebulae, dark dust lanes and a golden core'
              : /^E/.test(h)
                ? 'a smooth oval glow of old yellow-red stars'
                : /^I/.test(h)
                  ? 'an irregular galaxy with bright blue knots of star formation'
                  : 'a galaxy of billions of stars'
        : looks[code ?? 'Other'];
    subject = o.name + (common ? ' (' + common + ')' : '') + ', ' + article(o.type.replace(/ \(.*\)$/, ''));
    scene = 'Deep telescope view against a dark starry sky.';
    basis = 'Shape follows the cataloged type and size. Colours follow typical narrowband and broadband images.';
  } else if (o.kind === 'pulsar') {
    const p = n('psrcat.SPIN_PERIOD'),
      b = n('psrcat.BSURF'),
      age = n('psrcat.AGE');
    const assoc = (v['psrcat.ASSOC'] ?? '').replace(/\[[^\]]*\]/g, '');
    const comp = (v['psrcat.BINCOMP'] ?? '').replace(/\[[^\]]*\]/g, '');
    const companion = /^He|^CO/.test(comp) ? 'a white dwarf' : /^MS/.test(comp) ? 'a main-sequence star' : /^NS/.test(comp) ? 'another neutron star' : /^UL/.test(comp) ? 'a tiny ultra-light companion' : null;
    const snr = /SNR:([^,]+)/.exec(assoc)?.[1];
    if (p) facts.push('Spin period ' + round(p, 6) + ' s (' + round(1 / p, 4) + ' rotations per second).');
    if (b) facts.push('Surface magnetic field about ' + round(b, 2) + ' gauss.');
    if (age) facts.push('Characteristic age about ' + round(age, 2) + ' years.');
    if (companion) facts.push('Companion: ' + companion + '.');
    if (snr) facts.push('Associated with the supernova remnant ' + snr + '.');
    const dist = n('psrcat.DIST_A') ?? n('psrcat.DIST_DM');
    if (dist) facts.push('About ' + ly(dist * 3261.56) + ' light-years away.');
    description =
      o.name + ' is ' + article(o.type) + (p ? ' that rotates ' + round(1 / p, 4) + ' times per second' : '') + '.' +
      (companion ? ' It orbits with ' + companion + '.' : '') + (snr ? ' It is associated with ' + snr + '.' : '');
    subject = o.name + ', ' + article(o.type);
    look =
      'a city-sized neutron star spinning rapidly, with twin beams of radiation sweeping from its magnetic poles like a lighthouse and curved magnetic field lines' +
      (o.type === 'magnetar' ? ' of extreme strength crackling with X-ray flares' : '') +
      (companion ? ', with ' + companion + ' in orbit nearby' : '');
    scene = snr ? 'Inside the glowing filaments of its supernova remnant.' : /GC:/.test(assoc) ? 'Inside a dense globular cluster crowded with old stars.' : 'Against a field of stars in the Milky Way.';
    basis = 'Neutron stars are too small to image. The scene is illustrative. Spin, field and companion come from the catalog.';
  } else {
    const remnant = n('gwtc.final_mass_source'),
      m1 = n('gwtc.mass_1_source'),
      m2 = n('gwtc.mass_2_source'),
      dl = n('gwtc.luminosity_distance');
    const mass = remnant ?? n('blackholes.mass');
    if (m1 && m2) facts.push('Merger of black holes of about ' + round(m1) + ' and ' + round(m2) + ' solar masses.');
    if (mass) facts.push('Mass about ' + round(mass) + ' solar masses, so an event horizon about ' + round(2 * 2.953 * mass) + ' km across.');
    if (dl) facts.push('About ' + ly(dl * 3.26156e6) + ' light-years away.');
    const far = n('blackholes.distance');
    if (far) facts.push('About ' + ly(far) + ' light-years from Earth.');
    if (v['blackcat.period']) facts.push('Binary orbital period ' + v['blackcat.period'] + ' hours.');
    if (v['blackcat.distance']) facts.push('Distance ' + v['blackcat.distance'] + ' kpc.');
    const gw = o.type === 'black hole merger remnant';
    const binary = o.type === 'black hole X-ray transient' || /system|binary/.test(o.type) || /binary/i.test(v['blackholes.description'] ?? '');
    const supermassive = /supermassive|ultramassive|quasar/.test(o.type + ' ' + (v['blackholes.description'] ?? ''));
    description = gw
      ? o.name + ' was a merger of two black holes detected in gravitational waves.' + (remnant ? ' It left a black hole of about ' + round(remnant) + ' solar masses.' : '')
      : o.name + ' is ' + article(o.type) + '.' + (v['blackholes.description'] ? ' Wikidata describes it as ' + v['blackholes.description'] + '.' : '');
    subject = (gw ? 'The black hole formed in ' : '') + o.name + (gw ? '' : ', ' + article(o.type));
    look = gw
      ? 'a newly merged black hole with a dark shadow ringed by a thin bright photon ring, as rippling gravitational waves spread outward through warped spacetime'
      : binary
        ? 'a black hole pulling a stream of gas from a companion star into a glowing, swirling accretion disk, with a dark shadow at the centre'
        : supermassive
          ? 'a dark shadow surrounded by a bright, lensed ring of hot orange-white gas swirling in its accretion disk'
          : 'a black hole: a dark shadow bending the light of the stars behind it into arcs and rings';
    scene = supermassive ? 'At the heart of its host galaxy.' : 'Against a field of stars.';
    basis = gw
      ? 'Masses come from the gravitational-wave signal. No light was seen. The scene is illustrative.'
      : 'Only Sagittarius A* and M87* have been imaged. Other scenes are illustrative.';
  }
  return { description, ...result(subject, look, scene, facts, basis) };
}
