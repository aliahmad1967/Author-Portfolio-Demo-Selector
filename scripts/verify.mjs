import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.html')) htmlFiles.push(full);
  }
}

walk(distDir);

const errors = [];

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const rel = path.relative(distDir, file);

  if (!html.includes('<html lang="ar" dir="rtl">')) {
    errors.push(`${rel}: missing lang="ar" dir="rtl"`);
  }
  if (!html.includes('id="main-content"')) {
    errors.push(`${rel}: missing #main-content landmark`);
  }
  if (!html.includes('rel="canonical"') && rel !== '404.html') {
    errors.push(`${rel}: missing canonical URL`);
  }
  if (!html.includes('rel="icon"')) {
    errors.push(`${rel}: missing favicon`);
  }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicateIds.length > 0) {
    errors.push(`${rel}: duplicate IDs ${[...new Set(duplicateIds)].join(', ')}`);
  }
  if (/<img\b(?![^>]*\balt=)[^>]*>/i.test(html)) {
    errors.push(`${rel}: image without alt attribute`);
  }
  const anchorBlocks = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
  const buttonBlocks = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/gi) || [];
  if (
    anchorBlocks.some((b) => /<button\b/i.test(b)) ||
    buttonBlocks.some((b) => /<a\b/i.test(b))
  ) {
    errors.push(`${rel}: nested interactive elements detected`);
  }

  const dir = path.dirname(file);
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (ref.startsWith('http') || ref.startsWith('#') || ref.startsWith('mailto:')) continue;
    const cleanRef = decodeURIComponent(ref.split('#')[0]);
    const target = cleanRef.startsWith('/')
      ? path.resolve(distDir, `.${cleanRef}`)
      : path.resolve(dir, cleanRef);
    if (!fs.existsSync(target)) {
      errors.push(`${rel}: broken reference ${ref}`);
    }
  }
}

if (!fs.existsSync(path.join(distDir, 'robots.txt'))) {
  errors.push('missing robots.txt');
}
if (!fs.existsSync(path.join(distDir, 'sitemap.xml'))) {
  errors.push('missing sitemap.xml');
}
if (!fs.existsSync(path.join(distDir, '404.html'))) {
  errors.push('missing 404.html');
}

const css = fs.readFileSync(path.join(rootDir, 'src', 'styles.css'), 'utf8');
const hexes = [...new Set(css.match(/#[0-9a-fA-F]{3,8}/g) || [])].map((h) => h.toUpperCase());
const allowedHexes = new Set([
  // Light palette
  '#000000',
  '#1970F0',
  '#5F7285',
  '#0095EB',
  '#DFDFDF',
  '#FFFFFF',
  // Dark palette
  '#0B1118',
  '#121A23',
  '#27323F',
  '#E8EEF5',
  '#9AAABB',
  '#4C9EF5',
  '#66B2F7',
]);
const disallowedHexes = hexes.filter((h) => !allowedHexes.has(h));
if (disallowedHexes.length > 0) {
  errors.push(`Disallowed CSS hex colors: ${disallowedHexes.join(', ')}`);
}

const borderRadii = [...css.matchAll(/border-radius:\s*([^;]+);/g)].map((m) => m[1].trim());
const badRadii = borderRadii.filter((r) => r !== 'var(--radius-sm)' && r !== '0' && r !== '100%');
if (badRadii.length > 0) {
  errors.push(`Disallowed border-radius values: ${badRadii.join(', ')}`);
}

for (const state of [':hover', ':focus-visible', ':disabled']) {
  if (!css.includes(state)) {
    errors.push(`Missing interactive state ${state} in styles.css`);
  }
}

console.log(`Verified ${htmlFiles.length} HTML pages`);
console.log(`CSS hex tokens: ${hexes.join(', ')}`);
console.log(`Border-radius tokens: ${[...new Set(borderRadii)].join(', ')}`);

if (errors.length > 0) {
  console.error('Verification failed:\n' + errors.join('\n'));
  process.exit(1);
}

console.log('ALL VERIFICATION CHECKS PASSED');
