# CosmoDex 1.4.0 benchmark

Local Node 24.22.1 run on December 13, 2026 using `npm run bench -- 200`. The harness consumes every Hono response, warms each case five times and measures 200 requests per case. All times are main-thread CPU milliseconds. Network latency, isolate startup and platform bindings are excluded. Detail, solution, collection, prompt and search requests read local files through a test binding and decompress the selected shard. Route and explore requests read the travel network once per process, and sky requests read the sky catalog once. Those first reads are excluded from the warm figures. Thread CPU time excludes waiting for I/O and work on background threads. These measurements depend on the machine.

| Request | p50 | p95 | p99 | Body bytes |
| --- | ---: | ---: | ---: | ---: |
| `/` | 0.208 | 0.319 | 0.439 | 64253 |
| `/openapi.json` | 2.942 | 3.741 | 4.794 | 626184 |
| `/llms.txt` | 0.059 | 0.072 | 0.161 | 9635 |
| `/v1/health` | 0.016 | 0.022 | 0.027 | 64 |
| `/v1/dataset` | 0.167 | 0.371 | 0.520 | 110405 |
| `/v1/fields` | 1.413 | 1.865 | 3.265 | 296059 |
| `/v1/planets/earth/details` | 1.191 | 1.740 | 4.217 | 65702 |
| `/v1/planets/kepler-452-b/details` | 1.349 | 2.827 | 4.167 | 83047 |
| `/v1/planets/hd-189733-b/details` | 3.792 | 7.314 | 8.746 | 509474 |
| `/v1/planets/trappist-1-e/solutions` | 1.441 | 2.824 | 4.689 | 123007 |
| `/v1/stars/trappist-1/details` | 0.974 | 1.939 | 3.232 | 43060 |
| `/v1/stars/trappist-1/solutions` | 0.816 | 1.606 | 3.252 | 53206 |
| `/v1/moons/titan/details` | 1.062 | 2.107 | 4.027 | 28032 |
| `/v1/galaxies` | 0.231 | 0.357 | 0.461 | 50204 |
| `/v1/galaxies?limit=100&cursor=100` | 1.330 | 1.863 | 4.051 | 304774 |
| `/v1/galaxies?parent=andromeda` | 0.306 | 0.416 | 0.581 | 69727 |
| `/v1/galaxies/milky-way` | 0.059 | 0.068 | 0.077 | 3634 |
| `/v1/galaxies/andromeda?locale=ja` | 0.062 | 0.070 | 0.085 | 3931 |
| `/v1/systems?has_planets=true&limit=100` | 1.416 | 1.572 | 1.823 | 143188 |
| `/v1/systems/solar-system?depth=moons` | 0.136 | 0.154 | 0.165 | 18018 |
| `/v1/systems/proxima-centauri` | 0.055 | 0.062 | 0.070 | 3084 |
| `/v1/stars/sun` | 0.065 | 0.082 | 0.097 | 2777 |
| `/v1/planets/saturn?limit=100&cursor=100` | 0.082 | 0.099 | 0.118 | 5710 |
| `/v1/planets/kepler-452-b` | 0.067 | 0.076 | 0.083 | 4211 |
| `/v1/moons/titan?locale=ar` | 0.066 | 0.074 | 0.089 | 3217 |
| `/v1/search?q=proxmia` | 3.060 | 3.180 | 3.374 | 770 |
| `/v1/search?q=halley` | 2.979 | 3.117 | 3.266 | 744 |
| `/v1/asteroids?limit=100&cursor=150` | 0.267 | 0.308 | 0.332 | 11485 |
| `/v1/asteroids/433` | 0.856 | 1.981 | 4.056 | 35185 |
| `/v1/comets/halley` | 2.282 | 6.365 | 9.281 | 32953 |
| `/v1/deep-sky/m42` | 2.785 | 9.299 | 10.858 | 13488 |
| `/v1/pulsars/psr-b0531-21` | 1.777 | 5.291 | 7.173 | 19505 |
| `/v1/black-holes/gw150914` | 0.818 | 1.840 | 3.418 | 8285 |
| `/v1/planets/mars/prompt` | 0.040 | 0.044 | 0.050 | 839 |
| `/v1/asteroids/433/prompt` | 0.664 | 1.601 | 2.919 | 894 |
| `/v1/compare?ids=earth,mars,kepler-452-b` | 0.091 | 0.223 | 0.380 | 6884 |
| `/v1/distance?from=earth&to=mars` | 0.023 | 0.028 | 0.041 | 583 |
| `/v1/route?from=earth&to=trappist-1` | 0.078 | 0.159 | 0.306 | 1845 |
| `/v1/route?from=sun&to=kepler-452` | 0.803 | 1.027 | 1.832 | 11363 |
| `/v1/route?from=sun&to=kepler-814` | 1.242 | 1.463 | 2.227 | 18153 |
| `/v1/route?from=sun&to=trappist-1&max_jump_ly=10` | 0.067 | 0.103 | 0.209 | 928 |
| `/v1/explore?from=earth&limit=100` | 0.206 | 0.289 | 0.338 | 29008 |
| `/v1/explore?from=trappist-1&has_planets=true&limit=100` | 0.210 | 0.298 | 0.330 | 28926 |
| `/v1/sky?lat=13.7563&lon=100.5018&at=2026-12-13T14:00Z` | 3.407 | 4.109 | 5.217 | 27343 |
| `/v1/sky?lat=13.7563&lon=100.5018&at=2026-12-13T14:00Z&min_altitude=-90&limit=500` | 5.155 | 6.136 | 8.233 | 156081 |
| `/v1/sky/catalog` | 4.102 | 4.908 | 6.472 | 479644 |
| Search miss with 80 characters | 3.153 | 3.280 | 3.554 | 45 |
| Dataset revalidation (304) | 0.149 | 0.169 | 0.341 | 0 |
| Invalid comparison (400) | 0.025 | 0.034 | 0.037 | 184 |

Node import and initialization took 225.08 ms. Initial heap use was 68.0 MiB and final use was 103.5 MiB. Wrangler 4.173.1 reported a gzip upload size of 1,945.73 KiB in a dry run.
