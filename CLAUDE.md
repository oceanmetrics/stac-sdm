# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A STAC extension specification (prefix `sdm:`) for species distribution models, built on the
`stac-extensions/template` layout. There is no application code: the deliverables are the spec prose in
`README.md`, the JSON Schemas in `json-schema/` (`schema.json` for the extension, `diagnostics.json` for the
diagnostics bundle), the validated examples in `examples/`, and the conformance fixtures in `conformance/`
that the R and Python packages share. `scripts/` holds the three small Node scripts behind the npm checks.

## Commands

```bash
npm install
npm test                  # check-markdown + check-examples + check-diagnostics + check-conformance (what CI runs)
npm run check-markdown    # remark lint of all *.md against .github/remark.yaml
npm run check-examples    # stac-node-validator --lint on examples/*.json and the valid STAC fixtures
npm run format-examples   # rewrite example JSON into the validator's canonical formatting
npm run check-diagnostics # ajv: examples/diagnostics/*.json against json-schema/diagnostics.json + equal lengths
npm run build-conformance # regenerate conformance/valid, conformance/invalid and conformance/manifest.json
npm run check-conformance # ajv: assert every verdict (and error_pointer) in conformance/manifest.json
```

Validate a single example (the `--schemaMap` is what makes the validator use the local schema instead of
fetching the published one):

```bash
npx stac-node-validator examples/item-am-static.json --lint --verbose \
  --schemaMap https://oceanmetrics.io/stac-sdm/v1.1.0/schema.json=./json-schema/schema.json
```

`--lint` fails a file that is valid but not formatted the validator's way; run `format-examples` after
hand-editing JSON. `check-examples` names its files by shell glob (`examples/*.json`, not recursive), so a
JSON file that is not a STAC document goes in a sub-folder (`examples/diagnostics/`).

## Keeping the deliverables in sync

A field change touches all of these together:

- `README.md` Fields table or Asset fields table (and the object tables, vocabulary tables, RMMS mapping
  table if relevant), and `docs/odmap-crosswalk.md` + `docs/odmap-crosswalk.csv` (the same table twice) when
  the field answers an ODMAP element.
- `json-schema/schema.json`: the field definition under `definitions.fields.properties`, **and** a matching
  `{"required": ["sdm:<field>"]}` entry in `definitions.require_any_field`. The `fields` definition sets
  `additionalProperties: false` for `sdm:`-prefixed keys only, so an `sdm:` key missing from the schema is
  rejected while every other key passes through. Asset-level fields live in the same `fields` definition.
- At least one file in `examples/` that exercises the field, and an entry in `CHANGELOG.md` under
  `[Unreleased]` (Keep a Changelog format).
- `conformance/`: a valid fixture that uses the field and an invalid fixture per rule it adds. The fixtures
  and `manifest.json` are generated: edit the list in `scripts/build-conformance.js`, run
  `npm run build-conformance`, never edit the generated files by hand. Each invalid fixture is a valid base
  document plus one change.
- A change to the diagnostics bundle touches `json-schema/diagnostics.json`, the README section
  "Diagnostics as data", `examples/diagnostics/`, the `diagnostics-*` fixtures, and the equal-length rules in
  `scripts/check-diagnostics.js` (JSON Schema cannot express them).

The four required fields (`sdm:response_type`, `sdm:method`, `sdm:source_authority`,
`sdm:temporal_interval`) are enforced in two places in the schema: Item `properties`, and the first `anyOf`
branch for Collections with top-level SDM fields. Assets, `item_assets` and `summaries` only require that at
least one `sdm:` field be present. Because the Collection branches are an `anyOf`, a Collection with a valid
SDM field in `summaries`, `assets` or `item_assets` passes even when its top-level `sdm:` fields are wrong;
closing that hole would break 1.0.0 documents, so it waits for a major version.

