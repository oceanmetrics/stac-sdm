#!/usr/bin/env node
// write the conformance fixtures and conformance/manifest.json. every fixture is a small base document
// plus one change, so an invalid fixture breaks exactly one rule. edit the FIXTURES list below, then run
// `npm run build-conformance` and `npm run check-conformance`; do not edit the generated files by hand.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'conformance');
const SDM_1_1 = 'https://oceanmetrics.io/stac-sdm/v1.1.0/schema.json';
const SDM_1_0 = 'https://marinesensitivity.github.io/stac-sdm/v1.0.0/schema.json';
// a version that was never released: no implementation maps it to a schema, so a validator that picks its schema from
// stac_extensions cannot fall back to another version and must report the identifier itself
const SDM_UNKNOWN = 'https://oceanmetrics.io/stac-sdm/v9.9.9/schema.json';
const DIAGNOSTICS = 'https://oceanmetrics.io/stac-sdm/v1.1.0/diagnostics.json';
const COG = 'image/tiff; application=geotiff; profile=cloud-optimized';
const PARQUET = 'application/vnd.apache.parquet';

const SCHEMAS = {
  'sdm-1.1.0': {id: SDM_1_1, path: 'json-schema/schema.json'},
  'sdm-1.0.0': {id: SDM_1_0, path: 'json-schema/v1.0.0/schema.json'},
  'diagnostics-1.1.0': {id: DIAGNOSTICS, path: 'json-schema/diagnostics.json'}
};

// base documents ----
const REQUIRED = {
  'sdm:response_type': 'probability',
  'sdm:method': 'gam',
  'sdm:source_authority': 'Example Marine Institute',
  'sdm:temporal_interval': 'static'
};
const TAXON = {scientific_name: 'Gadus morhua', common_name: 'Atlantic cod', group: 'fish', redlist_code: 'VU'};

const item = (edit = () => {}, extension = SDM_1_1) => {
  const doc = {
    stac_version: '1.0.0',
    stac_extensions: [extension],
    type: 'Feature',
    id: null,
    bbox: [-71, 40, -65, 45],
    geometry: {type: 'Polygon', coordinates: [[[-71, 40], [-65, 40], [-65, 45], [-71, 45], [-71, 40]]]},
    properties: {datetime: '2019-01-01T00:00:00Z', ...REQUIRED},
    links: [],
    assets: {data: {href: 'https://example.org/sdm/surface.tif', type: COG, roles: ['data']}}
  };
  edit(doc, doc.properties, doc.assets);
  return doc;
};

const collection = (edit = () => {}, extension = SDM_1_1) => {
  const doc = {
    stac_version: '1.0.0',
    stac_extensions: [extension],
    type: 'Collection',
    id: null,
    description: 'Conformance fixture of the SDM extension.',
    license: 'CC-BY-4.0',
    extent: {
      spatial: {bbox: [[-71, 40, -65, 45]]},
      temporal: {interval: [['2019-01-01T00:00:00Z', '2019-12-31T23:59:59Z']]}
    },
    ...REQUIRED,
    links: []
  };
  edit(doc);
  return doc;
};

const bundle = (edit = () => {}) => {
  const doc = {
    $schema: DIAGNOSTICS,
    response_curves: [{predictor: 'depth', unit: 'm', type: 'partial', x: [20, 100, 300], y: [0.1, 0.6, 0.2]}],
    variable_importance: [{predictor: 'depth', value: 0.41, metric: 'permutation'}],
    evaluation: {
      metrics: [{name: 'auc', value: 0.88, partition: 'cv'}],
      roc: {fpr: [0, 0.2, 1], tpr: [0, 0.8, 1], auc: 0.88}
    }
  };
  edit(doc);
  return doc;
};

const uncertaintyAsset = type => ({
  href: 'https://example.org/sdm/surface_se.tif', type: COG, roles: ['uncertainty'], 'sdm:uncertainty_type': type, 'sdm:of': 'data'
});

