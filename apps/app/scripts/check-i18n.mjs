#!/usr/bin/env node
/**
 * Auditoría de i18n de la app (sin dependencias).
 *
 *   node apps/app/scripts/check-i18n.mjs
 *
 * Comprueba que:
 *  1. Los ficheros es y en de cada namespace tienen exactamente las mismas claves (y ningún valor vacío).
 *  2. Cada clave literal usada en el código (`'plan.title' | translate`, `instant('...')`,
 *     propiedades `labelKey: 'x.y'`, etc.) existe en ambos idiomas.
 *  3. Cada prefijo dinámico (`'domain.weekday.' + d`, `` `nutrition.targets.${k}` ``) existe.
 *  4. Los prefijos ligados a enums tienen una traducción para cada valor del enum de `@corner/shared`
 *     (domain.*, onboarding.activityHelp.*), cada motivo de paywall (premium.reasons.*) y cada
 *     `reason`/`code` de error que puede devolver la API o el cliente (errors.*).
 *
 * Sale con código 1 si encuentra algún problema.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { exit, stderr, stdout } from 'node:process';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = join(APP, '..', '..');
const I18N = join(APP, 'public', 'i18n');
const LANGS = ['es', 'en'];

const problems = [];
const fail = (msg) => problems.push(msg);

// ---------- utilidades ----------
function walk(dir, filter) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return walk(p, filter);
    return filter(p) ? [p] : [];
  });
}

function leaves(tree, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix + k;
    if (v !== null && typeof v === 'object') leaves(v, key + '.', out);
    else out.set(key, v);
  }
  return out;
}

function lookup(tree, path) {
  return path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), tree);
}

// ---------- 1. ficheros de traducción ----------
const namespaces = [
  ...readFileSync(join(APP, 'src/app/core/i18n/namespaces.ts'), 'utf8').matchAll(/'([a-z]+)'/g),
].map((m) => m[1]);

const trees = {};
for (const lang of LANGS) {
  trees[lang] = {};
  for (const ns of namespaces) {
    const file = join(I18N, lang, `${ns}.json`);
    let json;
    try {
      json = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      fail(`[${lang}] no se puede leer ${relative(ROOT, file)}: ${e.message}`);
      continue;
    }
    for (const top of Object.keys(json)) {
      if (top !== ns) fail(`[${lang}/${ns}.json] clave raíz "${top}" fuera de su namespace`);
    }
    if (json[ns] !== undefined) trees[lang][ns] = json[ns];
  }
}

const leafMaps = Object.fromEntries(LANGS.map((l) => [l, leaves(trees[l])]));
for (const [a, b] of [
  ['es', 'en'],
  ['en', 'es'],
]) {
  for (const key of leafMaps[a].keys()) {
    if (!leafMaps[b].has(key)) fail(`clave "${key}" está en ${a} pero falta en ${b}`);
  }
}
for (const lang of LANGS) {
  for (const [key, v] of leafMaps[lang]) {
    if (typeof v !== 'string' || v.trim() === '') fail(`[${lang}] "${key}" vacía o no es texto`);
  }
}

function requireLeaf(key, where) {
  for (const lang of LANGS) {
    if (typeof lookup(trees[lang], key) !== 'string') fail(`[${lang}] falta "${key}" (${where})`);
  }
}

function requirePrefix(prefix, where) {
  const p = prefix.replace(/\.$/, '');
  for (const lang of LANGS) {
    const node = lookup(trees[lang], p);
    if (!node || typeof node !== 'object') fail(`[${lang}] falta el grupo "${p}.*" (${where})`);
  }
}

// ---------- 2 y 3. claves usadas en el código ----------
const nsAlt = namespaces.join('|');
const KEY_RE = new RegExp(`^(?:${nsAlt})(?:\\.[A-Za-z0-9_]+)+$`);
const PREFIX_RE = new RegExp(`^(?:${nsAlt})(?:\\.[A-Za-z0-9_]+)*\\.$`);

const sources = walk(join(APP, 'src'), (p) => /\.(ts|html)$/.test(p) && !/\.spec\.ts$/.test(p));
const dynamicPrefixes = new Map(); // prefijo -> primer uso
let staticCount = 0;

for (const file of sources) {
  const text = readFileSync(file, 'utf8');
  const rel = relative(APP, file);
  // Literales '...' y "..." (los de plantilla se tratan aparte).
  for (const m of text.matchAll(/'([^'\n\\]*)'|"([^"\n\\]*)"/g)) {
    const s = m[1] ?? m[2];
    const line = text.slice(0, m.index).split('\n').length;
    const where = `${rel}:${line}`;
    if (KEY_RE.test(s)) {
      // `d.key + 'Label'`: la clave literal puede ser un grupo si se concatena después.
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 3);
      if (/^\s*\+/.test(after) && !PREFIX_RE.test(s)) {
        if (!dynamicPrefixes.has(s + '.')) dynamicPrefixes.set(s, where);
        continue;
      }
      staticCount++;
      requireLeaf(s, where);
    } else if (PREFIX_RE.test(s)) {
      if (!dynamicPrefixes.has(s)) dynamicPrefixes.set(s, where);
    }
  }
  // Literales de plantilla: `ns.a.b` o `ns.a.${x}...`
  for (const m of text.matchAll(/`([^`]*)`/g)) {
    const s = m[1];
    const line = text.slice(0, m.index).split('\n').length;
    const where = `${rel}:${line}`;
    const head = s.split('${')[0];
    if (s.includes('${')) {
      if (PREFIX_RE.test(head) && !dynamicPrefixes.has(head)) dynamicPrefixes.set(head, where);
    } else if (KEY_RE.test(s)) {
      staticCount++;
      requireLeaf(s, where);
    }
  }
}

for (const [prefix, where] of dynamicPrefixes) {
  if (prefix.endsWith('.')) requirePrefix(prefix, where);
  else {
    // literal concatenado con un sufijo: debe existir como hoja o como grupo
    for (const lang of LANGS) {
      if (lookup(trees[lang], prefix) === undefined) fail(`[${lang}] falta "${prefix}" (${where})`);
    }
  }
}

// ---------- 4. prefijos ligados a enums ----------
const sharedSrc = join(ROOT, 'packages/shared/src');
const enums = {};
for (const file of walk(sharedSrc, (p) => p.endsWith('.ts') && !p.endsWith('.test.ts'))) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/export const (\w+) = \[([^\]]*)\] as const/g)) {
    enums[m[1]] = [...m[2].matchAll(/'([A-Z0-9_]+)'/g)].map((x) => x[1]);
  }
}

const ENUM_PREFIXES = {
  'domain.goal': 'TrainingGoals',
  'domain.level': 'Levels',
  'domain.difficulty': 'Difficulties',
  'domain.sex': 'Sexes',
  'domain.activity': 'ActivityLevels',
  'domain.category': 'ExerciseCategories',
  'domain.measure': 'MeasureTypes',
  'domain.focus': 'SessionFocuses',
  'domain.block': 'SessionBlocks',
  'domain.muscle': 'Muscles',
  'domain.equipment': 'Equipment',
  'domain.wikiCategory': 'WikiCategories',
  'domain.evidence': 'EvidenceLevels',
  'domain.wada': 'WadaStatuses',
  'domain.diet': 'DietRestrictions',
  'onboarding.activityHelp': 'ActivityLevels',
};
for (const [prefix, enumName] of Object.entries(ENUM_PREFIXES)) {
  const values = enums[enumName];
  if (!values?.length) {
    fail(`enum ${enumName} no encontrado en packages/shared`);
    continue;
  }
  for (const v of values) requireLeaf(`${prefix}.${v}`, `enum ${enumName}`);
}
for (let d = 1; d <= 7; d++) requireLeaf(`domain.weekday.${d}`, 'día de la semana (1-7)');

// errors.*: reason/code que puede devolver la API (DomainError y HttpError) y los del cliente.
const apiFiles = walk(
  join(ROOT, 'apps/api/src'),
  (p) => p.endsWith('.ts') && !p.endsWith('.test.ts'),
);
const errorKeys = new Set(['NETWORK_ERROR', 'HTTP_ERROR', 'UNKNOWN_ERROR', 'INTERNAL_ERROR']);
const premiumReasons = new Set(['DEFAULT']);
const STR = String.raw`(?:'[^']*'|"[^"]*"|\x60[^\x60]*\x60)`;
const domainErrRe = new RegExp(
  String.raw`new (\w+Error)\(\s*${STR}\s*,\s*'([A-Z][A-Z0-9_]+)'`,
  'g',
);
for (const file of apiFiles) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/readonly code = '([A-Z_]+)'/g)) errorKeys.add(m[1]);
  for (const m of text.matchAll(/new HttpError\(\s*\d+\s*,\s*'([A-Z_]+)'/g)) errorKeys.add(m[1]);
  // Helpers del tipo `throw unauthorized('REASON')`.
  for (const m of text.matchAll(/throw [a-z]\w*\(\s*'([A-Z][A-Z0-9_]+)'\s*\)/g))
    errorKeys.add(m[1]);
  for (const m of text.matchAll(domainErrRe)) {
    if (m[1] === 'HttpError') continue;
    if (m[1] === 'PremiumRequiredError') premiumReasons.add(m[2]);
    else errorKeys.add(m[2]);
  }
}
for (const k of errorKeys)
  requireLeaf(`errors.${k}`, 'reason/code de error de la API o del cliente');

// premium.reasons.*: motivos 402 de la API y funciones que la app bloquea con paywall.open('X').
for (const file of sources) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\.open\(\s*'([A-Z_]+)'\s*\)/g)) premiumReasons.add(m[1]);
}
// Las funciones del plan gratis nunca devuelven 402: no necesitan texto de paywall.
const freeBlock = readFileSync(join(sharedSrc, 'entitlements.ts'), 'utf8').match(
  /const FREE[^=]*=\s*\{\s*features:\s*\[([^\]]*)\]/,
);
for (const m of (freeBlock?.[1] ?? '').matchAll(/'([A-Z_]+)'/g)) premiumReasons.delete(m[1]);
for (const r of premiumReasons) requireLeaf(`premium.reasons.${r}`, 'motivo de paywall');

// ---------- resultado ----------
const summary =
  `${namespaces.length} namespaces, ${leafMaps.es.size} claves (es) / ${leafMaps.en.size} (en), ` +
  `${staticCount} usos literales, ${dynamicPrefixes.size} prefijos dinámicos, ` +
  `${errorKeys.size} errores, ${premiumReasons.size} motivos de paywall`;
if (problems.length) {
  const unique = [...new Set(problems)];
  stderr.write(unique.map((p) => `  ✗ ${p}`).join('\n') + '\n');
  stderr.write(`\ni18n: ${unique.length} problema(s). ${summary}\n`);
  exit(1);
}
stdout.write(`i18n OK: ${summary}\n`);