Open vocabularies (strings, no enum): `sdm:method`, `sdm:source_authority`, `sdm:diagnostic`,
`sdm:report_standard`, `aggregation.method`, `aggregation.level`, `spatial_key.scheme`, metric `name` and
`partition`. Closed enums: `sdm:response_type`, `sdm:temporal_interval`, `sdm:season`,
`sdm:uncertainty_type`, `taxon.redlist_code`, `predictor.temporal`, and a response curve's `type` in the
diagnostics bundle. The schemas use no `format` keyword, so that every validator gives the same verdict.

## Design rules from the spec

- Keep the extension thin: carry only SDM semantics and delegate structure to existing extensions
  (projection, raster, table, datacube, scientific, version, file, web-map-links, alternate-assets, forecast,
  cmip6, dggs, ...). Before adding a field, check whether one of those already covers it. Deep modeling
  metadata belongs in an ODMAP or RMMS record attached as an asset with role `report`, not in new `sdm:`
  fields. Curves and other bulky diagnostics belong in the diagnostics bundle file, not in `properties`.
- Minor versions are additive: every document valid under the previous minor version stays valid once its
  identifier is updated (`sdm:predictors` therefore still accepts plain strings, and `sdm:h3_resolution` is
  deprecated, not removed).
- The same `sdm:` block must describe a surface regardless of representation (raster COG, polygon
  GeoParquet with PMTiles, keyed Parquet with `sdm:spatial_key`); only the asset media type and structural
  extension change.
- Phenology: `sdm:temporal_interval` declares granularity on every node; per-step `sdm:month` / `sdm:season`
  go on assets or alongside datacube dimension values; `sdm:env_datetime` is a second time axis distinct
  from core `start_datetime`/`end_datetime`.
- Asset roles are guidance in the README (core STAC owns `roles`); the schema does not constrain them.

## Versioning and publishing

The schema version (`v1.1.0`) is hard-coded in: the `$id` and the `stac_extensions` `const` in
`json-schema/schema.json`, the `$id` of `json-schema/diagnostics.json`, the `--schemaMap` arguments in
`package.json` (and its `version`), the README Identifier line and Identifiers table, every example's
`stac_extensions` (and `$schema` in `examples/diagnostics/`), the constants and manifest `version` in
`scripts/build-conformance.js`, and the CHANGELOG compare links. A version bump must update all of them,
then `npm run build-conformance`.

Before a bump, copy the outgoing schema to `json-schema/v<old>/schema.json` (as `json-schema/v1.0.0/` holds
the 1.0.0 schema, byte-identical to the published one), add it to `SCHEMAS` in
`scripts/build-conformance.js`, and add a `--schemaMap` for it to `check-examples`, so packages can bundle
every version and old-identifier fixtures keep validating.

Publishing a GitHub release runs `.github/workflows/publish.yaml`, which deploys the top-level files of
`json-schema/` (not the archived version folders) to GitHub Pages under a folder named after the release
tag (e.g. `v1.1.0/schema.json`, `v1.1.0/diagnostics.json`).

Every push to `main` runs `.github/workflows/site.yaml`, which copies the README, the changelog, `docs/`, `examples/`,
`conformance/`, `json-schema/` and `site/_config.yml` to the root of `gh-pages`, where GitHub Pages renders the README as
the front page with Jekyll. The version folders stay untouched (`keep_files`), and neither workflow may switch Jekyll off.

The repository is `oceanmetrics/stac-sdm` and its Pages site is served at `https://oceanmetrics.io/stac-sdm/`,
which is the base of the identifier from 1.1.0 on. The 1.0.0 identifier,
`https://marinesensitivity.github.io/stac-sdm/v1.0.0/schema.json`, is historical: it stays in 1.0.0 documents
and is never rewritten. A move to the `stac-extensions` GitHub organisation is planned and has not happened.

## Markdown lint rules worth knowing

`.github/remark.yaml` enforces: max line length 150, max heading length 70, no inline HTML, `-` list
bullets, `*` emphasis, fenced code blocks with a language flag, no `$ ` prompts in shell blocks, no literal
bare URLs (wrap in `<...>`), and link validation (including in-repo anchors like `#taxon-object`).