// fixtures: [name, schema, rule, description, document, error_pointer (invalid only), extra manifest keys] ----
const VALID = [
  ['item-minimal', 'sdm-1.1.0', 'required-fields',
    'An Item with only the four required fields.',
    item()],
  ['item-fields-1.0.0', 'sdm-1.1.0', 'backward-compatible',
    'Every 1.0.0 field in its 1.0.0 form (predictors as plain names, sdm:h3_resolution) under the 1.1.0 identifier.',
    item((d, p, a) => {
      Object.assign(p, {
        'sdm:value_unit': 'percent',
        'sdm:value_range': [0, 100],
        'sdm:method_detail': 'Illustrative settings.',
        'sdm:derived_from': ['example-source'],
        'sdm:predictors': ['depth', 'temperature'],
        'sdm:env_datetime': ['2000-01-01T00:00:00Z', null],
        'sdm:temporal_interval': 'monthly',
        'sdm:climatological': true,
        'sdm:month': 2,
        'sdm:taxon': {...TAXON, authorities: {worms: 126436, gbif: '2218468'}}
      });
      a.spring = {href: 'https://example.org/sdm/spring.tif', type: COG, roles: ['data'], 'sdm:season': 'spring'};
      a.h3 = {
        href: 'https://example.org/sdm/surface_h3.parquet', type: PARQUET, roles: ['data'], 'sdm:h3_resolution': 7,
        'sdm:sql_template': 'SELECT h3, value FROM surface WHERE month = {month}'
      };
    })],
  ['item-enum-additions', 'sdm-1.1.0', 'enum-additions',
    'The values added in 1.1.0: sdm:response_type uncertainty and sdm:temporal_interval annual.',
    item((d, p) => Object.assign(p, {'sdm:response_type': 'uncertainty', 'sdm:temporal_interval': 'annual'}))],
  ['item-predictor-objects', 'sdm-1.1.0', 'predictors',
    'sdm:predictors holding Predictor Objects, one with every key, next to a plain name.',
    item((d, p, a) => {
      p['sdm:predictors'] = [
        {
          name: 'bottom_temperature', title: 'Bottom temperature', description: 'Annual mean from a reanalysis.', unit: 'degC',
          temporal: 'dynamic', depth: 'bottom', importance: {value: 0.37, metric: 'permutation'},
          href: 'https://example.org/stac/ocean-reanalysis/collection.json', variable: 'thetao_bottom'
        },
        {name: 'salinity', temporal: 'climatology', depth: 50},
        {name: 'depth', temporal: 'static', importance: {value: 0.41}, asset: 'predictor_depth'},
        'distance_to_land'
      ];
      a.predictor_depth = {href: 'https://example.org/sdm/depth.tif', type: COG, roles: ['predictor'], 'sdm:predictor': 'depth'};
    })],
  ['item-taxa-aggregation', 'sdm-1.1.0', 'taxa-aggregation',
    'A multi-taxon richness surface with sdm:taxa and every key of sdm:aggregation.',
    item((d, p) => Object.assign(p, {
      'sdm:response_type': 'richness',
      'sdm:method': 'derived_merge',
      'sdm:value_unit': 'species',
      'sdm:aggregation': {method: 'sum', of: 'probability', level: 'group', group: 'fish', n_taxa: 2},
      'sdm:taxa': [TAXON, {scientific_name: 'Melanogrammus aeglefinus'}]
    }))],
  ['item-evaluation', 'sdm-1.1.0', 'evaluation',
    'sdm:evaluation with metrics (one with partition and threshold) and notes.',
    item((d, p) => {
      p['sdm:evaluation'] = {
        metrics: [{name: 'auc', value: 0.88}, {name: 'tss', value: 0.61, partition: 'cv', threshold: 0.35}],
        notes: 'Spatially blocked cross-validation.'
      };
    })],
  ['item-areas', 'sdm-1.1.0', 'areas',
    'sdm:areas: one area with every key and both roles, named by gazetteer identifiers, and one given by an asset with role area.',
    item((d, p, a) => {
      p['sdm:areas'] = [
        {
          roles: ['background', 'mask'], title: 'Marine realms that hold at least one record',
          description: 'Realms of Costello et al. (2017) that contain a cleaned occurrence record.', scheme: 'marine_realms',
          gazetteer: 'https://example.org/places', ids: ['marine_realms:3', 11], href: 'https://example.org/places/marine_realms.parquet',
          citation: 'Costello et al. (2017). https://doi.org/10.1038/s41467-017-01121-2'
        },
        {roles: ['mask'], scheme: 'iucn_range', asset: 'range'}
      ];
      a.range = {href: 'https://example.org/sdm/range.parquet', type: PARQUET, roles: ['area']};
    })],
  ['item-reviews', 'sdm-1.1.0', 'reviews',
    'sdm:reviews: one review with every key and a reviewer named by an ORCID iD, and one that only states the surface was looked at ' +
      'by a reviewer known by a publisher-issued identifier.',
    item((d, p) => {
      p['sdm:reviews'] = [
        {
          reviewer: {name: 'Josiah Carberry', id: 'https://orcid.org/0000-0002-1825-0097', affiliation: 'Example Marine Institute'},
          date: '2026-11-20', rating: 4, comment: 'Core range is right.', version: '2'
        },
        {reviewer: {id: 'https://example.org/reviewers/r-0042'}, date: '2026-11-21T09:30:00Z'}
      ];
    })],
  ['item-asset-fields', 'sdm-1.1.0', 'asset-fields',
    'Every asset-level field: sdm:uncertainty_type, sdm:uncertainty_level, sdm:of, sdm:diagnostic, sdm:predictor, sdm:report_standard, ' +
      'sdm:spatial_key, sdm:value_column.',
    item((d, p, a) => {
      a.uncertainty = uncertaintyAsset('se');
      a.lower = {...uncertaintyAsset('ci_lower'), href: 'https://example.org/sdm/surface_lower.tif', 'sdm:uncertainty_level': 0.95};
      a.diagnostics = {href: 'https://example.org/sdm/diagnostics.json', type: 'application/json', roles: ['diagnostic'], 'sdm:diagnostic': 'bundle'};
      a.response_depth = {
        href: 'https://example.org/sdm/response_depth.svg', type: 'image/svg+xml', roles: ['diagnostic'],
        'sdm:diagnostic': 'response_curve', 'sdm:predictor': 'depth'
      };
      a.odmap = {href: 'https://example.org/sdm/odmap.csv', type: 'text/csv', roles: ['report'], 'sdm:report_standard': 'odmap'};
      a.h3 = {
        href: 'https://example.org/sdm/surface_h3.parquet', type: PARQUET, roles: ['data'],
        'sdm:spatial_key': {column: 'h3', scheme: 'h3', resolution: 7}, 'sdm:value_column': 'value'
      };
      a.places = {
        href: 'https://example.org/sdm/surface_places.parquet', type: PARQUET, roles: ['data'],
        'sdm:spatial_key': {column: 'place_id', scheme: 'places', href: 'https://example.org/places/sanctuaries.parquet'}
      };
    })],
  ['item-value-column', 'sdm-1.1.0', 'value-column',
    'sdm:value_column names the value column of a table. The value and its standard error are two columns of one file: two assets ' +
      'with the same href and different sdm:value_column, paired by sdm:of.',
    item((d, p, a) => {
      const table = {
        href: 'https://example.org/sdm/surface_h3.parquet', type: PARQUET, 'sdm:spatial_key': {column: 'h3', scheme: 'h3', resolution: 7}
      };
      a.data = {...table, roles: ['data'], 'sdm:value_column': 'mean'};
      a.uncertainty = {...table, roles: ['uncertainty'], 'sdm:uncertainty_type': 'se', 'sdm:of': 'data', 'sdm:value_column': 'se'};
    })],
  ['item-uncertainty-level', 'sdm-1.1.0', 'uncertainty-level',
    'sdm:uncertainty_level on the two bounds of a 95% interval (0.95 on each) and on a quantile (0.05, the 5th percentile).',
    item((d, p, a) => {
      a.lower = {...uncertaintyAsset('ci_lower'), href: 'https://example.org/sdm/surface_lower.tif', 'sdm:uncertainty_level': 0.95};
      a.upper = {...uncertaintyAsset('ci_upper'), href: 'https://example.org/sdm/surface_upper.tif', 'sdm:uncertainty_level': 0.95};
      a.q05 = {...uncertaintyAsset('quantile'), href: 'https://example.org/sdm/surface_q05.tif', 'sdm:uncertainty_level': 0.05};
    })],
  ['item-foreign-namespace', 'sdm-1.1.0', 'closed-namespace',
    'Only sdm: keys are closed: keys of other namespaces and unprefixed keys pass through.',
    item((d, p, a) => {
      Object.assign(p, {'wallace:review_status': 'submitted', 'atlas:metric': 'richness', sdm_note: 'not an sdm: key'});
      a.data['atlas:key_column'] = 'FID';
    })],
  ['collection-fields', 'sdm-1.1.0', 'required-fields',
    'A Collection with the four required fields at the top level.',
    collection()],
  ['collection-summaries', 'sdm-1.1.0', 'collection-any-field',
    'A Collection of mixed surfaces with SDM fields only in summaries.',
    collection(d => {
      Object.keys(REQUIRED).forEach(k => delete d[k]);
      d.summaries = {'sdm:response_type': ['probability', 'richness'], 'sdm:source_authority': ['Example Marine Institute']};
    })],
  ['collection-item-assets', 'sdm-1.1.0', 'collection-any-field',
    'A Collection with SDM fields only in item_assets.',
    collection(d => {
      Object.keys(REQUIRED).forEach(k => delete d[k]);
      d.stac_extensions.unshift('https://stac-extensions.github.io/item-assets/v1.0.0/schema.json');
      d.item_assets = {uncertainty: {type: COG, roles: ['uncertainty'], title: 'Standard error', 'sdm:uncertainty_type': 'se'}};
    })],
  ['item-v1.0.0', 'sdm-1.0.0', 'identifier-1.0.0',
    'An Item under the 1.0.0 identifier, valid against the 1.0.0 schema.',
    item((d, p) => Object.assign(p, {'sdm:predictors': ['depth'], 'sdm:taxon': TAXON}), SDM_1_0)],
  ['collection-v1.0.0', 'sdm-1.0.0', 'identifier-1.0.0',
    'A Collection under the 1.0.0 identifier, valid against the 1.0.0 schema.',
    collection(() => {}, SDM_1_0)],
  ['diagnostics-full', 'diagnostics-1.1.0', 'diagnostics-bundle',
    'A diagnostics bundle with response curves, variable importance and evaluation curves.',
    bundle(d => {
      Object.assign(d.response_curves[0], {lower: [0.05, 0.5, 0.1], upper: [0.2, 0.7, 0.3], density: [0.2, 0.5, 0.3]});
      d.response_curves.push({predictor: 'substrate', type: 'marginal', x: ['mud', 'sand', 'rock'], y: [0.2, 0.5, null]});
      d.variable_importance[0].sd = 0.03;
      d.evaluation.roc.thresholds = [null, 0.4, 0];
      d.evaluation.precision_recall = {recall: [0, 0.8, 1], precision: [1, 0.7, 0.4]};
      d.evaluation.calibration = {predicted: [0.1, 0.5, 0.9], observed: [0.12, 0.46, 0.85], n: [300, 120, 40]};
    })],
  ['diagnostics-minimal', 'diagnostics-1.1.0', 'diagnostics-bundle',
    'A diagnostics bundle with one block only, plus a key of the producer\'s own.',
    {variable_importance: [{predictor: 'depth', value: 0.41}], shap_summary: {note: 'unknown keys pass through'}}]
];

