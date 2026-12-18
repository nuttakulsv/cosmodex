# Look codes

The [3D explorer](https://cosmodex.nuttakul-sv.workers.dev/explore/) draws every galaxy, star, planet and moon from one line of text, its look code. Pluto's reads:

```
rock colors=6b4a36,a08066,cdb8a0,e7dccb,f3ece0 scale=2.2 craters=.35,6 relief=.15 spot=25,175,18,f6f2ea,.75 spot=12,200,16,efe8dc,1 spot=-5,95,16,4a2c20,4 spot=-12,40,10,5a3828,2 caps=60,d8c6a4 air=a9c4e6,.25 tilt=122.53 map=pluto,0 seed=20
```

The first word is the form: `rock`, `gas`, `star` or `galaxy`. Settings follow as `key=value`, with commas between the parts of a value. Colors are six hex digits without `#`. Angles are degrees, and positions on a body are latitude and east longitude.

Notable bodies have hand-written codes in [`src/data/looks.json`](../src/data/looks.json): the Sun, the planets, dwarf planets and larger moons, exoplanets whose color or surface has been measured, and famous galaxies. [`src/lib/look.ts`](../src/lib/look.ts) derives a code for every other body from its measurements: exoplanets from radius, mass and equilibrium temperature, stars from temperature and spectral type, galaxies from their Hubble type. A code is not a photograph. In the explorer, open any body and choose **Look code** to edit its code and see the change.

The API serves every code at `GET /v1/{galaxies|stars|planets|moons}/{id}/look`, split into `form` and `settings`, with `map_url` when the code names a surface map. A game or renderer can read the same settings the explorer does. Hand-written planets and moons also have `texture_url`, a 1024×512 color texture that `scripts/bake-textures.mjs` paints with the explorer's own shader.

## Planets and moons

`rock` paints a solid surface from noise. `gas` paints bands of cloud that follow latitude.

| Setting | Meaning |
| --- | --- |
| `colors=c1,c2,…` | 2 to 5 colors from low ground to high, or across the cloud bands |
| `scale=2` | Size of features: higher means smaller and more of them |
| `warp=.3` | How much the terrain or the bands swirl |
| `relief=.5` | Strength of light and shadow on hills and craters |
| `bands=8` | Number of cloud bands on a `gas` body |
| `craters=amount,cells` | Crater cover from 0 to 1, and crater size: more cells means smaller craters |
| `crater=lat,lon,size` | One named crater, up to 4, with its radius in degrees |
| `cracks=amount,color` | Lines such as Europa's, or glowing cracks on a lava world |
| `dots=amount,color,size` | Scattered round spots, such as Io's volcanoes or Jupiter's white ovals |
| `spot=lat,lon,size,color,stretch,soft` | A patch of color, up to 8. `size` is its radius in degrees, `stretch` widens it east to west, `soft` blurs the edge |
| `sea=level,color` | Oceans below this height, from 0 to 1, with sunlight glinting off them |
| `caps=latitude,color` | Polar caps from this latitude toward each pole |
| `clouds=cover,color` | A layer of clouds over a `rock` body |
| `haze=amount,color` | A veil that softens the colors |
| `glow=color,strength` | Heat glowing from low ground or the night side |
| `air=color,strength` | A thin glowing atmosphere at the edge |
| `ring=inner,outer,opacity,color` | A ring from `inner` to `outer` body radii, up to 4 |
| `tilt=23.44` | Axial tilt. Past 90 degrees the body spins backward |
| `shape=x,y,z` | Axes of an uneven body, with `y` along the spin axis |
| `lumps=.3` | How lumpy a small moon or asteroid is |
| `map=name,left,color` | A photographic map from [`data/maps`](../data/maps), fetched when the body opens. `left` is the longitude at its left edge, −180 by default. `color` tones the map's colors from 1, as published, to 0, gray, for maps in stretched enhanced color. The other settings paint the body until the map arrives, and afterwards fill any ground the map leaves black because no spacecraft saw it. Clouds, haze, air, rings, tilt and shape still apply over the map |
| `seed=1` | Picks a different pattern with the same settings |

## Stars

| Setting | Meaning |
| --- | --- |
| `temp=5772` | Surface temperature in kelvin, which sets the color |
| `cells=1` | Size of the boiling granules: about 1 for the Sun, 3 for giants, 6 for supergiants, 0 for smooth white dwarfs |
| `spots=.15` | Amount of starspots |
| `corona=1` | Size of the glow around the star |
| `seed=1` | Picks a different pattern |

## Galaxies

| Setting | Meaning |
| --- | --- |
| `form=spiral` | `spiral`, `elliptical`, `lenticular`, `irregular`, `dwarf` or `ring` |
| `arms=2` | Number of spiral arms |
| `bar=.5` | Length of a central bar, from 0 |
| `bulge=.3` | Size of the central bulge |
| `wind=.6` | How tightly the arms wind, from 0 to 1 |
| `dust=.4` | Amount of dark dust |
| `knots=.3` | Amount of young blue clusters and pink star-forming regions |
| `round=.8` | Roundness of an elliptical, irregular or dwarf galaxy |
| `ring=.45` | A ring of young stars at this fraction of the radius |
| `jet=1` | A jet from the core, as in M87 |
| `outflow=1` | Red gas blown out of the disk, as in M82 |
| `companion=x,y,z,size` | A small companion galaxy, up to 2, in fractions of the radius |
| `here=.52` | Marks the Sun at this fraction of the radius |
| `view=55` | Starting angle of view: 0 face-on, 90 edge-on |
| `seed=1` | Picks a different arrangement of stars |

## Examples

```
gas colors=a98c5e,c9ad7c,e0caa0,efe2c4,f6eed9 bands=12 warp=.3 haze=.3,e9d9b4 ring=1.24,1.53,.25,a6977a ring=1.53,1.95,.95,e3d3b2 ring=2.03,2.27,.7,cdbd9c tilt=26.73 seed=17
```

Saturn: pale bands and three ring bands with the Cassini Division between the second and third.

```
galaxy form=spiral arms=4 bar=.55 bulge=.25 wind=.55 dust=.5 knots=.4 here=.52 view=50 seed=101
```

The Milky Way: a barred spiral with the Sun marked about half way out.

A link such as [`/explore/#saturn`](https://cosmodex.nuttakul-sv.workers.dev/explore/#saturn) opens a body, system or galaxy by its API ID.
