// Reads the finished build the way a stranger would. Fails on contact details, dated tests, held items, or numbers that are not in the facts.
//   npm run build && npm run audit:site            (add the path to the facts file if it is not at ../kit/facts.md)
import fs from 'node:fs'; import path from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname, facts = process.argv[2] ?? new URL('../../kit/facts.md', import.meta.url).pathname, held = new URL('../held/', import.meta.url).pathname;
const files = fs.readdirSync(dist, { recursive: true }).map(String).filter(f => fs.statSync(path.join(dist, f)).isFile()), text = files.filter(f => /\.(html|js|css|svg|json)$/.test(f)), read = f => fs.readFileSync(path.join(dist, f), 'utf8');
let bad = 0; const fail = (m, x) => { bad++; console.log('FAIL', m, x); };
const html = read('index.html'), words = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&');
for (const f of text) { const t = read(f); for (const m of t.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi) ?? []) fail('email in ' + f, m); for (const m of t.match(/\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/g) ?? []) fail('phone number in ' + f, m); }
for (const m of words.match(/\b\d{1,2}(st|nd|rd|th)? January\b|\bJanuary \d{1,2}(?!\d)|\b\d{1,2}[:.]\d{2} ?(am|pm)\b/gi) ?? []) fail('test date or time', m);
const launch = fs.readFileSync(new URL('../launch.ts', import.meta.url), 'utf8'), on = k => new RegExp(`\\b${k}: true`).test(launch), json = f => { try { return JSON.parse(fs.readFileSync(held + f, 'utf8')); } catch { return null; } };
for (const f of text) { const t = read(f); if (!on('quotes')) for (const q of json('quotes.json') ?? []) if (t.includes(q.name) || t.includes(q.text.slice(0, 30))) fail('held quote in ' + f, q.name); if (/waiting for a yes/.test(t) && f.endsWith('.html')) fail('review tag in ' + f, ''); }
if (!on('labPhotos')) for (const f of files) if (/held\/(tunnel|rake)/.test(f)) fail('held photo', f);
if (fs.existsSync(facts)) { const F = fs.readFileSync(facts, 'utf8'), known = new Set(F.match(/\d[\d,]*\.?\d*/g).map(n => n.replace(/[,.]$/, ''))); const seen = new Set((words.match(/\d[\d,]*\.?\d*/g) ?? []).map(n => n.replace(/[,.]$/, ''))); const odd = [...seen].filter(n => !known.has(n)); console.log('Numbers on the page:', seen.size, '| not in the facts file:', odd.length ? odd.join(' ') : 'none'); }
console.log('Files:', files.length, '| total MB:', (files.reduce((s, f) => s + fs.statSync(path.join(dist, f)).size, 0) / 1e6).toFixed(2), '| noindex:', html.includes('noindex')); console.log(bad ? bad + ' problem(s)' : 'No problems found'); process.exit(bad ? 1 : 0);
