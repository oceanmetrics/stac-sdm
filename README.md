# Species Distribution Model (SDM) Extension Specification

- **Title:** Species Distribution Model (SDM)
- **Identifier:** <https://oceanmetrics.io/stac-sdm/v1.1.0/schema.json>
- **Field Name Prefix:** sdm
- **Scope:** Item, Collection
- **Extension Maturity Classification:** Proposal
- **Owner:** @oceanmetrics

This extension describes **species distribution models** (SDMs) — also called range, habitat-suitability,
or density models — as STAC Items and Collections. It captures the biological and modeling semantics that
core STAC and the structural extensions do not: what the predicted value means, how it was modeled, which
taxon or taxa it predicts, which predictors drive it and how well it performs, and the **prediction
interval** (year, season or month) that captures phenology.

The extension is deliberately small. It carries only SDM-specific semantics and delegates everything else to
existing extensions: geometry and CRS to [projection][proj], raster bands to [raster][raster], tabular
columns to [table][table], citations to [scientific][sci], versioning to [version][version], checksums to
[file][file], value-to-label maps to [classification][classification], lineage to [processing][processing],
the temporal/seasonal axis to [datacube][datacube], scenarios and forecasts to [cmip6][cmip6] and
[forecast][forecast], and rendered or alternate delivery to [web-map-links][wml] and
[alternate-assets][alt-assets]. For the full modeling record, attach an [ODMAP or RMMS](#relation-to-rmms-and-odmap)
report rather than copying every field here.

- Examples:
  - [Collection](examples/collection.json): a dataset of single-taxon suitability surfaces
  - [Static Item](examples/item-am-static.json), [monthly Item](examples/item-gm-monthly.json) (data cube) and
    [seasonal Item](examples/item-nc-seasonal.json) (one asset per season)
  - [Item with predictors, evaluation and diagnostics](examples/item-gam-diagnostics.json), with its
    [diagnostics bundle](examples/diagnostics/gam-diagnostics.json)
  - [Multi-taxon richness Item](examples/item-richness-seasonal.json)
  - [Keyed tables: H3 cells and gazetteer places](examples/item-h3-zonal.json)
  - [Polygons as GeoParquet with PMTiles](examples/item-range-polygons.json)
- JSON Schemas: [extension](json-schema/schema.json), [diagnostics bundle](json-schema/diagnostics.json)
- [Conformance fixtures](conformance/README.md)
- [ODMAP crosswalk](docs/odmap-crosswalk.md)
- [Changelog](CHANGELOG.md)

## Identifiers

| Version | Identifier |
| --- | --- |
| 1.1.0 | <https://oceanmetrics.io/stac-sdm/v1.1.0/schema.json> |
| 1.0.0 | <https://marinesensitivity.github.io/stac-sdm/v1.0.0/schema.json> |

A document names exactly the identifier of the version it was written for in `stac_extensions`. The 1.0.0
identifier is historical and stays valid for 1.0.0 documents; its schema is kept in
[json-schema/v1.0.0](json-schema/v1.0.0/schema.json). Version 1.1.0 is additive: a valid 1.0.0 document is a
valid 1.1.0 document once its identifier is updated.

A move of this repository to the [stac-extensions](https://github.com/stac-extensions) GitHub organisation
is planned and has not happened. If it does, later versions may be published under
`stac-extensions.github.io`; the identifiers above stay valid for their versions.

The diagnostics bundle has its own schema, <https://oceanmetrics.io/stac-sdm/v1.1.0/diagnostics.json>, which
validates a JSON file linked from an asset, not a STAC document, so it never appears in `stac_extensions`.

## Fields

These fields can appear in Item `properties`, Collection top-level fields, Collection `summaries`, and
in Item or Collection Asset objects.

| Field Name | Type | Description |
| --- | --- | --- |
| `sdm:response_type` | string | **REQUIRED.** What the per-cell value represents. See [response types](#response-types). |
| `sdm:value_unit` | string | Unit of the value, e.g. `percent`, `animals_km2`, `kg_km2`, `species`, `unitless`. |
| `sdm:value_range` | \[number] | Nominal `[min, max]` domain (use `raster:bands` statistics for observed extrema). |
| `sdm:method` | string | **REQUIRED.** Modeling approach (open vocabulary). See [methods](#methods). |
| `sdm:method_detail` | string | Free-text detail about algorithm settings or the merge rule. |
| `sdm:source_authority` | string | **REQUIRED.** Originating authority/provider (open vocabulary). |
| `sdm:derived_from` | \[string] | For derived/merged products: identifiers of the contributing datasets. |
| `sdm:predictors` | \[[Predictor Object](#predictor-object) \| string] | Environmental predictors used by the model. |
| `sdm:env_datetime` | \[string\|null] | `[start, end]` vintage of the environmental layers (a second time axis). |
| `sdm:temporal_interval` | string | **REQUIRED.** Prediction granularity. See [temporal intervals](#temporal-intervals). |
| `sdm:climatological` | boolean | `true` if the interval is a representative recurring period, not a literal date. |
| `sdm:month` | integer | Month `1`-`12` of the interval (typically per-asset or per-cube-step). |
| `sdm:season` | string | One of `winter`, `spring`, `summer`, `fall` (per-asset or per-cube-step). |
| `sdm:taxon` | [Taxon Object](#taxon-object) | The predicted taxon of a single-taxon surface. |
| `sdm:taxa` | \[[Taxon Object](#taxon-object)] | The taxa behind a [multi-taxon surface](#multi-taxon-surfaces). Not together with `sdm:taxon`. |
| `sdm:aggregation` | [Aggregation Object](#aggregation-object) | How a multi-taxon value was formed from per-taxon surfaces. |
| `sdm:evaluation` | [Evaluation Object](#evaluation-object) | Summary of model evaluation: a few metrics and notes. |
| `sdm:areas` | \[[Area Object](#area-object)] | Areas that limit the model: where background was sampled, where the output is masked. |
| `sdm:reviews` | \[[Review Object](#review-object)] | Expert reviews of the surface: who, when, a rating and a comment. |
| `sdm:sql_template` | string | Optional parameterized query that retrieves the surface from a backing store. |

The four **REQUIRED** fields (`sdm:response_type`, `sdm:method`, `sdm:source_authority`,
`sdm:temporal_interval`) are required on Items and on Collections that carry top-level SDM fields. They are
not required on individual Assets, where any single SDM field is allowed.

The `sdm:` namespace is closed: an `sdm:` key that this specification does not define is invalid. Producers
keep their own fields in their own namespace (for example a curation status as `myapp:curation_status`).

### Asset fields

These fields describe one asset and are meant for Asset objects (Item `assets`, Collection `assets` and
`item_assets`).

| Field Name | Type | Description |
| --- | --- | --- |
| `sdm:uncertainty_type` | string | Statistic held by an asset with role `uncertainty`. See [uncertainty assets](#uncertainty-assets). |
| `sdm:uncertainty_level` | number | Level of an interval bound or a quantile, between `0` and `1`. See [uncertainty assets](#uncertainty-assets). |
| `sdm:of` | string | Key of the asset in the same Item or Collection that this asset qualifies. |
| `sdm:diagnostic` | string | Kind of [diagnostic](#diagnostics) held by an asset with role `diagnostic` (open vocabulary). |
| `sdm:predictor` | string | Name of the predictor a per-predictor diagnostic or a `predictor` asset belongs to. |
| `sdm:report_standard` | string | Reporting standard of an asset with role `report` (open vocabulary): `odmap`, `rmms`. |
| `sdm:spatial_key` | [Spatial Key Object](#spatial-key-object) | For a table with no geometry column: the identifier column. |
| `sdm:value_column` | string | For a table: the column that holds the asset's value. See [value column](#value-column). |
| `sdm:h3_resolution` | integer | **DEPRECATED** in favour of `sdm:spatial_key`. H3 resolution `0`-`15` of the cell-id column. |

### Response types

`sdm:response_type` is one of:

| Value | The per-cell value is |
| --- | --- |
| `occurrence` | observed or predicted presence |
| `range` | inside or outside a range: an expert range, or a thresholded model |
| `suitability` | a relative index of habitat suitability |
| `probability` | a probability of occurrence |
| `density` | a number of individuals per unit area |
| `biomass` | a mass per unit area |
| `mixed` | a merged product combining heterogeneous response types |
| `richness` | a number of taxa (or a ratio of it), formed from per-taxon surfaces; see [multi-taxon surfaces](#multi-taxon-surfaces) |
| `uncertainty` | the spread of a modeled or derived quantity, when that spread is the product itself |

Use `uncertainty` only for a surface that stands alone, such as the summed uncertainty of many per-taxon
models. The uncertainty of an Item's own surface belongs in the same Item as an
[uncertainty asset](#uncertainty-assets). Survey effort and sightings are not response types: attach them as
assets with the roles `effort` and `observations`.

### Methods

`sdm:method` is an open-vocabulary string. Seed values: `env_envelope` (e.g. AquaMaps),
`expert_range_polygon` (e.g. IUCN, BirdLife, FWS ranges), `critical_habitat` (regulatory designations),
`core_area`, `density_surface_model` (e.g. line-transect GAMs), `occupancy_model`, `gam`, `maxent`,
`derived_merge`.

### Temporal intervals

`sdm:temporal_interval` is the length of the period that one surface represents. It is one of:

| Value | One surface represents |
| --- | --- |
| `static` | no particular period: the surface has no temporal resolution |
| `annual` | a whole year: one calendar year of a yearly series, or the year-round aggregate of a seasonal or monthly cycle |
| `seasonal` | a season; label the step with `sdm:season` |
| `monthly` | a month; label the step with `sdm:month` |

`sdm:climatological` tells the two readings of `annual` apart, as it does for seasons and months: `false`
for a literal year (the 2019 surface of a yearly series), `true` for a representative year (the mean of
twelve climatological months). Use `static`, not `annual`, for a surface that makes no statement about time
within or between years, such as an expert range or an environmental envelope.

An Item states its finest interval. An asset that differs states its own, for example a year-round mean
asset (`"sdm:temporal_interval": "annual"`) beside twelve monthly assets.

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

### Multi-taxon surfaces

A surface derived from many per-taxon models, such as species richness, has no single taxon. Describe it
with `sdm:taxa` and `sdm:aggregation` instead of `sdm:taxon`; the two taxon fields are mutually exclusive on
one node. See [examples/item-richness-seasonal.json](examples/item-richness-seasonal.json).

`sdm:taxa` is an array of [Taxon Objects](#taxon-object), one per contributing taxon. When it lists every
taxon, its length SHOULD equal `sdm:aggregation.n_taxa`. For a list too long to inline, omit `sdm:taxa`,
give `n_taxa`, and attach the list as a table asset with role `taxa` whose columns are named after the
Taxon Object fields.

#### Aggregation Object

| Field Name | Type | Description |
| --- | --- | --- |
| `method` | string | **REQUIRED.** How the per-taxon surfaces were combined (open vocabulary). |
| `of` | string | The per-taxon quantity that was combined, preferably a [response type](#response-types), e.g. `probability`. |
| `level` | string | Taxonomic or thematic level that defines the set (open vocabulary). |
| `group` | string | Name of the set at that level, e.g. `shark`, `Cetacea`, `VU`. |
| `n_taxa` | integer | Number of taxa combined. |

Recommended values for `method`: `sum`, `mean`, `max`, `min`, `weighted_sum`, `weighted_mean`; describe
weights in `sdm:method_detail`. Recommended values for `level`: `all`, `group` (the Taxon Object `group`),
a taxonomic rank (`class`, `order`, `family`, `genus`), or `redlist`. `of` separates products that share a
method: a sum of probabilities and a sum of thresholded ranges are both richness, and differ.

### Predictor Object

Each entry of `sdm:predictors` is a Predictor Object, or a plain string. A string is the 1.0.0 form and
means the same as an object with only `name`.

| Field Name | Type | Description |
| --- | --- | --- |
| `name` | string | **REQUIRED.** Short name, unique within `sdm:predictors`. |
| `title` | string | Human-readable name. |
| `description` | string | Free-text detail, such as source and processing. |
| `unit` | string | Unit of the predictor values. |
| `temporal` | string | One of `static`, `climatology`, `dynamic`. |
| `depth` | number\|string | Depth in metres below the surface, or a named level such as `surface`, `bottom`, `mean`. |
| `importance` | object | Overall importance in the model: `value` (number, **REQUIRED**) and `metric` (string). |
| `asset` | string | Key of an asset in this Item or Collection that holds the predictor surface. |
| `href` | string | Link to an external STAC Item or Collection, or a file, that holds the predictor surface. |
| `variable` | string | Variable name (e.g. a `cube:variables` key) when the source is a data cube. |

`temporal` says how the predictor relates to time: `static` never changes (bathymetry), `climatology` is a
recurring long-term mean (a mean February), `dynamic` is contemporaneous with the prediction. Recommended
values for `importance.metric`: `permutation`, `contribution`, `deviance_explained`, `gain`, `shap`.

`asset`, `href` and `variable` let a client read the predictor value at a location:

- a `static` predictor has one layer;
- a `climatology` predictor is read at the step that matches the prediction's `sdm:month` or `sdm:season`;
- a `dynamic` predictor is read at the time of the prediction step, within `sdm:env_datetime`;
- in a data cube, `variable` selects the variable, the temporal dimension is resolved as above, and a
  numeric `depth` selects the value of the vertical dimension.

With the values in hand, a viewer can list the predictors, rank them by `importance`, and mark a clicked
cell's value on each predictor's response curve from the [diagnostics bundle](#diagnostics-as-data), in the
manner of the "explain" tool of the Maxent desktop program. See
[examples/item-gam-diagnostics.json](examples/item-gam-diagnostics.json).

### Evaluation Object

`sdm:evaluation` is a summary for catalog search and for a headline in a viewer. It holds `metrics`,
`notes`, or both. Curves do not go here: put them in a [diagnostics bundle](#diagnostics-as-data).

| Field Name | Type | Description |
| --- | --- | --- |
| `metrics` | \[Metric Object] | Named evaluation metrics. |
| `notes` | string | Free text on the evaluation, including expert judgement and known limits. |

A Metric Object has:

| Field Name | Type | Description |
| --- | --- | --- |
| `name` | string | **REQUIRED.** Metric name (open vocabulary). |
| `value` | number | **REQUIRED.** Its value. |
| `partition` | string | Data the metric was computed on (open vocabulary). |
| `threshold` | number | Threshold on the predicted value used for a threshold-dependent metric. |

Recommended lower-case values for `name`: `auc`, `tss`, `boyce`, `kappa`, `sensitivity`, `specificity`,
`rmse`, `deviance_explained`. Recommended values for `partition`: `train`, `validation`, `test`, `cv`. It is
RECOMMENDED to give `partition` for every metric and to report at least one metric from data the model was
not fitted to.

### Area Object

A model is rarely fitted or shown over the whole bounding box. `sdm:areas` lists the areas that limited it,
so that a reader does not take "no value here" for "not suitable here", and so that two models of one taxon
can be compared knowing where each one was allowed to predict.

| Field Name | Type | Description |
| --- | --- | --- |
| `roles` | \[string] | **REQUIRED.** What the area was used for (open vocabulary). |
| `title` | string | Name of the area or of the set of areas. |
| `description` | string | How the area was chosen or made. |
| `scheme` | string | The set of areas it comes from (open vocabulary). |
| `gazetteer` | string | URL of the gazetteer in which `ids` resolve to geometries. |
| `ids` | \[string \| integer] | Identifiers of the areas within the gazetteer. |
| `asset` | string | Key of an asset in the same Item or Collection, with role `area`, that holds the geometry. |
| `href` | string | URL of the geometry, or of the dataset it was taken from. |
| `citation` | string | Reference for the set of areas, with its DOI where there is one. |

Recommended values for `roles`:

- `background`: background or pseudo-absence points were drawn inside the area, so it is also the area the
  model was calibrated on.
- `mask`: the predicted surface is kept only inside the area; cells outside hold no data.

One area can have both roles. Recommended values for `scheme`: `marine_realms` (the biogeographic realms of
Costello et al. 2017, <https://doi.org/10.1038/s41467-017-01121-2>), `fao_areas` (FAO major fishing areas),
`iucn_range` (an IUCN Red List range map), `worms_distribution` (the documented distributions of the World
Register of Marine Species), `eez`, `lme`, `meow`, and for areas computed from the records themselves
`buffer` and `convex_hull` (give the distance or the rule in `description`).

It is RECOMMENDED to give the geometry in a form a client can fetch: `gazetteer` with `ids` when the areas
are entries of a gazetteer (for example `https://oceanmetrics.io/places`, or Marine Regions with its MRGID
numbers), otherwise `asset` or `href`. Prefer `gazetteer` and `ids`: the same identifiers then mean the same
polygons in every catalog, and a client can find every model that was limited to one place.

```json
"sdm:areas": [
  {
    "roles": ["background", "mask"],
    "title": "Marine realms that hold at least one record",
    "scheme": "marine_realms",
    "gazetteer": "https://example.org/places",
    "ids": ["marine_realms:3", "marine_realms:11"],
    "citation": "Costello et al. (2017). Nature Communications 8, 1057. https://doi.org/10.1038/s41467-017-01121-2"
  }
]
```

### Review Object

`sdm:reviews` records that people who know the taxon or the region looked at the surface. It is a judgement
on whether the map is believable, next to the statistics in `sdm:evaluation`. A catalog's own curation
status is a different thing and stays in the catalog's namespace.

| Field Name | Type | Description |
| --- | --- | --- |
| `reviewer` | Reviewer Object | **REQUIRED.** Who reviewed. |
| `date` | string | **REQUIRED.** Day of the review as `YYYY-MM-DD`, or an RFC 3339 date-time. |
| `rating` | integer | Stars from `1` to `5`. |
| `comment` | string | What the reviewer found: where the surface is right, where it is wrong. |
| `version` | string | The `version` of the Item that was reviewed ([version][version] extension). |

`rating` runs from `1`, the surface does not match what the reviewer knows of the distribution, to `5`, it
matches it. A review with neither `rating` nor `comment` only states that the surface was looked at. A
review does not carry over to a new run of the model: give `version`, and a client SHOULD show a review of
an earlier version as such.

A Reviewer Object holds `name`, `id`, `affiliation`, or any of them:

| Field Name | Type | Description |
| --- | --- | --- |
| `name` | string | Name as the reviewer wants it shown. |
| `id` | string | Persistent identifier of the reviewer, as an `http(s)` URL. |
| `affiliation` | string | Organisation of the reviewer. |

A STAC document is public, so a review MUST NOT hold an email address, a telephone number or any other
contact detail, and the schema rejects an `@` in all three fields. Identify the reviewer by `id` instead: an
ORCID iD (`https://orcid.org/0000-0002-1825-0097`), an OceanExpert profile
(`https://oceanexpert.org/expert/12345`), or a URL issued by the publisher. The publisher keeps the contact
details it collected with the review outside the catalog and reaches the reviewer through that identifier;
a reviewer who wants to be found publishes their own contact on their ORCID or OceanExpert profile. A
reviewer who does not want to be named is recorded by a publisher-issued `id` alone.

```json
"sdm:reviews": [
  {
    "reviewer": {"name": "Josiah Carberry", "id": "https://orcid.org/0000-0002-1825-0097"},
    "date": "2026-11-20",
    "rating": 4,
    "comment": "Core range is right. Suitability off West Africa is not supported by records.",
    "version": "7"
  }
]
```

## Assets

### Asset roles

Roles are core STAC, so the schema does not constrain them. Using the roles below lets a client find each
part of a model without knowing the producer.

| Role | The asset holds |
| --- | --- |
| `data` | the prediction surface |
| `uncertainty` | the uncertainty of a `data` asset; see [uncertainty assets](#uncertainty-assets) |
| `observations` | the occurrence records or sightings used to fit or test the model |
| `effort` | the survey effort, such as transect or haul tracks |
| `predictor` | a predictor surface; give `sdm:predictor` |
| `model` | the serialised model object |
| `code` | the code that fits the model or writes the surface |
| `diagnostic` | a model diagnostic; give `sdm:diagnostic`; see [diagnostics](#diagnostics) |
| `report` | a reporting-standard record; give `sdm:report_standard`; see [reports](#relation-to-rmms-and-odmap) |
| `taxa` | the table of taxa behind a [multi-taxon surface](#multi-taxon-surfaces) |
| `area` | the polygons of an area named by `asset` in [`sdm:areas`](#area-object) |

The standard roles `thumbnail`, `overview`, `visual` and `metadata` keep their core meaning. A client finds
the prediction surface by the role `data`, so do not give that role to observations, effort or predictors.
A display rendition can carry a second role, for example `["effort", "visual"]`.

### Uncertainty assets

An asset with role `uncertainty` holds a statistic of the uncertainty of a prediction surface, named by
`sdm:uncertainty_type`:

| Value | Statistic |
| --- | --- |
| `se` | standard error |
| `sd` | standard deviation |
| `cv` | coefficient of variation |
| `ci_lower` | lower bound of a confidence or credible interval |
| `ci_upper` | upper bound of a confidence or credible interval |
| `quantile` | a quantile of the predictive distribution |
| `range` | width of the range across models, runs or scenarios |

`sdm:uncertainty_level` states the level of an interval bound or a quantile as a proportion, greater than
`0` and less than `1`:

| `sdm:uncertainty_type` | `sdm:uncertainty_level` is | Example |
| --- | --- | --- |
| `ci_lower`, `ci_upper` | the confidence or credible level of the interval the bound belongs to | `0.95` for a 95% interval |
| `quantile` | the probability of the quantile | `0.05` for the 5th percentile |

It is RECOMMENDED on every asset of these three types and does not apply to `se`, `sd`, `cv` or `range`. A
`ci_lower` and a `ci_upper` asset that qualify the same data asset at the same level are the two bounds of
one interval. Say in the asset `description` whether an interval is a confidence or a credible interval.
The schema checks only that the level is a number in range, not which type it accompanies.

An uncertainty asset pairs with its data asset by these rules, in order:

1. Both are in the same Item (or the same Collection).
2. If `sdm:of` is present, it is the key of the data asset.
3. Otherwise, if the Item has one `data` asset, that is the one.
4. Otherwise, the data asset with the same `sdm:month` or `sdm:season`.

Give `sdm:of` whenever an Item has more than one `data` asset. Asset keys are unique within an Item and
survive mirroring, which is why the pairing uses them and not hrefs.

Two assets may therefore share an `href`. When one table holds the value and its uncertainty as columns,
list the file once per column: a `data` asset and an `uncertainty` asset with the same `href`, each naming
its column in [`sdm:value_column`](#value-column), the uncertainty asset with `sdm:uncertainty_type` and
`sdm:of` as for a separate file. The rules above then apply unchanged. See
[examples/item-h3-zonal.json](examples/item-h3-zonal.json), where a mean and the two bounds of its interval
are three columns of one file.

When one raster file holds the value and its uncertainty as bands, list both roles on that asset and
describe the bands with `raster:bands`. A table asset that lists both roles and describes its columns only
in `table:columns` stays valid, but a client cannot tell from it which column is which.

### Diagnostics

Model diagnostics are ancillary documentation: response curves (term plots) per predictor, overall variable
importance, a ROC curve, and whatever else the method offers. The extension does not prescribe methods. It
gives diagnostics a place and a name so that a client can show them, in two tiers that can be combined.

#### Diagnostics as figures

Any figure is an asset with role `diagnostic` and an `sdm:diagnostic` value saying what it shows.
`sdm:diagnostic` is an open vocabulary; the recommended values are:

| Value | The asset shows |
| --- | --- |
| `response_curve` | the response to one predictor; give `sdm:predictor` |
| `variable_importance` | the overall importance of the predictors |
| `roc` | a receiver operating characteristic curve |
| `precision_recall` | a precision-recall curve |
| `calibration` | predicted against observed frequency |
| `residuals` | residuals, in space or against fitted values |
| `spatial_cv` | the layout or results of a spatial cross-validation |
| `bundle` | several diagnostics as data; see [diagnostics as data](#diagnostics-as-data) |

Use the media types `image/png`, `image/svg+xml`, `application/pdf` or `text/html`. A figure for one
predictor carries `sdm:predictor` with the predictor's `name`.

#### Diagnostics as data

A diagnostics bundle is one JSON file that holds the numbers behind the figures, so a viewer can draw them
in its own style and add to them, such as marking a clicked cell's value on a response curve. Link it as an
asset with role `diagnostic`, `"sdm:diagnostic": "bundle"` and type `application/json`. The file is
validated by its own schema, [json-schema/diagnostics.json](json-schema/diagnostics.json); see
[examples/diagnostics/gam-diagnostics.json](examples/diagnostics/gam-diagnostics.json).

| Field Name | Type | Description |
| --- | --- | --- |
| `response_curves` | \[object] | Per predictor: `predictor`, `x`, `y` (**REQUIRED**), `unit`, `type`, `lower`, `upper`, `density`. |
| `variable_importance` | \[object] | Per predictor: `predictor`, `value` (**REQUIRED**), `sd`, `metric`. |
| `evaluation` | object | `metrics` (as in `sdm:evaluation`), `roc`, `precision_recall`, `calibration`. |

At least one of the three is required; other keys pass through, so a producer can add diagnostics of its
own.

- A response curve's `type` is one of `marginal` (other predictors held at a reference value), `partial`
  (partial dependence, averaged over the other predictors), `ale` (accumulated local effects) or `smooth`
  (a fitted additive term). `x` holds numbers, or category labels for a categorical predictor. `lower` and
  `upper` bound an interval around `y`; `density` is the share of training records at each `x`, for a rug.
- `predictor` matches the `name` of a [Predictor Object](#predictor-object).
- `roc` has `fpr` and `tpr` (**REQUIRED**), and optionally `thresholds`, `auc`, `partition`.
- `precision_recall` has `recall` and `precision` (**REQUIRED**), and optionally `thresholds`, `auc`,
  `partition`.
- `calibration` has `predicted` and `observed` (**REQUIRED**), and optionally `n`, `partition`.
- The arrays of one curve MUST have equal length. JSON Schema cannot express this, so a reader checks it.

It is RECOMMENDED to provide a response curve for every predictor, the variable importance, and one
evaluation curve computed on data the model was not fitted to, and to say which `partition` that was.

## Temporal and phenology encoding

Many SDMs predict separately for each month or season to capture phenology (migration, breeding,
residency). This extension encodes the prediction interval three complementary ways:

1. **`sdm:temporal_interval`** declares the granularity (`static`, `annual`, `seasonal`, `monthly`) on every
   node. See [temporal intervals](#temporal-intervals).
2. **`sdm:climatological`** flags that an interval is a *representative recurring* period — for example a
   long-term-average February — rather than a literal calendar instant. This matters because core STAC
   `datetime` implies an instant; a climatological surface does not.
3. **`sdm:month` / `sdm:season`** label an individual step, typically on a per-season Asset or alongside a
   value enumerated in a [datacube][datacube] dimension.

For multi-interval products, enumerate the steps in a `cube:dimensions` temporal dimension (months, years)
or an additional categorical dimension (seasons) from the datacube extension. See
[examples/item-gm-monthly.json](examples/item-gm-monthly.json) for a 12-month surface and
[examples/item-nc-seasonal.json](examples/item-nc-seasonal.json) for a four-season surface.

Core STAC `start_datetime` and `end_datetime` carry the **observation window**, while `sdm:env_datetime`
carries the distinct **environmental-layer vintage** used for prediction. A compact recurring-series summary
may also be provided with the time-series extension's `ts:period` (e.g. `R12/2019-01-01/P1M`) where that
extension's schema is available.

## Scenarios, forecasts and depth

These need no `sdm:` fields. Use the extensions that already describe them:

- **Climate scenarios:** a surface projected under a climate model run carries the [cmip6][cmip6] fields of
  that run (such as `cmip6:experiment_id`, `cmip6:source_id`, `cmip6:variant_label`), and `sdm:env_datetime`
  gives the projected period. Publish one Item per scenario, or one data cube with a scenario dimension.
- **Forecasts:** a surface predicted ahead of time carries the [forecast][forecast] fields
  (`forecast:reference_datetime`, `forecast:horizon`).
- **Depth:** a surface predicted at several depths enumerates them in a vertical `cube:dimensions`
  dimension of the [datacube][datacube] extension. The depth of a predictor is the Predictor Object's
  `depth`.

## Representations

The SDM semantics live in `properties`, so the same `sdm:` block describes a surface whatever its storage.
Choose the storage by what the cells are:

| The surface is | Analysis asset | Display | Described by |
| --- | --- | --- | --- |
| a raster grid | Cloud-Optimized GeoTIFF | the same file, or a tile service | [raster][raster], [projection][proj] |
| custom polygons | GeoParquet, geometry in EPSG:4326 | PMTiles | [table][table], [web-map-links][wml] |
| cells or places with known geometry | Parquet keyed by identifier, no geometry | geometry computed or joined | [table][table], `sdm:spatial_key` |

- **Raster.** One Cloud-Optimized GeoTIFF serves analysis and display. Describe it with `raster:bands`.
- **Custom polygons.** Publish the full-resolution polygons as GeoParquet with an EPSG:4326 geometry column
  (named in `table:primary_geometry`) as the `data` asset, plus a PMTiles file for display. Tie the two
  together with a [web-map-links][wml] link, `rel` `pmtiles`, on the same Item. Name the column that holds
  the value with `sdm:value_column`. See [examples/item-range-polygons.json](examples/item-range-polygons.json).
- **Keyed cells.** When the geometry of each cell already exists elsewhere — an H3 cell, whose shape follows
  from its identifier, or a place in a gazetteer, such as a marine sanctuary — publish plain Parquet keyed by
  the identifier, with no geometry column, and name the key with `sdm:spatial_key` and the value with
  `sdm:value_column`. See [examples/item-h3-zonal.json](examples/item-h3-zonal.json).

### Spatial Key Object

| Field Name | Type | Description |
| --- | --- | --- |
| `column` | string | **REQUIRED.** Name of the identifier column. |
| `scheme` | string | Identifier scheme (open vocabulary). |
| `resolution` | integer | For a discrete global grid: the resolution of the identifiers. |
| `href` | string | Where the geometries live, when they cannot be computed from the identifier. |

Recommended values for `scheme`: `h3` and `s2` (discrete global grids: give `resolution`), `places`
(identifiers of a gazetteer: give `href`), `grid` (cell identifiers of any other fixed grid, such as a
provider's hexagons or the cell index of a reference raster: give `href`). The source at `href` SHOULD
expose the identifier under the same name as `column`.

The [dggs][dggs] extension describes a discrete global grid with `dggs:dggrs` and `dggs:refinement_level`.
It is a proposal without a released schema, it does not name the column that holds the identifiers of a
table, and it does not cover identifiers that are not a grid, so `sdm:spatial_key` covers both cases. A
document that also uses `dggs` MUST keep the two in agreement: `scheme` `h3` is `dggs:dggrs` `H3`, and
`resolution` is `dggs:refinement_level`.

`sdm:h3_resolution` from 1.0.0 is deprecated; write
`"sdm:spatial_key": {"column": "h3", "scheme": "h3", "resolution": 7}` instead.

### Value column

`sdm:value_column` names the one column of a table asset that holds the value the asset stands for: the
modelled value of a `data` asset, or the statistic of an `uncertainty` asset. It applies to a table with a
geometry column and to a table keyed by `sdm:spatial_key` alike. It does not apply to a raster, whose bands
`raster:bands` describes.

The [table][table] extension describes every column in `table:columns` (`name`, `type`, `description`) and
names the geometry column in `table:primary_geometry`, but it has no field or column property that marks
the value column, so a client cannot find it without this field. It is RECOMMENDED on every table asset
with the role `data` or `uncertainty`. When the asset has `table:columns`, the name SHOULD be that of one
of its columns.

A table with several value columns is listed as several assets with the same `href` and a different
`sdm:value_column` each, such as a mean and its uncertainty; see [uncertainty assets](#uncertainty-assets).

## Static and dynamic delivery

An SDM surface can be both a static cloud-native file and a live query. List the static file as a `data`
Asset; advertise a live dynamic-tile service as a [web-map-links][wml] link (`xyz`, `tilejson`); and, when
the same data is reachable a second way (e.g. a live database query), describe that route with
[alternate-assets][alt-assets] and an optional `sdm:sql_template`. Placeholders in those URLs are filled
from the datacube interval values, so one node serves every month or season. See
[examples/item-gm-monthly.json](examples/item-gm-monthly.json).

## Publishing and federation

Catalogs of SDMs are harvested into other catalogs. No `sdm:` field is needed for that; these practices
keep a copy traceable to its original:

- Give every asset a `file:checksum` (and `file:size`) from the [file][file] extension, so a copy can be
  verified.
- Use the [version][version] extension: `version` on every Item and Collection, `deprecated: true` on a
  superseded one, and the `latest-version`, `predecessor-version` and `successor-version` links.
- A harvested copy keeps the `id` and adds a `canonical` link to the Item in its producer's catalog, and a
  `via` link to the source it was built from.
- `sdm:source_authority` stays the originating authority. The harvesting catalog lists itself in `providers`
  with the role `host`.

## Relation to RMMS and ODMAP

Two community standards describe the full modeling process: ODMAP (Overview, Data, Model, Assessment,
Prediction; Zurell et al. 2020, *Ecography* 43(9), 1261-1277, <https://doi.org/10.1111/ecog.04960>), a
written protocol, and the Range Modeling Metadata Standards (RMMS; Merow et al. 2019, *Global Ecology and
Biogeography* 28(12), 1912-1924, <https://doi.org/10.1111/geb.12993>), a data dictionary. This extension is
intentionally a thin, queryable subset of both for catalog discovery.

Attach the full record as an asset with role `report` and name its standard in `sdm:report_standard`
(`odmap` or `rmms`; the vocabulary is open). A `describedby` link to the same record remains valid.

The [ODMAP crosswalk](docs/odmap-crosswalk.md) maps every ODMAP element to `sdm:` fields, to STAC core and
other extensions, and to RMMS. The `sdm:` fields relate to RMMS as follows:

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
| `sdm:taxon`, `sdm:taxa` | taxon block |
| `sdm:evaluation` | assessment statistics |
| `sdm:areas` | study extent, background selection |
| `sdm:reviews` | expert judgement |
| `sdm:uncertainty_type`, `sdm:uncertainty_level` | prediction uncertainty |

## Deferred to a later version

Known gaps that 1.1.0 leaves open:

- Finer prediction intervals: `weekly` and `daily` values of `sdm:temporal_interval`.
- Dates outside the years 0001-9999 in `sdm:env_datetime`, which RFC 3339 strings cannot write.
- A cell-numbering convention for `sdm:spatial_key` with `scheme` `grid`, so that an identifier means the
  same cell to every reader without a lookup at `href`.
- Per-objective applicability in the [ODMAP crosswalk](docs/odmap-crosswalk.md): which elements ODMAP asks
  for under each model objective (inference, prediction, projection).

## Conformance

[conformance/](conformance/README.md) holds small valid and invalid documents with a manifest of the
expected verdicts. Implementations in any language can run them to check that they accept and reject the
same documents as the JSON Schemas here.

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
[file]: https://github.com/stac-extensions/file
[classification]: https://github.com/stac-extensions/classification
[processing]: https://github.com/stac-extensions/processing
[datacube]: https://github.com/stac-extensions/datacube
[cmip6]: https://github.com/stac-extensions/cmip6
[forecast]: https://github.com/stac-extensions/forecast
[dggs]: https://github.com/stac-extensions/dggs
[wml]: https://github.com/stac-extensions/web-map-links
[alt-assets]: https://github.com/stac-extensions/alternate-assets
