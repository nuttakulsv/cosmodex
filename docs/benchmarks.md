# CosmoDex 1.1.0 benchmark

Local Node 24.22.1 run on December 12, 2026 using `npm run bench -- 200`. The harness consumes every Hono response, warms each case five times and measures 200 requests per case. All times are main-thread CPU milliseconds. Network latency, isolate startup and platform bindings are excluded. Detail and solution requests read local files through a test binding and decompress the selected shard. Thread CPU time excludes waiting for I/O and work on background threads. These measurements depend on the machine.

| Request | p50 | p95 | p99 | Body bytes |
| --- | ---: | ---: | ---: | ---: |
| `/` | 0.157 | 0.199 | 0.248 | 42600 |
| `/openapi.json` | 2.131 | 2.953 | 3.871 | 435508 |
| `/llms.txt` | 0.048 | 0.071 | 0.167 | 5610 |
| `/v1/health` | 0.018 | 0.023 | 0.033 | 64 |
| `/v1/dataset` | 0.169 | 0.328 | 0.403 | 101102 |
| `/v1/fields` | 1.422 | 1.978 | 2.707 | 278678 |
| `/v1/planets/earth/details` | 0.864 | 2.147 | 3.398 | 69279 |
| `/v1/planets/kepler-452-b/details` | 1.126 | 2.097 | 4.005 | 83047 |
| `/v1/planets/hd-189733-b/details` | 3.616 | 6.074 | 8.258 | 509474 |
| `/v1/planets/trappist-1-e/solutions` | 1.228 | 1.867 | 4.560 | 123007 |
| `/v1/stars/trappist-1/details` | 0.634 | 0.957 | 2.381 | 43060 |
| `/v1/stars/trappist-1/solutions` | 0.530 | 1.159 | 2.176 | 53206 |
| `/v1/moons/titan/details` | 0.857 | 1.842 | 3.000 | 29078 |
| `/v1/galaxies` | 0.236 | 0.378 | 0.463 | 50201 |
| `/v1/galaxies?limit=100&cursor=100` | 1.345 | 1.896 | 2.947 | 304774 |
| `/v1/galaxies?parent=andromeda` | 0.309 | 0.361 | 1.239 | 69727 |
| `/v1/galaxies/milky-way` | 0.059 | 0.074 | 0.083 | 3586 |
| `/v1/galaxies/andromeda?locale=ja` | 0.059 | 0.068 | 0.091 | 3886 |
| `/v1/systems?has_planets=true&limit=100` | 0.975 | 1.116 | 1.287 | 143188 |
| `/v1/systems/solar-system?depth=moons` | 0.140 | 0.161 | 0.173 | 17971 |
| `/v1/systems/proxima-centauri` | 0.047 | 0.057 | 0.070 | 3025 |
| `/v1/stars/sun` | 0.058 | 0.075 | 0.085 | 2741 |
| `/v1/planets/saturn?limit=100&cursor=100` | 0.075 | 0.096 | 0.119 | 5669 |
| `/v1/planets/kepler-452-b` | 0.060 | 0.069 | 0.079 | 4164 |
| `/v1/moons/titan?locale=ar` | 0.058 | 0.067 | 0.088 | 3179 |
| `/v1/search?q=proxmia` | 1.392 | 1.523 | 2.562 | 770 |
| `/v1/compare?ids=earth,mars,kepler-452-b` | 0.085 | 0.107 | 0.151 | 6884 |
| `/v1/distance?from=earth&to=mars` | 0.021 | 0.024 | 0.035 | 583 |
| `Search miss with 80 characters` | 0.566 | 0.585 | 0.600 | 45 |
| `Dataset revalidation (304)` | 0.124 | 0.136 | 0.146 | 0 |
| `Invalid comparison (400)` | 0.021 | 0.028 | 0.034 | 184 |

Node import and initialization took 168.80 ms. Initial heap use was 63.3 MiB and final use was 103.5 MiB. Wrangler 4.173.1 reported a gzip upload size of 1,321.48 KiB in a dry run.
