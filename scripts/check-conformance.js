#!/usr/bin/env node
// assert every verdict in conformance/manifest.json: each fixture is validated against the schema the
// manifest names for it (a diagnostics bundle also against the equal-length reader checks); a valid fixture
// must pass, an invalid one must fail with an error located at its error_pointer. also checks that the
// manifest and the fixture folders list the same files.
const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');
const {lengthErrors} = require('./check-diagnostics.js');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'conformance');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const escape = key => String(key).replace(/~/g, '~0').replace(/\//g, '~1');
const parent = pointer => pointer.slice(0, pointer.lastIndexOf('/'));

// where an ajv error points: the key itself for a missing or an unknown key, else the instance
function errorPointer(e) {
  if (e.keyword === 'required') return `${e.instancePath}/${escape(e.params.missingProperty)}`;
  if (e.keyword === 'additionalProperties') return `${e.instancePath}/${escape(e.params.additionalProperty)}`;
  return e.instancePath;
}

// a rule that forbids keys together (not) is reported on the object that holds them
const located = (errors, pointer) => errors.some(e =>
  errorPointer(e) === pointer || (e.keyword === 'not' && e.instancePath === parent(pointer)));

function main() {
  const manifest = read(path.join(DIR, 'manifest.json'));
  const ajv = new Ajv({allErrors: true, strict: false});
  const validators = {};
  const problems = [];

  for (const [key, schema] of Object.entries(manifest.schemas)) {
    const json = read(path.join(ROOT, schema.path));
    if (json.$id.replace(/#$/, '') !== schema.id) problems.push(`schema ${key}: $id is ${json.$id}, manifest says ${schema.id}`);
    validators[key] = ajv.compile(json);
  }

  // the manifest and the folders agree ----
  const listed = manifest.fixtures.map(f => f.path).sort();
  const onDisk = ['valid', 'invalid']
    .flatMap(d => fs.readdirSync(path.join(DIR, d)).filter(f => f.endsWith('.json')).map(f => `${d}/${f}`))
    .sort();
  onDisk.filter(f => !listed.includes(f)).forEach(f => problems.push(`${f}: not in the manifest`));
  listed.filter(f => !onDisk.includes(f)).forEach(f => problems.push(`${f}: in the manifest but not on disk`));
  listed.filter((f, i) => listed.indexOf(f) !== i).forEach(f => problems.push(`${f}: listed twice`));

  // every verdict ----
  for (const f of manifest.fixtures) {
    const validate = validators[f.schema];
    if (!validate) {
      problems.push(`${f.path}: unknown schema ${f.schema}`);
      continue;
    }
    if (f.path.split('/')[0] !== (f.valid ? 'valid' : 'invalid')) problems.push(`${f.path}: folder disagrees with valid=${f.valid}`);
    if (!f.rule || !f.description) problems.push(`${f.path}: rule and description are required`);
    if (!fs.existsSync(path.join(DIR, f.path))) continue;
    const doc = read(path.join(DIR, f.path));
    const schemaOk = validate(doc);
    let errors = validate.errors || [];
    // a diagnostics bundle that passes its schema still has to pass the reader checks
    if (schemaOk && f.schema.startsWith('diagnostics')) {
      errors = lengthErrors(doc).map(m => ({keyword: 'length', instancePath: m.split(':')[0], message: m}));
    }
    const ok = errors.length === 0;
    if ('schema_valid' in f && f.schema_valid !== schemaOk) problems.push(`${f.path}: schema_valid is ${f.schema_valid}, the schema says ${schemaOk}`);
    if (f.valid && !ok) {
      problems.push(`${f.path}: expected valid, got ${errors.map(e => `${errorPointer(e)} ${e.message}`).join('; ')}`);
    } else if (!f.valid && ok) {
      problems.push(`${f.path}: expected invalid (${f.rule}), but it validates`);
    } else if (!f.valid && typeof f.error_pointer !== 'string') {
      problems.push(`${f.path}: an invalid fixture needs an error_pointer`);
    } else if (!f.valid && !located(errors, f.error_pointer)) {
      problems.push(`${f.path}: no error at "${f.error_pointer}"; errors at ${[...new Set(errors.map(errorPointer))].join(', ')}`);
    }
  }

  const n = manifest.fixtures.length;
  const nValid = manifest.fixtures.filter(f => f.valid).length;
  problems.forEach(p => console.error(`x ${p}`));
  console.log(`Conformance fixtures: ${n} (${nValid} valid, ${n - nValid} invalid), problems: ${problems.length}`);
  return problems.length ? 1 : 0;
}

process.exit(main());
