import fs from 'node:fs'; import path from 'node:path';
import type { Plugin } from 'vite';
import { content } from '../content'; import { launch } from '../launch'; import results from '../results.json'; import { render, type Held } from './render';

const HELD = path.resolve(import.meta.dirname, '../held'), json = (f: string) => { try { return JSON.parse(fs.readFileSync(path.join(HELD, f), 'utf8')); } catch { return null; } };
const PHOTO: Record<string, () => boolean> = { 'tunnel.webp': () => launch.labPhotos, 'rake.webp': () => launch.labPhotos, 'lab.webp': () => launch.labPhotos, 'team.webp': () => launch.groupPhoto };
const allowed = (f: string) => (PHOTO[f] ?? (() => launch.teamPhotos))();

/** Git must never see an item before its switch is on, because the repository is public too. */
function guard() {
  const lines = ['node_modules/', 'dist/', 'dist-review/', '.DS_Store', '', '# Written by the build from launch.ts. Do not edit below this line.'];
  if (!launch.quotes) lines.push('held/quotes.json'); lines.push('held/names.json');
  for (const f of new Set(['tunnel.webp', 'rake.webp', 'lab.webp', 'team.webp', 'daksh.webp', 'shaan.webp', 'shaurya.webp'])) if (!allowed(f)) lines.push('held/photos/' + f);
  const file = path.resolve(HELD, '../.gitignore'), next = lines.join('\n') + '\n'; if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== next) fs.writeFileSync(file, next);
}

export function site(review: boolean): Plugin {
  const photos = fs.existsSync(path.join(HELD, 'photos')) ? fs.readdirSync(path.join(HELD, 'photos')).filter(f => f.endsWith('.webp')) : [];
  const held: Held = { quotes: json('quotes.json') ?? [], photos }; guard();
  const missing = [launch.quotes && !held.quotes.length && 'held/quotes.json', launch.labPhotos && !photos.includes('tunnel.webp') && 'held/photos/tunnel.webp', launch.labPhotos && !photos.includes('rake.webp') && 'held/photos/rake.webp', launch.labPhotos && !photos.includes('lab.webp') && 'held/photos/lab.webp', launch.groupPhoto && !photos.includes('team.webp') && 'held/photos/team.webp'].filter(Boolean);
  if (missing.length) throw new Error(`A launch switch is on but its file is missing: ${missing.join(', ')}`);
  return {
    name: 'aero-site',
    transformIndexHtml: { order: 'pre', handler: html => html.replace('<!--app-->', () => render(launch, results as any, held, review)).replace(/%title%/g, content.meta.title).replace(/%description%/g, content.meta.description).replace(/%share%/g, (launch.siteUrl ? launch.siteUrl.replace(/\/?$/, '/') : './') + 'img/share.jpg').replace('<!--robots-->', launch.noindex ? '<meta name="robots" content="noindex">' : '') },
    configureServer(s) { s.middlewares.use((req, res, next) => { const m = /\/held\/([\w-]+\.webp)/.exec(req.url ?? ''); if (!m || !photos.includes(m[1])) return next(); res.setHeader('content-type', 'image/webp'); fs.createReadStream(path.join(HELD, 'photos', m[1])).pipe(res); }); },
    generateBundle() { for (const f of photos) if (review || allowed(f)) this.emitFile({ type: 'asset', fileName: 'held/' + f, source: fs.readFileSync(path.join(HELD, 'photos', f)) }); },
    closeBundle() { if (!review && !launch.wordsApproved) console.warn('\n  WARNING: wordsApproved is off in launch.ts. The team has not signed off the copy, mission, vision and values yet.\n'); },
  };
}
