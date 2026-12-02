import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';

const cfg = JSON.parse(await readFile(new URL('./config.json', import.meta.url), 'utf8'));
const lhVersion = JSON.parse(await readFile(new URL('../node_modules/lighthouse/package.json', import.meta.url), 'utf8')).version;
const out = fileURLToPath(new URL('./reports/', import.meta.url));
await mkdir(out, { recursive: true });

const up = async () => { try { return (await fetch(cfg.baseUrl)).ok; } catch { return false; } };
let server;
if (!(await up())) {
  server = spawn('npm', ['run', 'preview'], { stdio: 'ignore', shell: true });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const summary = [];
const chrome = await launch({ chromeFlags: ['--headless=new', '--no-sandbox'] });
try {
  for (const page of cfg.pages) {
    for (const profile of cfg.profiles) {
      const runs = [];
      for (let i = 1; i <= cfg.runs; i++) {
        const flags = { port: chrome.port, output: ['html', 'json'], logLevel: 'error', formFactor: profile, screenEmulation: profile === 'desktop' ? { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false } : undefined };
        const res = await lighthouse(`${cfg.baseUrl}${page.path}`, flags, profile === 'desktop' ? (await import('lighthouse/core/config/desktop-config.js')).default : undefined);
        const base = join(out, `${page.name}-${profile}-run${i}`);
        await writeFile(`${base}.html`, res.report[0]);
        await writeFile(`${base}.json`, res.report[1]);
        const c = res.lhr.categories, a = res.lhr.audits;
        runs.push({ performance: Math.round(c.performance.score * 100), accessibility: Math.round(c.accessibility.score * 100), 'best-practices': Math.round(c['best-practices'].score * 100), seo: Math.round(c.seo.score * 100), lcp: a['largest-contentful-paint'].numericValue, cls: a['cumulative-layout-shift'].numericValue, tbt: a['total-blocking-time'].numericValue });
      }
      const keys = Object.keys(runs[0]);
      const med = Object.fromEntries(keys.map((k) => [k, median(runs.map((r) => r[k]))]));
      summary.push({ page: page.name, profile, runs, median: med, passes: Object.entries(cfg.targets).every(([k, t]) => med[k] >= t) });
    }
  }
} finally {
  await chrome.kill();
  server?.kill();
}

const env = { lighthouse: lhVersion, node: process.version, os: `${os.type()} ${os.release()}`, cpus: os.cpus().length, date: new Date().toISOString(), config: cfg };
await writeFile(join(out, 'summary.json'), JSON.stringify({ env, summary }, null, 2));
const row = (s) => `| ${s.page} | ${s.profile} | ${s.median.performance} | ${s.median.accessibility} | ${s.median['best-practices']} | ${s.median.seo} | ${Math.round(s.median.lcp)} ms | ${s.median.cls.toFixed(3)} | ${Math.round(s.median.tbt)} ms |`;
await writeFile(join(out, 'summary.md'), `# Lighthouse (mediana de ${cfg.runs} execuções)\n\n| Página | Perfil | Perf | A11y | BP | SEO | LCP | CLS | TBT |\n|---|---|---|---|---|---|---|---|---|\n${summary.map(row).join('\n')}\n`);
console.log(await readFile(join(out, 'summary.md'), 'utf8'));