const INVALID = [
  // the four required fields ----
  ['item-missing-response-type', 'sdm-1.1.0', 'required-response-type',
    'sdm:response_type is required in Item properties.',
    item((d, p) => delete p['sdm:response_type']), '/properties/sdm:response_type'],
  ['item-missing-method', 'sdm-1.1.0', 'required-method',
    'sdm:method is required in Item properties.',
    item((d, p) => delete p['sdm:method']), '/properties/sdm:method'],
  ['item-missing-source-authority', 'sdm-1.1.0', 'required-source-authority',
    'sdm:source_authority is required in Item properties.',
    item((d, p) => delete p['sdm:source_authority']), '/properties/sdm:source_authority'],
  ['item-missing-temporal-interval', 'sdm-1.1.0', 'required-temporal-interval',
    'sdm:temporal_interval is required in Item properties.',
    item((d, p) => delete p['sdm:temporal_interval']), '/properties/sdm:temporal_interval'],
  ['collection-missing-method', 'sdm-1.1.0', 'required-method',
    'A Collection with top-level SDM fields needs all four required fields.',
    collection(d => delete d['sdm:method']), '/sdm:method'],
  ['collection-no-sdm-field', 'sdm-1.1.0', 'collection-any-field',
    'A Collection that declares the extension needs an SDM field at the top level, in summaries, assets or item_assets.',
    collection(d => Object.keys(REQUIRED).forEach(k => delete d[k])), ''],
  ['item-missing-identifier', 'sdm-1.1.0', 'identifier',
    'stac_extensions must contain the identifier of a released version; an unknown stac-sdm identifier (v9.9.9) is rejected, not matched to another version.',
    item(() => {}, SDM_UNKNOWN), '/stac_extensions'],
  // closed enums and ranges ----
  ['item-response-type-enum', 'sdm-1.1.0', 'enum-response-type',
    'sdm:response_type is a closed enum; abundance is not in it.',
    item((d, p) => { p['sdm:response_type'] = 'abundance'; }), '/properties/sdm:response_type'],
  ['item-temporal-interval-enum', 'sdm-1.1.0', 'enum-temporal-interval',
    'sdm:temporal_interval is a closed enum; weekly is not in it.',
    item((d, p) => { p['sdm:temporal_interval'] = 'weekly'; }), '/properties/sdm:temporal_interval'],
  ['asset-season-enum', 'sdm-1.1.0', 'enum-season',
    'sdm:season is a closed enum (winter, spring, summer, fall); autumn is not in it.',
    item((d, p, a) => { a.data['sdm:season'] = 'autumn'; }), '/assets/data/sdm:season'],
  ['item-month-range', 'sdm-1.1.0', 'range-month',
    'sdm:month is an integer from 1 to 12.',
    item((d, p) => { p['sdm:month'] = 13; }), '/properties/sdm:month'],
  ['item-redlist-code-enum', 'sdm-1.1.0', 'enum-redlist-code',
    'taxon.redlist_code is a closed enum of IUCN Red List codes.',
    item((d, p) => { p['sdm:taxon'] = {...TAXON, redlist_code: 'LR'}; }), '/properties/sdm:taxon/redlist_code'],
  ['asset-uncertainty-type-enum', 'sdm-1.1.0', 'enum-uncertainty-type',
    'sdm:uncertainty_type is a closed enum; variance is not in it.',
    item((d, p, a) => { a.uncertainty = uncertaintyAsset('variance'); }), '/assets/uncertainty/sdm:uncertainty_type'],
  ['asset-h3-resolution-range', 'sdm-1.1.0', 'range-h3-resolution',
    'sdm:h3_resolution (deprecated) is an integer from 0 to 15.',
    item((d, p, a) => { a.data['sdm:h3_resolution'] = 16; }), '/assets/data/sdm:h3_resolution'],
  // the closed sdm: namespace ----
  ['item-unknown-sdm-field', 'sdm-1.1.0', 'closed-namespace',
    'An sdm: key the schema does not define is rejected in Item properties.',
    item((d, p) => { p['sdm:review_status'] = 'submitted'; }), '/properties/sdm:review_status'],
  ['item-response-curves-field', 'sdm-1.1.0', 'closed-namespace',
    'sdm:response_curves (a 1.1 draft field) is not a field: curves go in a diagnostics bundle asset.',
    item((d, p) => { p['sdm:response_curves'] = [{predictor: 'depth', x: [20, 100], y: [0.1, 0.6]}]; }),
    '/properties/sdm:response_curves'],
  ['asset-unknown-sdm-field', 'sdm-1.1.0', 'closed-namespace',
    'An sdm: key the schema does not define is rejected in an Item asset.',
    item((d, p, a) => { a.data['sdm:colormap'] = 'viridis'; }), '/assets/data/sdm:colormap'],
  // typed fields ----
  ['item-method-empty', 'sdm-1.1.0', 'open-vocabulary-non-empty',
    'sdm:method is an open vocabulary but not an empty string.',
    item((d, p) => { p['sdm:method'] = ''; }), '/properties/sdm:method'],
  ['item-value-range-length', 'sdm-1.1.0', 'value-range-pair',
    'sdm:value_range is a [min, max] pair.',
    item((d, p) => { p['sdm:value_range'] = [0]; }), '/properties/sdm:value_range'],
  ['item-env-datetime-length', 'sdm-1.1.0', 'env-datetime-pair',
    'sdm:env_datetime is a [start, end] pair.',
    item((d, p) => { p['sdm:env_datetime'] = ['2019-01-01T00:00:00Z']; }), '/properties/sdm:env_datetime'],
  // taxon, taxa, aggregation ----
  ['item-taxon-missing-name', 'sdm-1.1.0', 'taxon-scientific-name',
    'A Taxon Object requires scientific_name.',
    item((d, p) => { p['sdm:taxon'] = {common_name: 'Atlantic cod'}; }), '/properties/sdm:taxon/scientific_name'],
  ['item-taxon-unknown-key', 'sdm-1.1.0', 'taxon-closed',
    'A Taxon Object accepts no other keys.',
    item((d, p) => { p['sdm:taxon'] = {...TAXON, rank: 'species'}; }), '/properties/sdm:taxon/rank'],
  ['item-taxon-and-taxa', 'sdm-1.1.0', 'taxon-taxa-exclusive',
    'sdm:taxon and sdm:taxa are mutually exclusive on one node.',
    item((d, p) => Object.assign(p, {'sdm:taxon': TAXON, 'sdm:taxa': [TAXON]})), '/properties/sdm:taxa'],
  ['item-taxa-empty', 'sdm-1.1.0', 'taxa-non-empty',
    'sdm:taxa lists at least one taxon.',
    item((d, p) => { p['sdm:taxa'] = []; }), '/properties/sdm:taxa'],
  ['item-aggregation-missing-method', 'sdm-1.1.0', 'aggregation-method',
    'sdm:aggregation requires method.',
    item((d, p) => { p['sdm:aggregation'] = {level: 'group', group: 'fish', n_taxa: 2}; }), '/properties/sdm:aggregation/method'],
  ['item-aggregation-draft-key', 'sdm-1.1.0', 'aggregation-closed',
    'sdm:aggregation accepts no other keys; rule (a 1.1 draft name) is spelled method.',
    item((d, p) => { p['sdm:aggregation'] = {method: 'sum', rule: 'sum'}; }), '/properties/sdm:aggregation/rule'],
  ['item-aggregation-n-taxa-type', 'sdm-1.1.0', 'aggregation-n-taxa',
    'sdm:aggregation.n_taxa is an integer.',
    item((d, p) => { p['sdm:aggregation'] = {method: 'sum', n_taxa: '16'}; }), '/properties/sdm:aggregation/n_taxa'],
  // predictors ----
  ['item-predictor-missing-name', 'sdm-1.1.0', 'predictor-name',
    'A Predictor Object requires name.',
    item((d, p) => { p['sdm:predictors'] = [{title: 'Seafloor depth', unit: 'm'}]; }), '/properties/sdm:predictors/0/name'],
  ['item-predictor-temporal-enum', 'sdm-1.1.0', 'enum-predictor-temporal',
    'predictor.temporal is a closed enum (static, climatology, dynamic).',
    item((d, p) => { p['sdm:predictors'] = [{name: 'depth', temporal: 'monthly'}]; }), '/properties/sdm:predictors/0/temporal'],
  ['item-predictor-unknown-key', 'sdm-1.1.0', 'predictor-closed',
    'A Predictor Object accepts no other keys; the unit key is unit.',
    item((d, p) => { p['sdm:predictors'] = [{name: 'depth', units: 'm'}]; }), '/properties/sdm:predictors/0/units'],
  ['item-predictor-importance-missing-value', 'sdm-1.1.0', 'predictor-importance-value',
    'predictor.importance requires value.',
    item((d, p) => { p['sdm:predictors'] = [{name: 'depth', importance: {metric: 'permutation'}}]; }),
    '/properties/sdm:predictors/0/importance/value'],
  // evaluation ----
  ['item-evaluation-metric-missing-value', 'sdm-1.1.0', 'evaluation-metric',
    'An evaluation metric requires name and value.',
    item((d, p) => { p['sdm:evaluation'] = {metrics: [{name: 'auc'}]}; }), '/properties/sdm:evaluation/metrics/0/value'],
  ['item-evaluation-curve', 'sdm-1.1.0', 'evaluation-closed',
    'sdm:evaluation accepts only metrics and notes; a ROC curve goes in a diagnostics bundle asset.',
    item((d, p) => { p['sdm:evaluation'] = {metrics: [{name: 'auc', value: 0.88}], roc: {fpr: [0, 1], tpr: [0, 1]}}; }),
    '/properties/sdm:evaluation/roc'],
  ['item-evaluation-empty', 'sdm-1.1.0', 'evaluation-non-empty',
    'sdm:evaluation holds metrics, notes or both.',
    item((d, p) => { p['sdm:evaluation'] = {}; }), '/properties/sdm:evaluation'],
  // areas ----
  ['item-areas-missing-roles', 'sdm-1.1.0', 'area-roles',
    'An area requires roles.',
    item((d, p) => { p['sdm:areas'] = [{scheme: 'fao_areas', ids: [27]}]; }), '/properties/sdm:areas/0/roles'],
  ['item-areas-roles-empty', 'sdm-1.1.0', 'area-roles-non-empty',
    'area.roles holds at least one role.',
    item((d, p) => { p['sdm:areas'] = [{roles: [], scheme: 'fao_areas'}]; }), '/properties/sdm:areas/0/roles'],
  ['item-areas-object', 'sdm-1.1.0', 'areas-array',
    'sdm:areas is an array of Area Objects, not one object.',
    item((d, p) => { p['sdm:areas'] = {roles: ['mask'], scheme: 'fao_areas'}; }), '/properties/sdm:areas'],
  ['item-areas-ids-type', 'sdm-1.1.0', 'area-ids',
    'area.ids holds strings or integers.',
    item((d, p) => { p['sdm:areas'] = [{roles: ['mask'], gazetteer: 'https://example.org/places', ids: [{id: 27}]}]; }),
    '/properties/sdm:areas/0/ids/0'],
  ['item-areas-closed', 'sdm-1.1.0', 'area-closed',
    'An Area Object accepts only its defined keys; a geometry goes in an asset with role area.',
    item((d, p) => { p['sdm:areas'] = [{roles: ['mask'], geometry: {type: 'Point', coordinates: [0, 0]}}]; }),
    '/properties/sdm:areas/0/geometry'],
  // reviews ----
  ['item-reviews-missing-reviewer', 'sdm-1.1.0', 'review-required',
    'A review requires reviewer and date.',
    item((d, p) => { p['sdm:reviews'] = [{date: '2026-11-20', rating: 4}]; }), '/properties/sdm:reviews/0/reviewer'],
  ['item-reviews-missing-date', 'sdm-1.1.0', 'review-required',
    'A review requires reviewer and date.',
    item((d, p) => { p['sdm:reviews'] = [{reviewer: {name: 'Josiah Carberry'}, rating: 4}]; }), '/properties/sdm:reviews/0/date'],
  ['item-reviews-reviewer-empty', 'sdm-1.1.0', 'reviewer-non-empty',
    'A reviewer holds name, id or affiliation.',
    item((d, p) => { p['sdm:reviews'] = [{reviewer: {}, date: '2026-11-20'}]; }), '/properties/sdm:reviews/0/reviewer'],
  ['item-reviews-email-name', 'sdm-1.1.0', 'reviewer-no-contact',
    'A review holds no contact detail: an @ in reviewer.name is rejected.',
    item((d, p) => { p['sdm:reviews'] = [{reviewer: {name: 'reviewer@example.org'}, date: '2026-11-20'}]; }),
    '/properties/sdm:reviews/0/reviewer/name'],
  ['item-reviews-email-id', 'sdm-1.1.0', 'reviewer-id-url',
    'reviewer.id is an http(s) URL, not a mailto address.',
    item((d, p) => { p['sdm:reviews'] = [{reviewer: {id: 'mailto:reviewer@example.org'}, date: '2026-11-20'}]; }),
    '/properties/sdm:reviews/0/reviewer/id'],
  ['item-reviews-phone', 'sdm-1.1.0', 'reviewer-closed',
    'A Reviewer Object accepts only name, id and affiliation.',
    item((d, p) => { p['sdm:reviews'] = [{reviewer: {name: 'Josiah Carberry', phone: '+1 555 0100'}, date: '2026-11-20'}]; }),
    '/properties/sdm:reviews/0/reviewer/phone'],
  ['item-reviews-rating-range', 'sdm-1.1.0', 'range-review-rating',
    'review.rating is an integer from 1 to 5.',
    item((d, p) => { p['sdm:reviews'] = [{reviewer: {name: 'Josiah Carberry'}, date: '2026-11-20', rating: 6}]; }),
    '/properties/sdm:reviews/0/rating'],
  ['item-reviews-rating-half', 'sdm-1.1.0', 'review-rating-integer',
    'review.rating is a whole number of stars.',
    item((d, p) => { p['sdm:reviews'] = [{reviewer: {name: 'Josiah Carberry'}, date: '2026-11-20', rating: 3.5}]; }),
    '/properties/sdm:reviews/0/rating'],
  ['item-reviews-date', 'sdm-1.1.0', 'review-date',
    'review.date starts with a YYYY-MM-DD day.',
    item((d, p) => { p['sdm:reviews'] = [{reviewer: {name: 'Josiah Carberry'}, date: '20 November 2026'}]; }),
    '/properties/sdm:reviews/0/date'],
  // asset-level fields ----
  ['asset-spatial-key-missing-column', 'sdm-1.1.0', 'spatial-key-column',
    'sdm:spatial_key requires column.',
    item((d, p, a) => { a.data['sdm:spatial_key'] = {scheme: 'h3', resolution: 7}; }), '/assets/data/sdm:spatial_key/column'],
  ['asset-spatial-key-resolution', 'sdm-1.1.0', 'spatial-key-resolution',
    'sdm:spatial_key.resolution is a non-negative integer.',
    item((d, p, a) => { a.data['sdm:spatial_key'] = {column: 'h3', scheme: 'h3', resolution: -1}; }),
    '/assets/data/sdm:spatial_key/resolution'],
  ['asset-diagnostic-type', 'sdm-1.1.0', 'diagnostic-string',
    'sdm:diagnostic is one string, not a list.',
    item((d, p, a) => { a.data['sdm:diagnostic'] = ['roc', 'calibration']; }), '/assets/data/sdm:diagnostic'],
  ['asset-value-column-type', 'sdm-1.1.0', 'value-column-string',
    'sdm:value_column names one column: a string, not a list.',
    item((d, p, a) => { a.data['sdm:value_column'] = ['mean', 'se']; }), '/assets/data/sdm:value_column'],
  ['asset-value-column-empty', 'sdm-1.1.0', 'value-column-non-empty',
    'sdm:value_column is not an empty string.',
    item((d, p, a) => { a.data['sdm:value_column'] = ''; }), '/assets/data/sdm:value_column'],
  ['asset-uncertainty-level-type', 'sdm-1.1.0', 'uncertainty-level-number',
    'sdm:uncertainty_level is a number, not a string.',
    item((d, p, a) => { a.uncertainty = {...uncertaintyAsset('ci_lower'), 'sdm:uncertainty_level': '0.95'}; }),
    '/assets/uncertainty/sdm:uncertainty_level'],
  ['asset-uncertainty-level-percent', 'sdm-1.1.0', 'range-uncertainty-level',
    'sdm:uncertainty_level is a proportion below 1, not a percentage: 95 is out of range.',
    item((d, p, a) => { a.uncertainty = {...uncertaintyAsset('ci_lower'), 'sdm:uncertainty_level': 95}; }),
    '/assets/uncertainty/sdm:uncertainty_level'],
  ['asset-uncertainty-level-zero', 'sdm-1.1.0', 'range-uncertainty-level',
    'The lower bound of sdm:uncertainty_level is exclusive: 0 is out of range.',
    item((d, p, a) => { a.uncertainty = {...uncertaintyAsset('quantile'), 'sdm:uncertainty_level': 0}; }),
    '/assets/uncertainty/sdm:uncertainty_level'],
  ['asset-uncertainty-level-one', 'sdm-1.1.0', 'range-uncertainty-level',
    'The upper bound of sdm:uncertainty_level is exclusive: 1 is out of range.',
    item((d, p, a) => { a.uncertainty = {...uncertaintyAsset('quantile'), 'sdm:uncertainty_level': 1}; }),
    '/assets/uncertainty/sdm:uncertainty_level'],
  // the 1.0.0 schema does not accept 1.1.0 additions ----
  ['item-v1.0.0-richness', 'sdm-1.0.0', 'v1.0.0-enum-response-type',
    'Under the 1.0.0 identifier, richness is not a response type.',
    item((d, p) => { p['sdm:response_type'] = 'richness'; }, SDM_1_0), '/properties/sdm:response_type'],
  ['item-v1.0.0-annual', 'sdm-1.0.0', 'v1.0.0-enum-temporal-interval',
    'Under the 1.0.0 identifier, annual is not a temporal interval.',
    item((d, p) => { p['sdm:temporal_interval'] = 'annual'; }, SDM_1_0), '/properties/sdm:temporal_interval'],
  ['item-v1.0.0-taxa', 'sdm-1.0.0', 'v1.0.0-closed-namespace',
    'Under the 1.0.0 identifier, sdm:taxa is an unknown sdm: key.',
    item((d, p) => { p['sdm:taxa'] = [TAXON]; }, SDM_1_0), '/properties/sdm:taxa'],
  ['item-v1.0.0-predictor-object', 'sdm-1.0.0', 'v1.0.0-predictors-strings',
    'Under the 1.0.0 identifier, sdm:predictors holds plain names only.',
    item((d, p) => { p['sdm:predictors'] = [{name: 'depth'}]; }, SDM_1_0), '/properties/sdm:predictors/0'],
  // diagnostics bundle ----
  ['diagnostics-empty', 'diagnostics-1.1.0', 'diagnostics-any-block',
    'A diagnostics bundle holds response_curves, variable_importance or evaluation.',
    {$schema: DIAGNOSTICS, title: 'Nothing to draw'}, ''],
  ['diagnostics-curve-missing-x', 'diagnostics-1.1.0', 'diagnostics-curve-required',
    'A response curve requires predictor, x and y.',
    bundle(d => delete d.response_curves[0].x), '/response_curves/0/x'],
  ['diagnostics-curve-type-enum', 'diagnostics-1.1.0', 'enum-diagnostics-curve-type',
    'A response curve type is a closed enum (marginal, partial, ale, smooth).',
    bundle(d => { d.response_curves[0].type = 'pdp'; }), '/response_curves/0/type'],
  ['diagnostics-importance-missing-value', 'diagnostics-1.1.0', 'diagnostics-importance-required',
    'A variable importance entry requires predictor and value.',
    bundle(d => delete d.variable_importance[0].value), '/variable_importance/0/value'],
  ['diagnostics-roc-missing-tpr', 'diagnostics-1.1.0', 'diagnostics-roc-required',
    'A ROC curve requires fpr and tpr.',
    bundle(d => delete d.evaluation.roc.tpr), '/evaluation/roc/tpr'],
  ['diagnostics-unequal-lengths', 'diagnostics-1.1.0', 'diagnostics-equal-lengths',
    'The arrays of one curve have equal length. JSON Schema cannot express this: the file passes the schema and fails the reader check.',
    bundle(d => { d.response_curves[0].y = [0.1, 0.6]; }), '/response_curves/0/y', {schema_valid: true}]
];

// write ----
const write = (file, json) => fs.writeFileSync(file, JSON.stringify(json, null, 2));

const fixtures = [];
for (const [folder, list] of [['valid', VALID], ['invalid', INVALID]]) {
  fs.rmSync(path.join(DIR, folder), {recursive: true, force: true});
  fs.mkdirSync(path.join(DIR, folder), {recursive: true});
  for (const [name, schema, rule, description, doc, pointer, extra] of list) {
    if (!SCHEMAS[schema]) throw new Error(`${name}: unknown schema ${schema}`);
    if ('id' in doc) doc.id = name;
    write(path.join(DIR, folder, `${name}.json`), doc);
    fixtures.push({
      path: `${folder}/${name}.json`, schema, valid: folder === 'valid', rule, description,
      ...(folder === 'invalid' ? {error_pointer: pointer} : {}), ...(extra || {})
    });
  }
}
write(path.join(DIR, 'manifest.json'), {
  description: 'Conformance fixtures of the STAC SDM extension. Paths are relative to this file; schema paths to the repository root.',
  version: '1.1.0',
  schemas: SCHEMAS,
  fixtures
});
console.log(`wrote ${fixtures.length} fixtures and manifest.json to ${path.relative(process.cwd(), DIR) || '.'}`);
