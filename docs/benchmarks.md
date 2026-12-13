# CosmoDex 1.2.0 benchmark

Local Node 24.22.1 run on December 13, 2026 using `npm run bench -- 200`. The harness consumes every Hono response, warms each case five times and measures 200 requests per case. All times are main-thread CPU milliseconds. Network latency, isolate startup and platform bindings are excluded. Detail, solution, collection, prompt and search requests read local files through a test binding and decompress the selected shard. Thread CPU time excludes waiting for I/O and work on background threads. These measurements depend on the machine.

| Request | p50 | p95 | p99 | Body bytes |
| --- | ---: | ---: | ---: | ---: |
| `/` | 0.195 | 0.239 | 0.319 | 56655 |
| `/openapi.json` | 2.810 | 3.487 | 4.321 | 586123 |
| `/llms.txt` | 0.055 | 0.069 | 0.168 | 7735 |
| `/v1/health` | 0.016 | 0.022 | 0.030 | 64 |
| `/v1/dataset` | 0.174 | 0.386 | 0.443 | 110404 |
| `/v1/fields` | 1.416 | 1.828 | 2.718 | 296059 |
| `/v1/planets/earth/details` | 1.127 | 1.996 | 3.588 | 65702 |
| `/v1/planets/kepler-452-b/details` | 1.349 | 2.738 | 4.562 | 83047 |
| `/v1/planets/hd-189733-b/details` | 3.800 | 6.316 | 7.897 | 509474 |
| `/v1/planets/trappist-1-e/solutions` | 1.472 | 2.200 | 4.465 | 123007 |
| `/v1/stars/trappist-1/details` | 0.920 | 1.244 | 2.038 | 43060 |
| `/v1/stars/trappist-1/solutions` | 0.794 | 1.585 | 3.279 | 53206 |
| `/v1/moons/titan/details` | 1.060 | 2.356 | 4.823 | 28032 |
| `/v1/galaxies` | 0.241 | 0.327 | 0.390 | 50204 |
| `/v1/galaxies?limit=100&cursor=100` | 1.346 | 2.000 | 3.209 | 304774 |
| `/v1/galaxies?parent=andromeda` | 0.309 | 0.356 | 0.402 | 69727 |
| `/v1/galaxies/milky-way` | 0.059 | 0.067 | 0.074 | 3634 |
| `/v1/galaxies/andromeda?locale=ja` | 0.061 | 0.072 | 0.087 | 3931 |
| `/v1/systems?has_planets=true&limit=100` | 1.460 | 1.666 | 1.844 | 143188 |
| `/v1/systems/solar-system?depth=moons` | 0.136 | 0.156 | 0.168 | 18018 |
| `/v1/systems/proxima-centauri` | 0.055 | 0.060 | 0.067 | 3084 |
| `/v1/stars/sun` | 0.065 | 0.077 | 0.084 | 2777 |
| `/v1/planets/saturn?limit=100&cursor=100` | 0.082 | 0.096 | 0.116 | 5710 |
| `/v1/planets/kepler-452-b` | 0.068 | 0.079 | 0.097 | 4211 |
| `/v1/moons/titan?locale=ar` | 0.065 | 0.074 | 0.083 | 3217 |
| `/v1/search?q=proxmia` | 3.099 | 3.270 | 3.553 | 770 |
| `/v1/search?q=halley` | 2.988 | 3.191 | 3.369 | 744 |
| `/v1/asteroids?limit=100&cursor=150` | 0.267 | 0.301 | 0.345 | 11485 |
| `/v1/asteroids/433` | 0.862 | 2.440 | 3.120 | 35185 |
| `/v1/comets/halley` | 2.299 | 6.975 | 7.783 | 32953 |
| `/v1/deep-sky/m42` | 2.821 | 9.183 | 11.248 | 13488 |
| `/v1/pulsars/psr-b0531-21` | 1.809 | 5.387 | 8.879 | 19505 |
| `/v1/black-holes/gw150914` | 0.815 | 2.194 | 3.571 | 8285 |
| `/v1/planets/mars/prompt` | 0.038 | 0.139 | 0.170 | 839 |
| `/v1/asteroids/433/prompt` | 0.663 | 0.841 | 3.529 | 894 |
| `/v1/compare?ids=earth,mars,kepler-452-b` | 0.089 | 0.342 | 0.476 | 6884 |
| `/v1/distance?from=earth&to=mars` | 0.023 | 0.028 | 0.032 | 583 |
| Search miss with 80 characters | 2.937 | 3.235 | 3.409 | 45 |
| Dataset revalidation (304) | 0.132 | 0.156 | 0.171 | 0 |
| Invalid comparison (400) | 0.021 | 0.026 | 0.031 | 184 |

Node import and initialization took 220.73 ms. Initial heap use was 79.8 MiB and final use was 69.1 MiB. Wrangler 4.173.1 reported a gzip upload size of 1,783.47 KiB in a dry run.
