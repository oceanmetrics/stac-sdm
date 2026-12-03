# ODMAP crosswalk

How the elements of the ODMAP protocol map to this extension, to STAC core and other STAC extensions, and to
RMMS. ODMAP (Overview, Data, Model, Assessment, Prediction) is the reporting protocol for species
distribution models of Zurell et al. (2020), *Ecography* 43(9), 1261-1277, <https://doi.org/10.1111/ecog.04960>.

The extension is a thin, queryable subset for catalog discovery; ODMAP is a full written protocol. The
crosswalk therefore serves two readers:

- a **producer** who has filled in an ODMAP protocol can see which answers also belong in STAC fields, and
  attaches the protocol itself as an asset with role `report` and `sdm:report_standard: "odmap"`;
- a **catalog client** can see which parts of an ODMAP protocol it can prefill or check from the STAC
  metadata alone.

## Citation and attribution

Zurell, D., Franklin, J., König, C., et al. (2020). A standard protocol for reporting species distribution
models. *Ecography* 43(9), 1261-1277. <https://doi.org/10.1111/ecog.04960>

The element names here follow the ODMAP protocol. The crosswalk does not reproduce the dictionary file of
the ODMAP application, which is licensed under GPL-3: it refers to that file's element identifiers, and
gives beside each one the element's name, whether it is optional, and the RMMS field the dictionary pairs
with it.

## How to read it

