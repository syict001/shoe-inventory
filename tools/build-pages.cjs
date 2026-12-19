'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const targets = require('../src/config/entries.cjs');
const root = path.join(__dirname, '..');
const token = /@@SHOE:([\w./-]+)#([\w-]+)@@\n/g;
const hash = script => "'sha256-" + createHash('sha256').update(script).digest('base64') + "'";

function readSections(source, file) {
  const parts = [...source.matchAll(/^\/\* @shoe-part ([\w-]+) \*\/\n/gm)];
  const sectionEnd = '/* @shoe-end */\n';
  if (!source.endsWith(sectionEnd)) throw new Error('Missing source end marker: ' + file);
  const map = new Map();
  for (const [i, part] of parts.entries()) {
    if (map.has(part[1])) throw new Error('Duplicate source section: ' + file + '#' + part[1]);
    const start = part.index + part[0].length;
    const end = parts[i + 1]?.index ?? (source.length - sectionEnd.length);
    map.set(part[1], source.slice(start, end - 1));
  }
  return map;
}

function build(entry, coverage) {
  if (!Object.hasOwn(targets, entry)) throw new Error('Unknown page entry: ' + entry);
  const raw = fs.readFileSync(path.join(root, targets[entry]), 'utf8');
  const templateEnd = '<!-- @shoe-template-end -->\n';
  if (!raw.endsWith(templateEnd)) throw new Error('Missing template end marker: ' + entry);
  const template = raw.slice(0, -templateEnd.length);
  const cache = coverage?.cache ?? new Map();
  function section(file, id) {
    const resolved = path.resolve(root, 'src', file);
    if (!resolved.startsWith(path.join(root, 'src') + path.sep)) throw new Error('Invalid source path: ' + file);
    if (!cache.has(file)) {
      const source = fs.readFileSync(resolved, 'utf8');
      cache.set(file, readSections(source, file));
    }
    coverage?.used.add(file + '#' + id);
    const result = cache.get(file).get(id);
    if (result === undefined) throw new Error('Missing source section: ' + file + '#' + id);
    const closeTag = file.endsWith('.css') ? /<\/style\b/i : /<\/script\b/i;
    if (closeTag.test(result)) {
      throw new Error('Source section closes an inline block: ' + file + '#' + id);
    }
    return result;
  }
  const meta = /(<meta\s+http-equiv="Content-Security-Policy"[^>]*>)/i;
  let html = template.replace(token, (_match, file, id) => section(file, id));
  if (html.includes('@@SHOE:')) throw new Error('Unresolved template marker: ' + entry);
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => hash(m[1]));
  let i = 0;
  if (!meta.test(html)) throw new Error('Missing Content Security Policy: ' + entry);
  html = html.replace(meta, (_match, tag) =>
    tag.replace(/'sha256-[A-Za-z0-9+/=]+'/g, () => hashes[i++] ?? "'missing-script-hash'")
  );
  if (i !== hashes.length) throw new Error('Script or CSP hash count mismatch: ' + entry);
  return html;
}

function buildAll() {
  const coverage = {cache: new Map(), used: new Set()};
  const pages = Object.keys(targets).map(entry => [entry, build(entry, coverage)]);
  const unused = [];
  const sourceRoot = path.join(root, 'src');
  function scan(dir) {
    for (const item of fs.readdirSync(dir, {withFileTypes:true})) {
      const resolved = path.join(dir, item.name);
      if (item.isDirectory()) {scan(resolved); continue;}
      if (!item.isFile() || !/\.(?:js|css)$/.test(item.name)) continue;
      const file = path.relative(sourceRoot, resolved).split(path.sep).join('/');
      const source = fs.readFileSync(resolved, 'utf8');
      if (!source.includes('/* @shoe-part ')) continue;
      const sections = coverage.cache.get(file) ?? readSections(source, file);
      for (const id of sections.keys()) if (!coverage.used.has(file + '#' + id)) unused.push(file + '#' + id);
    }
  }
  scan(sourceRoot);
  if (unused.length) throw new Error('Unreferenced source parts:\n' + unused.sort().join('\n'));
  return pages;
}

function run(mode = '--check') {
  if (!['--write', '--check'].includes(mode)) throw new Error('Use --write or --check');
  const pages = buildAll();
  for (const [entry, next] of pages) {
    const filename = path.join(root, entry);
    if (fs.readFileSync(filename, 'utf8') === next) continue;
    if (mode === '--write') {
      fs.writeFileSync(filename, next);
    } else {
      console.error(entry + ' is stale. Run node tools/build-pages.cjs --write');
      process.exitCode = 1;
    }
  }
}
if (require.main === module) run(process.argv[2]);
module.exports = {build, buildAll, run};
