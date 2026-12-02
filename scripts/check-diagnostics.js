#!/usr/bin/env node
// validate diagnostics bundles against json-schema/diagnostics.json, then make the reader checks the schema
// cannot express (arrays of one curve have equal length). usage: node scripts/check-diagnostics.js [files...]
// with no arguments it checks every examples/diagnostics/*.json.
const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');

const ROOT = path.join(__dirname, '..');
const SCHEMA = path.join(ROOT, 'json-schema', 'diagnostics.json');

// arrays that must be as long as the first one named, per object ----
const PAIRED = {
  response_curve: ['x', 'y', 'lower', 'upper', 'density'],
  roc: ['fpr', 'tpr', 'thresholds'],
  precision_recall: ['recall', 'precision', 'thresholds'],
  calibration: ['predicted', 'observed', 'n']
};

function unequal(obj, keys, where) {
  if (obj === null || typeof obj !== 'object' || !Array.isArray(obj[keys[0]])) return [];
  const n = obj[keys[0]].length;
  return keys.slice(1)
    .filter(k => Array.isArray(obj[k]) && obj[k].length !== n)
    .map(k => `${where}/${k}: length ${obj[k].length}, expected ${n} (as ${keys[0]})`);
}

// the equal-length rules of a bundle; returns a list of messages, empty when all hold
function lengthErrors(bundle) {
  const errors = [];
  (Array.isArray(bundle.response_curves) ? bundle.response_curves : []).forEach((c, i) => {
    errors.push(...unequal(c, PAIRED.response_curve, `/response_curves/${i}`));
  });
  const ev = bundle.evaluation || {};
  for (const k of ['roc', 'precision_recall', 'calibration']) {
    errors.push(...unequal(ev[k], PAIRED[k], `/evaluation/${k}`));
  }
  return errors;
}

function main(files) {
  const ajv = new Ajv({allErrors: true, strict: false});
  const validate = ajv.compile(JSON.parse(fs.readFileSync(SCHEMA, 'utf8')));
  if (files.length === 0) {
    const dir = path.join(ROOT, 'examples', 'diagnostics');
    files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => path.join(dir, f));
  }
  if (files.length === 0) {
    console.error('no diagnostics bundle found');
    return 1;
  }
  let failed = 0;
  for (const file of files) {
    const bundle = JSON.parse(fs.readFileSync(file, 'utf8'));
    const errors = validate(bundle)
      ? lengthErrors(bundle)
      : validate.errors.map(e => `${e.instancePath || '/'}: ${e.message}`);
    console.log(`- ${path.relative(ROOT, file)}: ${errors.length ? 'invalid' : 'valid'}`);
    errors.forEach(e => console.log(`    ${e}`));
    if (errors.length) failed++;
  }
  console.log(`Diagnostics bundles: ${files.length}, invalid: ${failed}`);
  return failed ? 1 : 0;
}

module.exports = {lengthErrors};

if (require.main === module) process.exit(main(process.argv.slice(2)));