- **Element** and **ID** are taken unchanged from the ODMAP v1.0 dictionary of the ODMAP application
  (`www/odmap_dict.csv` in <https://github.com/UP-macroecology/ODMAP>, retrieved 2026-12-02; 84 elements).
  An element marked *(optional)* is optional in ODMAP.
- **Match** is `direct` when a field carries the element in a structured form, `partial` when a field carries
  part of it or only free text, and `none` when the element lives only in the attached report.
  Of the 84 elements, 28 are `direct`, 36 `partial` and 20 `none`.
- **`sdm:`** lists fields of this extension; **STAC** lists core fields, fields of other extensions, asset
  roles and link relations.
- **RMMS** is the RMMS field (and entities) that the ODMAP dictionary itself pairs with the element, copied
  as written there; it is empty where the dictionary gives none. See also
  [Relation to RMMS and ODMAP](../README.md#relation-to-rmms-and-odmap).

The same table is in [odmap-crosswalk.csv](odmap-crosswalk.csv) for machines, with the columns `section`,
`subsection`, `element`, `element_id`, `optional`, `match`, `sdm`, `stac`, `rmms`, `note`. Keep the two files
in step.

## Overview

| Element | ID | Match | `sdm:` | STAC | RMMS | Note |
| --- | --- | --- | --- | --- | --- | --- |
| Authorship: Study title | `o_authorship_1` | direct |  | `title` | `authorship: rmmName` |  |
| Authorship: Author names | `o_authorship_2` | partial | `sdm:source_authority` | `providers`; `sci:citation` | `authorship: names` | authority and citation, not a structured author list |
| Authorship: Contact | `o_authorship_3` | partial |  | `providers[].url`; `contacts` (contacts extension) | `authorship: contact` |  |
| Authorship: Study link | `o_authorship_4` | direct |  | `sci:doi`; link `rel=cite-as` |  |  |
| Model objective | `o_objective_1` | none |  | `description` |  | free text only |
| Model objective: Target output | `o_objective_2` | direct | `sdm:response_type` |  | `studyObjective: rangeType,invasion,transfer,populationType` | what the per-cell value represents |
| Focal Taxon | `o_taxon_1` | direct | `sdm:taxon`; `sdm:taxa` |  |  |  |
| Location | `o_location_1` | direct |  | `bbox`; `geometry`; Collection `extent.spatial` |  |  |
| Scale of Analysis: Spatial extent | `o_scale_1` | direct |  | `bbox`; `geometry`; Collection `extent.spatial` |  |  |
| Scale of Analysis: Spatial resolution *(optional)* | `o_scale_2` | direct | `sdm:spatial_key.resolution` | `proj:transform`; `raster:bands[].spatial_resolution`; `gsd` |  | by representation: raster grid, or keyed cells |
| Scale of Analysis: Temporal extent | `o_scale_3` | direct | `sdm:env_datetime` | `start_datetime`; `end_datetime`; Collection `extent.temporal` | `data$occurrence: yearMin,yearMax` | observation window in core; environmental vintage in `sdm:env_datetime` |
| Scale of Analysis: Temporal resolution *(optional)* | `o_scale_4` | direct | `sdm:temporal_interval`; `sdm:climatological` | `cube:dimensions` (temporal `step`) |  |  |
| Scale of Analysis: Boundary | `o_scale_5` | none |  |  |  |  |
| Biodiversity data: Observation type | `o_bio_1` | partial |  | assets with role `observations` or `effort` |  | the data themselves, not a typed description |
| Biodiversity data: Response data type | `o_bio_2` | none |  |  | `data$occurrence: dataType` |  |
| Predictors: Predictor types | `o_predictors_1` | partial | `sdm:predictors[].name`, `.title` |  |  | names and titles, not a typology |
| Hypotheses | `o_concept_1` | none |  |  | `studyObjective: hypotheses` |  |
| Assumptions: Model assumptions | `o_assumptions_1` | none |  |  |  |  |
| Algorithms: Modelling techniques | `o_algorithms_1` | direct | `sdm:method` |  |  |  |
| Algorithms: Model complexity | `o_algorithms_2` | partial | `sdm:method_detail` |  |  | free text |
| Algorithms: Model averaging | `o_algorithms_3` | partial | `sdm:method_detail` |  |  | free text |
| Workflow: Model workflow | `o_workflow_1` | partial |  | `processing:lineage` |  | free text |
| Software | `o_software_1` | direct |  | `processing:software` | `code$software: platform,packages` |  |
| Software: Code availability | `o_software_2` | direct |  | asset with role `code` | `code: demoCodeLink,vignetteCodeLink,fullCodeLink` |  |
| Software: Data availability | `o_software_3` | direct |  | assets with role `data`, `observations`, `predictor`; `license` | `code: demoDataLink,vignetteDataLink,fullDataLink` |  |

## Data

| Element | ID | Match | `sdm:` | STAC | RMMS | Note |
| --- | --- | --- | --- | --- | --- | --- |
| Biodiversity data: Taxon names | `d_bio_1` | direct | `sdm:taxon.scientific_name`; `sdm:taxa[].scientific_name` |  | `data$occurrence: taxon` |  |
| Biodiversity data: Taxonomic reference system | `d_bio_2` | partial | `sdm:taxon.authorities` |  | `dataPrep$biological$taxonomicHarmonization: rule, notes` | the keys name the authorities (worms, gbif, itis, iucn, botw) |
| Biodiversity data: Ecological level | `d_bio_3` | partial | `sdm:taxon` or `sdm:taxa` with `sdm:aggregation.level` |  |  | one taxon, or a set of taxa and its level |
| Biodiversity data: Data sources | `d_bio_4` | partial | `sdm:derived_from` | asset with role `observations`; link `rel=via` | `data$occurrence: sources` |  |
| Biodiversity data: Sampling design | `d_bio_5` | partial |  | asset with role `effort` |  | the survey effort itself, not a description of the design |
| Biodiversity data: Sample size | `d_bio_6` | partial |  | `table:row_count` on the `observations` asset | `data$occurrence: presenceSampleSize` |  |
| Biodiversity data: Clipping *(optional)* | `d_bio_7` | none |  |  |  |  |
| Biodiversity data: Scaling *(optional)* | `d_bio_8` | none |  |  | `dataPrep$geographic$spatialThin: rule,notes` |  |
| Biodiversity data: Cleaning *(optional)* | `d_bio_9` | none |  |  | `dataPrep$biological$duplicateRemoval,dataPrep$biological$questionablePointRemoval,dataPrep$biological$cultivatedRemoval,dataPrep$biological$nonNativeRemoval,dataPrep$geographic$geographicalOutlierRemoval, dataPrep$geographic$centroidRemoval,dataPrep$geographic$pointInPolygon,dataPrep$geographic$altitudeRemoval: rule,notes` |  |
| Biodiversity data: Absence data | `d_bio_10` | none |  |  | `data$occurrence: absenceSampleSize` |  |
| Biodiversity data: Background data | `d_bio_11` | partial | `sdm:areas` with role `background` |  | `data$occurrence: backgroundSampleSizeSet,backgroundSampleSizeRule` | the area background was drawn from, not the sample size |
| Biodiversity data: Errors and biases *(optional)* | `d_bio_12` | none |  |  | `data$occurrence: spatialAccuracy` |  |
| Data partitioning: Training data | `d_part_1` | partial | `sdm:evaluation.metrics[].partition` |  |  | names the partition a metric used, not how it was made |
| Data partitioning: Validation data | `d_part_2` | partial | `sdm:evaluation.metrics[].partition` |  |  | names the partition a metric used, not how it was made |
| Data partitioning: Test data *(optional)* | `d_part_3` | partial | `sdm:evaluation.metrics[].partition` |  |  | names the partition a metric used, not how it was made |
| Predictor variables | `d_pred_1` | direct | `sdm:predictors[].name` |  | `data$environment: variableNames` |  |
| Predictor variables: Data sources | `d_pred_2` | direct | `sdm:predictors[].href`, `.asset`, `.variable` | asset with role `predictor` | `data$environment: sources` |  |
| Predictor variables: Spatial extent | `d_pred_3` | partial |  | `bbox` of the predictor's own Item (via `sdm:predictors[].href`) | `data$environment: extentSet` |  |
| Predictor variables: Spatial resolution | `d_pred_4` | partial |  | `proj:transform`, `raster:bands[].spatial_resolution` of the predictor's Item or asset | `data$environment: resolution` |  |
| Predictor variables: Coordinate reference system | `d_pred_5` | partial |  | `proj:code` of the predictor's Item or asset |  |  |
| Predictor variables: Temporal extent | `d_pred_6` | direct | `sdm:env_datetime` |  | `data$environment: yearMin,yearMax` |  |
| Predictor variables: Temporal resolution *(optional)* | `d_pred_7` | partial | `sdm:predictors[].temporal` |  |  | static, climatology or dynamic; not a step length |
| Predictor variables: Data processing *(optional)* | `d_pred_8` | partial | `sdm:predictors[].description` |  |  | free text |
| Predictor variables: Errors and biases *(optional)* | `d_pred_9` | none |  |  | `dataPrep$environmental$environmentalOutlierRemoval: rule,notes` |  |
| Predictor variables: Dimension reduction *(optional)* | `d_pred_10` | none |  |  |  |  |
| Transfer data: Data sources | `d_proj_1` | partial | `sdm:predictors[].href` | `cmip6:*`, `forecast:*` fields | `data$transfer$environment1: sources` |  |
| Transfer data: Spatial extent | `d_proj_2` | direct |  | `bbox`; `geometry` | `data$transfer$environment1: extentSet,extentSet` | extent of the predicted surface |
| Transfer data: Spatial resolution | `d_proj_3` | direct |  | `proj:transform`; `raster:bands[].spatial_resolution` | `data$transfer$environment1: resolution` | resolution of the predicted surface |
| Transfer data: Temporal extent | `d_proj_4` | direct | `sdm:env_datetime` |  | `data$transfer$environment1: yearMin,yearMax` | vintage of the layers used for prediction |
| Transfer data: Temporal resolution *(optional)* | `d_proj_5` | partial | `sdm:temporal_interval` |  |  |  |
| Transfer data: Models and scenarios | `d_proj_6` | direct |  | `cmip6:*` fields; `forecast:*` fields; `cube:dimensions` |  | delegated to the cmip6, forecast and datacube extensions |
| Transfer data: Data processing *(optional)* | `d_proj_7` | none |  |  |  |  |
| Transfer data: Quantification of Novelty | `d_proj_8` | none |  | asset with role `diagnostic` |  | a novelty surface (e.g. MESS) can be attached; no dedicated field |

## Model

| Element | ID | Match | `sdm:` | STAC | RMMS | Note |
| --- | --- | --- | --- | --- | --- | --- |
| Variable pre-selection *(optional)* | `m_preselect_1` | none |  |  |  |  |
| Multicollinearity | `m_multicol_1` | none |  |  |  |  |
| Model settings: Model settings (fitting) | `m_settings_1` | partial | `sdm:method_detail` | asset with role `model` |  | free text, or the serialised model |
| Model settings: Model settings (extrapolation) | `m_settings_2` | partial | `sdm:method_detail` |  | `prediction$transfer$environment1: extrapolation` | free text |
| Model estimates: Coefficients | `m_estim_1` | partial |  | asset with role `model` |  | inside the serialised model |
| Model estimates: Parameter uncertainty *(optional)* | `m_estim_2` | none |  |  | `model$resampling: resamplingRule,notes` |  |
| Model estimates: Variable importance *(optional)* | `m_estim_3` | direct | `sdm:predictors[].importance`; `sdm:diagnostic` `variable_importance` | asset with role `diagnostic` |  | also `variable_importance` in the diagnostics bundle |
| Model selection - model averaging - ensembles: Model selection *(optional)* | `m_selection_1` | partial | `sdm:method_detail` |  | `model: selectionRules` | free text |
| Model selection - model averaging - ensembles: Model averaging *(optional)* | `m_selection_2` | partial | `sdm:method_detail` |  |  | free text |
| Model selection - model averaging - ensembles: Model ensembles *(optional)* | `m_selection_3` | partial | `sdm:method_detail`; `sdm:derived_from` |  | `model$ensemble: weighting, ensembleRule` |  |
| Analysis and Correction of non-independence: Spatial autocorrelation | `m_depend_1` | partial | `sdm:diagnostic` `spatial_cv`, `residuals` | asset with role `diagnostic` |  | as a figure |
| Analysis and Correction of non-independence: Temporal autocorrelation *(optional)* | `m_depend_2` | none |  |  |  |  |
| Analysis and Correction of non-independence: Nested data *(optional)* | `m_depend_3` | none |  |  |  |  |
| Threshold selection | `m_threshold_1` | partial | `sdm:evaluation.metrics[].threshold` |  | `prediction$binary: thresholdSet,thresholdRule` | the threshold value, not the selection rule |

## Assessment

| Element | ID | Match | `sdm:` | STAC | RMMS | Note |
| --- | --- | --- | --- | --- | --- | --- |
| Performance statistics: Performance on training data | `a_perform_1` | direct | `sdm:evaluation.metrics[]` with `partition` `train` |  | `assessment$trainingDataStats: metric` |  |
| Performance statistics: Performance on validation data | `a_perform_2` | direct | `sdm:evaluation.metrics[]` with `partition` `validation` or `cv` |  | `assessment$testingDataStats: metric` |  |
| Performance statistics: Performance on test data | `a_perform_3` | direct | `sdm:evaluation.metrics[]` with `partition` `test` |  | `assessment$evaluationDataStats: metric` |  |
| Plausibility check: Response shapes | `a_plausibility_1` | direct | `sdm:diagnostic` `response_curve` with `sdm:predictor` | asset with role `diagnostic` |  | also `response_curves` in the diagnostics bundle |
| Plausibility check: Expert judgement | `a_plausibility_2` | direct | `sdm:reviews`; `sdm:evaluation.notes` |  | `assessment: expertJudgemnet` | reviewer, date, rating and comment |

## Prediction

| Element | ID | Match | `sdm:` | STAC | RMMS | Note |
| --- | --- | --- | --- | --- | --- | --- |
| Prediction output: Prediction unit | `p_output_1` | direct | `sdm:value_unit`; `sdm:value_range` | `raster:bands[].unit` | `prediction$continuous: units` |  |
| Prediction output: Post-processing *(optional)* | `p_output_2` | partial | `sdm:areas` with role `mask`; `sdm:method_detail` | `processing:lineage` |  | the mask is structured, the rest free text |
| Uncertainty quantification: Algorithmic uncertainty *(optional)* | `p_uncertainty_1` | partial | `sdm:uncertainty_type`; `sdm:uncertainty_level`; `sdm:of` | asset with role `uncertainty` | `prediction$uncertainty: algorithmic` | the uncertainty surface; its source is free text in the asset `description` |
| Uncertainty quantification: Input data uncertainty *(optional)* | `p_uncertainty_2` | partial | `sdm:uncertainty_type`; `sdm:uncertainty_level`; `sdm:of` | asset with role `uncertainty` | `prediction$uncertainty: inputData` | the uncertainty surface; its source is free text in the asset `description` |
| Uncertainty quantification: Parameter uncertainty *(optional)* | `p_uncertainty_3` | partial | `sdm:uncertainty_type`; `sdm:uncertainty_level`; `sdm:of` | asset with role `uncertainty` |  | the uncertainty surface; its source is free text in the asset `description` |
| Uncertainty quantification: Scenario uncertainty | `p_uncertainty_4` | partial |  | `cmip6:*` fields; `cube:dimensions` | `prediction$uncertainty: scenario` | one Item or cube step per scenario |
| Uncertainty quantification: Novel environments | `p_uncertainty_5` | none |  | asset with role `diagnostic` |  | a novelty surface (e.g. MESS) can be attached; no dedicated field |
