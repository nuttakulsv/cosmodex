# CosmoDex 1.3.0 benchmark

Local Node 24.22.1 run on December 13, 2026 using `npm run bench -- 200`. The harness consumes every Hono response, warms each case five times and measures 200 requests per case. All times are main-thread CPU milliseconds. Network latency, isolate startup and platform bindings are excluded. Detail, solution, collection, prompt and search requests read local files through a test binding and decompress the selected shard. Route and explore requests read the travel network once per process. Its first read is excluded from the warm figures. Thread CPU time excludes waiting for I/O and work on background threads. These measurements depend on the machine.

| Request | p50 | p95 | p99 | Body bytes |
| --- | ---: | ---: | ---: | ---: |
| `/` | 0.203 | 0.241 | 0.298 | 61375 |
| `/openapi.json` | 2.842 | 3.668 | 4.407 | 596431 |
| `/llms.txt` | 0.055 | 0.228 | 0.289 | 8622 |
| `/v1/health` | 0.018 | 0.023 | 0.028 | 64 |
| `/v1/dataset` | 0.171 | 0.375 | 0.430 | 110405 |
| `/v1/fields` | 1.402 | 1.805 | 2.638 | 296059 |
| `/v1/planets/earth/details` | 1.147 | 2.381 | 4.209 | 65702 |
| `/v1/planets/kepler-452-b/details` | 1.353 | 2.321 | 4.209 | 83047 |
| `/v1/planets/hd-189733-b/details` | 3.790 | 7.050 | 7.600 | 509474 |
| `/v1/planets/trappist-1-e/solutions` | 1.511 | 2.436 | 5.035 | 123007 |
| `/v1/stars/trappist-1/details` | 0.958 | 1.896 | 3.320 | 43060 |
| `/v1/stars/trappist-1/solutions` | 0.813 | 1.421 | 3.168 | 53206 |
| `/v1/moons/titan/details` | 1.056 | 2.431 | 4.661 | 28032 |
| `/v1/galaxies` | 0.236 | 0.404 | 0.956 | 50204 |
| `/v1/galaxies?limit=100&cursor=100` | 1.359 | 2.021 | 4.063 | 304774 |
| `/v1/galaxies?parent=andromeda` | 0.309 | 0.448 | 1.108 | 69727 |
| `/v1/galaxies/milky-way` | 0.056 | 0.065 | 0.075 | 3634 |
| `/v1/galaxies/andromeda?locale=ja` | 0.058 | 0.068 | 0.084 | 3931 |
| `/v1/systems?has_planets=true&limit=100` | 1.525 | 1.935 | 2.578 | 143188 |
| `/v1/systems/solar-system?depth=moons` | 0.135 | 0.170 | 0.234 | 18018 |
| `/v1/systems/proxima-centauri` | 0.054 | 0.068 | 0.083 | 3084 |
| `/v1/stars/sun` | 0.061 | 0.089 | 0.147 | 2777 |
| `/v1/planets/saturn?limit=100&cursor=100` | 0.078 | 0.103 | 0.152 | 5710 |
| `/v1/planets/kepler-452-b` | 0.066 | 0.079 | 0.093 | 4211 |
| `/v1/moons/titan?locale=ar` | 0.062 | 0.075 | 0.083 | 3217 |
| `/v1/search?q=proxmia` | 3.102 | 3.395 | 3.591 | 770 |
| `/v1/search?q=halley` | 2.954 | 3.074 | 3.254 | 744 |
| `/v1/asteroids?limit=100&cursor=150` | 0.211 | 0.261 | 0.290 | 11485 |
| `/v1/asteroids/433` | 0.862 | 2.303 | 5.281 | 35185 |
| `/v1/comets/halley` | 2.243 | 6.546 | 7.649 | 32953 |
| `/v1/deep-sky/m42` | 2.786 | 8.489 | 11.425 | 13488 |
| `/v1/pulsars/psr-b0531-21` | 1.771 | 5.112 | 8.509 | 19505 |
| `/v1/black-holes/gw150914` | 0.815 | 1.862 | 3.442 | 8285 |
| `/v1/planets/mars/prompt` | 0.039 | 0.132 | 0.415 | 839 |
| `/v1/asteroids/433/prompt` | 0.651 | 0.796 | 2.723 | 894 |
| `/v1/compare?ids=earth,mars,kepler-452-b` | 0.093 | 0.212 | 0.331 | 6884 |
| `/v1/distance?from=earth&to=mars` | 0.021 | 0.023 | 0.045 | 583 |
| `/v1/route?from=earth&to=trappist-1` | 0.073 | 0.175 | 0.287 | 1722 |
| `/v1/route?from=sun&to=kepler-452` | 0.817 | 1.071 | 2.002 | 9893 |
| `/v1/route?from=sun&to=kepler-814` | 1.212 | 1.415 | 2.128 | 15697 |
| `/v1/route?from=sun&to=trappist-1&max_jump_ly=10` | 0.035 | 0.040 | 0.050 | 928 |
| `/v1/explore?from=earth&limit=100` | 0.185 | 0.308 | 1.261 | 25668 |
| `/v1/explore?from=trappist-1&has_planets=true&limit=100` | 0.198 | 0.263 | 0.407 | 25562 |
| Search miss with 80 characters | 2.852 | 2.986 | 3.154 | 45 |
| Dataset revalidation (304) | 0.134 | 0.162 | 0.176 | 0 |
| Invalid comparison (400) | 0.021 | 0.030 | 0.038 | 184 |

Node import and initialization took 266.36 ms. Initial heap use was 80.7 MiB and final use was 68.2 MiB. Wrangler 4.173.1 reported a gzip upload size of 1,919.26 KiB in a dry run.
