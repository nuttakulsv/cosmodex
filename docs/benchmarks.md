# CosmoDex 1.0.0 benchmark

Local Node 24.22.1 run on December 12, 2026 using `npm run bench -- 200`. The harness consumes every Hono response, warms each case five times and measures 200 requests per case. All times are main-thread CPU milliseconds. Network latency, isolate startup and platform bindings are excluded. These measurements depend on the machine.

| Request | p50 | p95 | p99 | Body bytes |
| --- | ---: | ---: | ---: | ---: |
| `/` | 0.167 | 0.270 | 0.409 | 33544 |
| `/openapi.json` | 0.944 | 1.368 | 2.790 | 169537 |
| `/llms.txt` | 0.045 | 0.070 | 0.311 | 3786 |
| `/v1/health` | 0.019 | 0.024 | 0.034 | 64 |
| `/v1/dataset` | 0.159 | 0.238 | 0.422 | 89444 |
| `/v1/galaxies` | 0.275 | 0.428 | 0.521 | 50241 |
| `/v1/galaxies?limit=100&cursor=100` | 2.051 | 3.145 | 3.831 | 305804 |
| `/v1/galaxies?parent=andromeda` | 0.317 | 0.445 | 0.576 | 70063 |
| `/v1/galaxies/milky-way` | 0.054 | 0.075 | 0.103 | 3586 |
| `/v1/galaxies/andromeda?locale=ja` | 0.058 | 0.082 | 0.101 | 3886 |
| `/v1/systems?has_planets=true&limit=100` | 1.226 | 2.456 | 3.064 | 143188 |
| `/v1/systems/solar-system?depth=moons` | 0.173 | 0.351 | 0.469 | 17971 |
| `/v1/systems/proxima-centauri` | 0.051 | 0.126 | 0.233 | 3025 |
| `/v1/stars/sun` | 0.062 | 0.109 | 0.158 | 2741 |
| `/v1/planets/saturn?limit=100&cursor=100` | 0.081 | 0.148 | 0.247 | 5669 |
| `/v1/planets/kepler-452-b` | 0.065 | 0.107 | 0.158 | 4164 |
| `/v1/moons/titan?locale=ar` | 0.060 | 0.078 | 0.105 | 3179 |
| `/v1/search?q=proxmia` | 1.540 | 2.366 | 2.910 | 770 |
| `/v1/compare?ids=earth,mars,kepler-452-b` | 0.090 | 0.119 | 0.154 | 6884 |
| `/v1/distance?from=earth&to=mars` | 0.023 | 0.028 | 0.046 | 583 |
| `Search miss with 80 characters` | 0.598 | 0.732 | 1.010 | 45 |
| `Dataset revalidation (304)` | 0.123 | 0.250 | 0.341 | 0 |
| `Invalid comparison (400)` | 0.024 | 0.037 | 0.055 | 184 |

Node import and initialization took 223.82 ms. Initial heap use was 39.8 MiB and final use was 70.7 MiB. Wrangler 4.173.1 reported a gzip upload size of 1,249.35 KiB in a dry run.
