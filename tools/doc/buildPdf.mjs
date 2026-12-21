// Turn docs/DESIGN.md into the submission PDF with headless Chrome.
// Usage: npm run doc:pdf -- [output.pdf]
// Blanks still marked 【…】 are highlighted in red so none slip through.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { marked } from 'marked';

const root = resolve(dirname(new URL(import.meta.url).pathname), '../..');
const src = resolve(root, 'docs/DESIGN.md');
// --final: leave 【姓名】 as plain text so it can be replaced in a PDF editor; other blanks stay red.
const final = process.argv.includes('--final');
const outArg = process.argv.slice(2).find((a) => !a.startsWith('--'));
const out = resolve(outArg || resolve(root, 'submission/AI遊戲設計師實作題_說明_草稿.pdf'));
const htmlPath = resolve(root, 'node_modules/.cache/doc/design.html');

const md = readFileSync(src, 'utf8');
let body = marked.parse(md, { breaks: true });
body = body.replace(/【[^】]*】/g, (m) => (final && m === '【姓名】' ? m : `<mark>${m}</mark>`));
const blanks = md.match(/【[^】]*】/g) || [];

const html = `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<base href="${pathToFileURL(resolve(root, 'docs')).href}/">
<title>失眠夜 Sleepless Night・設計說明</title>
<style>
  @page { size: A4; margin: 16mm 15mm 18mm; }
  body { font-family: "PingFang TC", "Heiti TC", "Noto Sans TC", sans-serif; font-size: 10.5pt; line-height: 1.65; color: #1d1d28; }
  h1 { font-size: 21pt; margin: 0 0 4pt; }
  h2 { font-size: 15pt; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 2px solid #5b5fc7; break-after: avoid; }
  h3 { font-size: 12pt; margin: 12pt 0 4pt; break-after: avoid; }
  p, li { orphans: 2; widows: 2; }
  ul, ol { padding-left: 18pt; margin: 4pt 0; }
  table { border-collapse: collapse; width: 100%; margin: 6pt 0 8pt; font-size: 9.5pt; break-inside: auto; }
  tr { break-inside: avoid; }
  th, td { border: 1px solid #c9cbe0; padding: 4pt 6pt; text-align: left; vertical-align: top; }
  th { background: #eceefb; }
  blockquote { margin: 8pt 0; padding: 6pt 10pt; background: #f4f4fb; border-left: 3px solid #5b5fc7; }
  code { font-family: Menlo, monospace; font-size: 8.8pt; background: #f1f1f6; padding: 0 3pt; border-radius: 3px; }
  img { max-width: 100%; display: block; margin: 6pt auto; break-inside: avoid; }
  a { color: #3c46b4; word-break: break-all; }
  hr { border: 0; margin: 0; }
  mark { background: #ffd9d9; color: #b00020; padding: 0 2pt; }
</style></head><body>${body}</body></html>`;

mkdirSync(dirname(htmlPath), { recursive: true });
mkdirSync(dirname(out), { recursive: true });
writeFileSync(htmlPath, html);

const chrome = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].find((p) => existsSync(p));
if (!chrome) throw new Error('Google Chrome not found');
execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer',
  `--print-to-pdf=${out}`, pathToFileURL(htmlPath).href], { stdio: 'ignore' });

console.log(`PDF: ${out}`);
console.log(blanks.length ? `⚠ ${blanks.length} blank(s) still marked 【…】 (highlighted in red)` : '✓ no blanks left');
