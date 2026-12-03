# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-03

An additive release: a valid 1.0.0 document is a valid 1.1.0 document once its identifier is updated.

### Added

- `sdm:response_type` values `richness` (a number of taxa formed from per-taxon surfaces) and `uncertainty`
  (a spread that is itself the product).
- `sdm:temporal_interval` value `annual`: one surface per year, either a calendar year of a yearly series or,
  with `sdm:climatological: true`, the year-round aggregate of a seasonal or monthly cycle.
- `sdm:taxa` (array of Taxon Objects) and `sdm:aggregation` (`method`, `of`, `level`, `group`, `n_taxa`) for
  multi-taxon surfaces. `sdm:taxon` and `sdm:taxa` are mutually exclusive on one node.
- Predictor Object as an entry of `sdm:predictors`: `name`, `title`, `description`, `unit`, `temporal`,
  `depth`, `importance`, `asset`, `href`, `variable`. Plain strings remain valid.
- `sdm:evaluation`: a summary of `metrics` (`name`, `value`, `partition`, `threshold`) and `notes`.
- Asset-level fields `sdm:uncertainty_type`, `sdm:of`, `sdm:diagnostic`, `sdm:predictor`,
  `sdm:report_standard` and `sdm:spatial_key` (`column`, `scheme`, `resolution`, `href`).
- `sdm:areas` (array of Area Objects: `roles`, `title`, `description`, `scheme`, `gazetteer`, `ids`, `asset`,
  `href`, `citation`): the areas that limit a model, with role `background` (where background or
  pseudo-absence points were drawn) or `mask` (where the predicted surface is kept), preferably named by
  gazetteer identifiers. Asset role `area` for the polygons themselves.
- `sdm:reviews` (array of Review Objects: `reviewer`, `date`, `rating`, `comment`, `version`): expert reviews
  of a surface, with a rating of 1 to 5. A reviewer is named by `name`, an `id` URL (ORCID iD, OceanExpert
  profile, or one issued by the publisher) and `affiliation`; contact details stay out of the record, and
  the schema rejects an `@` in those fields.
- Asset-level field `sdm:value_column`: the name of the column of a table asset (GeoParquet, or Parquet
  keyed by `sdm:spatial_key`) that holds the asset's value. The table extension has no field for it. A value
  and its uncertainty held as two columns of one file are two assets with the same `href` and different
  `sdm:value_column`, paired by `sdm:of`.
- Asset-level field `sdm:uncertainty_level`: a number greater than 0 and less than 1 that states the
  confidence or credible level of an interval bound (`ci_lower`, `ci_upper`), or the probability of a
  `quantile`.
- A second schema, `json-schema/diagnostics.json`, for a diagnostics bundle: response curves, variable
  importance and evaluation curves as data, linked from an asset with `sdm:diagnostic: "bundle"`.
- Guidance in the README: asset roles (`data`, `uncertainty`, `observations`, `effort`, `predictor`,
  `model`, `code`, `diagnostic`, `report`, `taxa`), how an uncertainty asset pairs with its data asset,
  representations (COG; GeoParquet with PMTiles; keyed Parquet), scenarios, forecasts and depth through
  other extensions, and publishing and federation.
- `docs/odmap-crosswalk.md` and `docs/odmap-crosswalk.csv`: every ODMAP element mapped to `sdm:` fields, STAC
  and RMMS.
- A citation of the ODMAP protocol and an attribution note in `docs/odmap-crosswalk.md`, and a list of what
  is deferred to a later version in the README.
- `conformance/`: valid and invalid fixtures with a manifest of expected verdicts, checked by
  `npm run check-conformance`; `npm run check-diagnostics` for diagnostics bundles.
- Examples for predictors, evaluation and diagnostics; a multi-taxon richness surface; keyed H3 and
  gazetteer tables; polygons as GeoParquet with PMTiles.

### Changed

- The identifier is now <https://oceanmetrics.io/stac-sdm/v1.1.0/schema.json>. The 1.0.0 identifier,
  <https://marinesensitivity.github.io/stac-sdm/v1.0.0/schema.json>, stays valid for 1.0.0 documents, and
  its schema is kept in `json-schema/v1.0.0/`.
- The repository is `oceanmetrics/stac-sdm`.
- The publish workflow deploys only the schemas of the released version (`schema.json`,
  `diagnostics.json`), not the archived `json-schema/v1.0.0/` folder.

### Deprecated

- `sdm:h3_resolution`, in favour of `sdm:spatial_key` with `scheme` `h3` and `resolution`. It still
  validates.

### Reconciliation of the two 1.1 drafts

Two drafts of 1.1 circulated before this release: the multi-species proposal of the Atlas pipeline and the
`sdm-dossier` schema of the platform catalog. Their fields map to 1.1.0 as follows.

| Draft field | 1.1.0 | Why |
| --- | --- | --- |
| proposal `sdm:aggregation.rule` | `sdm:aggregation.method` | one name for how taxa were combined; open vocabulary |
| dossier `sdm:aggregation.method` (enum) | `sdm:aggregation.method` (open) | `ecoregion_weighted`, `share`, `composite` stay expressible |
| dossier `sdm:aggregation.of` | `sdm:aggregation.of` | kept: the quantity combined, not the group |
| dossier `sdm:aggregation.n` | `sdm:aggregation.n_taxa` | says what is counted |
| proposal `sdm:aggregation.level`, `.group`, `.n_taxa` | unchanged | |
| proposal `sdm:taxa_href` | an asset with role `taxa` | a file is an asset; no field needed |
| proposal `sdm:value_unit` `species` | recommended value | `sdm:value_unit` is free text |
| dossier `sdm:evaluation.roc` | `evaluation.roc` in the diagnostics bundle | curves are data files, not properties |
| dossier `sdm:response_curves` | `response_curves` in the diagnostics bundle | curves are data files, not properties |
| dossier `sdm:evaluation.metrics[].partition` (enum) | open vocabulary | `validation` and others are in use |
| dossier `sdm:temporal_interval` as any string | closed enum plus `annual` | the one value in use beyond 1.0.0 |
| dossier taxon `group` as string or boolean | string | as in 1.0.0 |

Fields that producers keep in their own namespace because `sdm:` is closed, such as `wallace:review_status`,
stay there: review state is not a property of the model.

## [1.0.0] - 2026-06-24

### Added

- Initial release of the SDM extension: `sdm:response_type`, `sdm:value_unit`, `sdm:value_range`,
  `sdm:method`, `sdm:method_detail`, `sdm:source_authority`, `sdm:derived_from`, `sdm:predictors`,
  `sdm:env_datetime`, `sdm:temporal_interval`, `sdm:climatological`, `sdm:month`, `sdm:season`,
  `sdm:taxon`, `sdm:sql_template`, `sdm:h3_resolution`.
- Examples for static, monthly, and seasonal SDMs plus a dataset Collection.

[Unreleased]: <https://github.com/oceanmetrics/stac-sdm/compare/v1.1.0...HEAD>
[1.1.0]: <https://github.com/oceanmetrics/stac-sdm/compare/v1.0.0...v1.1.0>
[1.0.0]: <https://github.com/oceanmetrics/stac-sdm/releases/tag/v1.0.0>
