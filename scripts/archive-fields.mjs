// Use the TAP header as the authority for column coverage. Some fields are
// present in SELECT * but absent from TAP_SCHEMA.columns for this table.
const supplemental = {
  systemid: ['Archive system identifier', '', 'char'],
  objectid: ['Archive object identifier', '', 'char'],
  hostid: ['Archive host identifier', '', 'char'],
  disc_refid: ['Discovery publication identifier', '', 'char'],
  disc_method: ['Discovery method code', '', 'char'],
  st_log_rhk: ['Stellar chromospheric activity index', 'log10 R′HK', 'double'],
  st_metn: ['Archive stellar metallicity auxiliary value', '', 'char'],
};
const names = {
  ra: 'Right ascension',
  dec: 'Declination',
  pl_orbsmax: 'Orbital semi-major axis',
  pl_eqt: 'Equilibrium temperature',
  pl_orbtper_systemref: 'Time standard of periastron passage',
  pl_tranmid_systemref: 'Time standard of transit midpoint',
  pl_nobs_jwst_e: 'Number of JWST eclipse observations',
  pl_bmassprov: 'Best mass provenance',
  st_logg: 'Logarithmic stellar surface gravity',
  st_lum: 'Logarithmic stellar luminosity',
  st_vsin: 'Projected stellar rotation speed',
  pl_cmasse: 'Inclination-corrected mass in Earth masses',
  pl_cmassj: 'Inclination-corrected mass in Jupiter masses',
  pl_msinie: 'Minimum mass in Earth masses',
  pl_msinij: 'Minimum mass in Jupiter masses',
  pl_bmasse: 'Best mass in Earth masses',
  pl_bmassj: 'Best mass in Jupiter masses',
  pl_rade: 'Radius in Earth radii',
  pl_radj: 'Radius in Jupiter radii',
  pl_masse: 'Mass in Earth masses',
  pl_massj: 'Mass in Jupiter masses',
  pl_tsm: 'Transmission spectroscopy metric',
};
const descriptions = {
  pl_eqt: 'Temperature estimated from radiative balance. Surface conditions can differ.',
  pl_insol: 'Irradiation received by the planet relative to Earth.',
  pl_bmassprov: 'Method or mass convention behind the archive’s preferred mass. It can be an estimate from radius.',
  pl_orblper: 'Angle measured in the orbital plane from the ascending node to periastron.',
  pl_orbtper: 'Epoch of closest approach to the star. Read with the reported time standard.',
  pl_orbeccen: 'Orbital eccentricity. A circular orbit has zero eccentricity.',
  pl_tranmid: 'Time at the center of a transit in the reported reference frame.',
  pl_imppar: 'Projected distance between centers at conjunction in stellar radii.',
  pl_tsm: 'Relative suitability for transmission spectroscopy. This is a ranking metric.',
  x: 'Cartesian x component of the sky position on the unit sphere.',
  y: 'Cartesian y component of the sky position on the unit sphere.',
  z: 'Cartesian z component of the sky position on the unit sphere.',
  htm20: 'Hierarchical Triangular Mesh index at level 20 for sky searches.',
  pl_esm: 'Relative suitability for emission spectroscopy. This is a ranking metric.',
  st_met: 'Logarithmic abundance relative to the Sun. Read with the reported abundance ratio.',
  sy_dist: 'Distance to the system from Earth.',
  default_flag: 'A value of 1 marks the archive default parameter set.',
  pl_controv_flag: 'A value of 1 marks a planet whose confirmation has been questioned.',
};
const units = {
  days: 'day',
  hours: 'hour',
  'g/cm**3': 'g/cm³',
  'Earth Flux': 'Searth',
  'Jupiter Radius': 'Rjupiter',
  'Earth Radius': 'Rearth',
  'Earth Mass': 'Mearth',
  'Jupiter Mass': 'Mjupiter',
  'Solar Radius': 'Rsun',
  'Solar mass': 'Msun',
  'log(Solar)': 'log10(Lsun)',
  'log(Lsun)': 'log10(Lsun)',
  'log10(cm/s**2)': 'log10(cm/s²)',
  'log(cm/s**2)': 'log10(cm/s²)',
};
function section(k, t) {
  if (t === 'spectra') return 'spectroscopy';
  if (
    /^(systemid|sy_name|objectid|hostid|hostname|pl_name|pl_letter|hd_name|hip_name|tic_id|gaia_|soltype|default_flag|releasedate|rowupdate|pl_pubdate|pl_refname)/.test(
      k,
    )
  )
    return 'identity';
  if (/^(ra|dec|glon|glat|elon|elat|x|y|z|htm20|pl_angsep)$/.test(k)) return 'position';
  if (k.startsWith('disc') || (k.endsWith('_flag') && k !== 'cb_flag')) return 'discovery';
  if (/^(pl_orb|pl_projobliq|pl_trueobliq|pl_tsystemref|pl_rvamp)/.test(k)) return 'orbit';
  if (/^pl_(eqt|insol)$/.test(k)) return 'temperature_irradiation';
  if (/mag$|^st_n|^pl_(n|tran|occ|rat|imppar|tsm|esm)/.test(k)) return 'observing_photometry';
  if (k.startsWith('st_')) return 'host_star';
  if (k.startsWith('sy_') || k === 'cb_flag') return 'system';
  return 'physical';
}
const roles = {
  err1: 'plus',
  err2: 'minus',
  symerr: 'symmetric_error',
  lim: 'limit',
  str: 'formatted',
  format: 'format',
  _solnid: 'solution_id',
  _reflink: 'reference',
};
function pair(key) {
  if (key === 'sy_kepformat') return ['sy_kepmag', 'format'];
  for (const [ending, role] of Object.entries(roles))
    if (key.endsWith(ending)) return [key.slice(0, -ending.length), role];
  return [key, 'value'];
}
export function archiveFields(source, header, metadata) {
  const groups = new Map();
  for (const column of header) {
    const [key, role] = pair(column);
    if (!groups.has(key)) groups.set(key, {});
    const columns = groups.get(key);
    if (columns[role]) throw Error('Duplicate column ' + column);
    columns[role] = column;
  }
  return [...groups].map(([key, columns]) => {
    const spec = metadata[source][key] ?? metadata.ps[key] ?? metadata.stellarhosts[key] ?? supplemental[key];
    if (!columns.value || !spec) throw Error('Unmapped ' + source + ' column ' + key);
    const [label, raw, type] = spec;
    const name = names[key] ?? label;
    const numeric = type !== 'char' && !['date', 'timestamp'].includes(type);
    const unit = !numeric
      ? null
      : key === 'num_datapoints'
        ? 'count'
        : key === 'disc_year'
          ? 'calendar year'
          : key === 'pl_orbsmax'
            ? 'au'
            : key.endsWith('mag')
              ? 'mag'
              : key.endsWith('_flag')
                ? 'flag'
                : /^((st|pl)_n|sy_[spm]num)/.test(key)
                  ? 'count'
                  : (units[raw] ?? (raw || (numeric ? '1' : null)));
    const description =
      descriptions[key] ??
      (key.endsWith('_flag')
        ? name + '. The archive uses 1 for yes and 0 for no.'
        : key.endsWith('mag')
          ? 'Apparent magnitude of the system in the ' + name.replace(/ magnitude/i, '') + ' passband.'
          : name + '.');
    return { key, name, section: section(key, source), unit, description, source, column: key, columns, numeric };
  });
}
