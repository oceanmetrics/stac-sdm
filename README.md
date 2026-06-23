# Species Distribution Model (SDM) Extension Specification

- **Title:** Species Distribution Model (SDM)
- **Identifier:** <https://marinesensitivity.github.io/stac-sdm/v1.0.0/schema.json>
- **Field Name Prefix:** sdm
- **Scope:** Item, Collection
- **Extension Maturity Classification:** Proposal
- **Owner:** @MarineSensitivity

This extension describes **species distribution models** (SDMs) — also called range, habitat-suitability,
or density models — as STAC Items and Collections. It captures the biological and modeling semantics that
core STAC and the structural extensions do not: what the predicted value means, how it was modeled, which
taxon it predicts, and the **prediction interval** (month or season) that captures phenology.

The extension is deliberately small. It carries only SDM-specific semantics and delegates everything else to
existing extensions: geometry and CRS to [projection][proj], raster bands to [raster][raster], tabular
columns to [table][table], citations to [scientific][sci], versioning to [version][version], value-to-label
maps to [classification][classification], lineage to [processing][processing], the temporal/seasonal axis to
[datacube][datacube], and rendered or alternate delivery to [web-map-links][wml] and
[alternate-assets][alt-assets]. For the full modeling record, link an external
[RMMS](#relation-to-rmms) document with a `describedby` link rather than copying every field here.

## Fields

These fields can appear in Item `properties`, Collection top-level fields, Collection `summaries`, and
in Item or Collection Asset objects.

| Field Name | Type | Description |
| --- | --- | --- |
| `sdm:response_type` | string | **REQUIRED.** What the per-cell value represents. See [response types](#response-types). |
| `sdm:value_unit` | string | Unit of the value, e.g. `percent`, `animals_km2`, `kg_km2`, `unitless`. |
| `sdm:value_range` | \[number] | Nominal `[min, max]` domain (use `raster:bands` statistics for observed extrema). |
| `sdm:method` | string | **REQUIRED.** Modeling approach (open vocabulary). See [methods](#methods). |
| `sdm:method_detail` | string | Free-text detail about algorithm settings or the merge rule. |
| `sdm:source_authority` | string | **REQUIRED.** Originating authority/provider (open vocabulary). |
| `sdm:derived_from` | \[string] | For derived/merged products: identifiers of the contributing datasets. |
| `sdm:predictors` | \[string] | Environmental predictor variables used by the model. |
| `sdm:env_datetime` | \[string\|null] | `[start, end]` vintage of the environmental layers (a second time axis). |
| `sdm:temporal_interval` | string | **REQUIRED.** Prediction granularity: `static`, `monthly`, or `seasonal`. |
| `sdm:climatological` | boolean | `true` if the interval is a representative recurring period, not a literal date. |
| `sdm:month` | integer | Month `1`-`12` of the interval (typically per-asset or per-cube-step). |
| `sdm:season` | string | One of `winter`, `spring`, `summer`, `fall` (per-asset or per-cube-step). |
| `sdm:taxon` | Taxon Object | The predicted taxon. See [Taxon Object](#taxon-object). |
| `sdm:sql_template` | string | Optional parameterized query that retrieves the surface from a backing store. |
| `sdm:h3_resolution` | integer | For H3-indexed assets, the H3 resolution `0`-`15` of the cell-id column. |

The four **REQUIRED** fields (`sdm:response_type`, `sdm:method`, `sdm:source_authority`,
`sdm:temporal_interval`) are required on Items and on Collections that carry top-level SDM fields. They are
not required on individual Assets, where any single SDM field is allowed.

### Response types

`sdm:response_type` is one of: `occurrence`, `range`, `suitability`, `probability`, `density`, `biomass`,
`mixed`. Use `mixed` only for merged products combining heterogeneous response types.

### Methods

`sdm:method` is an open-vocabulary string. Seed values: `env_envelope` (e.g. AquaMaps),
`expert_range_polygon` (e.g. IUCN, BirdLife, FWS ranges), `critical_habitat` (regulatory designations),
`core_area`, `density_surface_model` (e.g. line-transect GAMs), `derived_merge`.

### Taxon Object

The `sdm:taxon` object identifies the modeled taxon. Required at taxon-scoped nodes; on multi-taxon
Collections, omit it and summarize taxa in `summaries` instead.

| Field Name | Type | Description |
| --- | --- | --- |
| `scientific_name` | string | **REQUIRED.** Accepted scientific name. |
| `common_name` | string | Common name. |
| `authorities` | object | Identifiers keyed by authority: `worms`, `gbif`, `itis`, `iucn`, `botw`. |
| `group` | string | Coarse group, e.g. `fish`, `bird`, `mammal`, `reptile`, `invertebrate`. |
| `redlist_code` | string | IUCN Red List code: `EX`, `EW`, `CR`, `EN`, `VU`, `NT`, `LC`, `DD`, `NE`. |

## Temporal and phenology encoding

Many SDMs predict separately for each month or season to capture phenology (migration, breeding,
residency). This extension encodes the prediction interval three complementary ways:

1. **`sdm:temporal_interval`** declares the granularity (`static`, `monthly`, `seasonal`) on every node.
2. **`sdm:climatological`** flags that an interval is a *representative recurring* period — for example a
   long-term-average February — rather than a literal calendar instant. This matters because core STAC
   `datetime` implies an instant; a climatological surface does not.
3. **`sdm:month` / `sdm:season`** label an individual step, typically on a per-season Asset or alongside a
   value enumerated in a [datacube][datacube] dimension.

For multi-interval products, enumerate the steps in a `cube:dimensions` temporal dimension (months) or an
additional categorical dimension (seasons) from the datacube extension. See
[examples/item-gm-monthly.json](examples/item-gm-monthly.json) for a 12-month surface and
[examples/item-nc-seasonal.json](examples/item-nc-seasonal.json) for a four-season surface.

Core STAC `start_datetime` and `end_datetime` carry the **observation window**, while `sdm:env_datetime`
carries the distinct **environmental-layer vintage** used for prediction. A compact recurring-series summary
may also be provided with the time-series extension's `ts:period` (e.g. `R12/2019-01-01/P1M`) where that
extension's schema is available.

## Representation-agnostic assets

The SDM semantics live in `properties`, so the same `sdm:` block describes a surface stored as a raster, a
vector table, or a hexagon grid — only the Asset's media type and structural extension change:

- **Raster** Cloud-Optimized GeoTIFF: described with [raster][raster] `raster:bands`.
- **Vector** GeoParquet, GeoPackage, or vector tiles: described with [table][table] `table:columns`.
- **Hexagon** (H3) Parquet: described with `table:columns` naming the H3 index column plus one
  `sdm:h3_resolution`. There is no ratified STAC DGGS extension, so resolution is carried here.

## Static and dynamic delivery

An SDM surface can be both a static cloud-native file and a live query. List the static file as a `data`
Asset; advertise a live dynamic-tile service as a [web-map-links][wml] link (`xyz`, `tilejson`); and, when
the same data is reachable a second way (e.g. a live database query), describe that route with
[alternate-assets][alt-assets] and an optional `sdm:sql_template`. Placeholders in those URLs are filled
from the datacube interval values, so one node serves every month or season. See
[examples/item-gm-monthly.json](examples/item-gm-monthly.json).

## Relation to RMMS

The Range Modeling Metadata Standards (RMMS; Merow et al. 2019, *Global Ecology and Biogeography* 28(12),
1912-1924, <https://doi.org/10.1111/geb.12993>) provide a deep data dictionary for the full modeling
process. This extension is intentionally a thin, queryable subset for catalog discovery and links to a
full RMMS record for detail.

| `sdm:` field | RMMS concept |
| --- | --- |
| `sdm:response_type` | model output / prediction type |
| `sdm:value_unit` | prediction units |
| `sdm:method` | algorithm |
| `sdm:method_detail` | algorithm settings |
| `sdm:source_authority` | data source / authority |
| `sdm:derived_from` | provenance / lineage |
| `sdm:predictors` | predictor variables |
| `sdm:env_datetime` | environmental data temporal extent |
| `sdm:taxon` | taxon block |

## Contributing

All contributions are subject to the
[STAC Specification Code of Conduct](https://github.com/radiantearth/stac-spec/blob/master/CODE_OF_CONDUCT.md).

To run the validation and markdown checks locally:

```bash
npm install
npm test
```

[proj]: https://github.com/stac-extensions/projection
[raster]: https://github.com/stac-extensions/raster
[table]: https://github.com/stac-extensions/table
[sci]: https://github.com/stac-extensions/scientific
[version]: https://github.com/stac-extensions/version
[classification]: https://github.com/stac-extensions/classification
[processing]: https://github.com/stac-extensions/processing
[datacube]: https://github.com/stac-extensions/datacube
[wml]: https://github.com/stac-extensions/web-map-links
[alt-assets]: https://github.com/stac-extensions/alternate-assets
