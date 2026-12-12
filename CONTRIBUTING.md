# Contributing

Use Node 24 and `npm ci --ignore-scripts`. Keep Hono as the only runtime dependency. Put calculations in `src/lib/` and use explicit `.ts` imports. Add request tests, representative success and error examples, and update the OpenAPI description when changing a route.

For data corrections include the object ID, field, snapshot version, original publication or official URL and redistribution terms. Preserve uncertainty, limits and units. Never infer unreported values from a similar object. Follow the [snapshot procedure](data/README.md).

Run `npm run check-release`, `npx tsc --noEmit` and `npx vitest run --maxWorkers=4`. Run one test suite at a time. Check the local benchmark and Wrangler dry run in the README. Include the new counts and compressed size when changing data.

Remove personal information from bug reports. Report security issues privately as described in [SECURITY.md](SECURITY.md). Code contributions use the MIT licence.
