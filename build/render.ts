// Turns content.ts into plain HTML at build time, so every word is on the page before any script runs.
import { content as T } from '../content';
import type { Launch } from '../launch';
import pred from '../src/data/predictions.json';
import { phone } from './phone';

export interface Held { quotes: { text: string; name: string; who: string }[]; tunnel: string; photos: string[] }
type Results = typeof import('../results.json');
const esc = (s: string) => s.replace(/&(?!\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const p = (s: string, c = '') => `<p${c ? ` class="${c}"` : ''}>${esc(s)}</p>`;

export function render(L: Launch, R: Results, H: Held, review: boolean) {
  const base = './', img = (f: string, alt: string, w: number, h: number, extra = '') => `<img src="${base}${f}" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async" ${extra}>`;
  const tag = (s: string) => `<span class="tag">${esc(s)}</span>`, wait = (what: string) => `<span class="wait">${esc(what)}: ${T.ui.waiting}</span>`;
  /** Shown if the switch is on; shown with a tag in review; absent from a public build otherwise. */
  const held = (on: boolean, what: string, html: () => string) => on ? html() : review ? `<div class="held">${wait(what)}${html()}</div>` : '';
  const beat = (id: string, body: string, o: { cls?: string; label?: string; tall?: number } = {}) =>
    `<div class="beat ${o.cls ?? ''}" data-beat="${id}"${o.label ? ` data-label="${esc(o.label)}"` : ''}${o.tall ? ` style="--tall:${o.tall}"` : ''}><img class="poster" data-src="${base}img/still/${id}.webp" alt="" hidden><div class="stage">${body}</div></div>`;
  const words = (h: string, body: string, tagName = 'h3') => `<div class="words"><${tagName}>${esc(h)}</${tagName}>${body}</div>`;
  const U = T.ui, lab = L.labPhotos || review, group = (L.groupPhoto || review) && H.photos.includes('team.webp'), u = pred.peak_lift_to_drag as Record<string, { re_50000: number; re_100000: number }>;

  const open = `<section id="open" class="scene night">${beat('hero', `
    <div class="title"><h1>${T.open.title.split(' ').map((w, i) => `<span class="w${i}">${w}</span>`).join(' ')}</h1><div class="say">${p(T.open.lede, 'lede')}${p(T.open.who, 'small')}</div></div>
    <div class="dial"><label for="angle">${T.open.angle}</label><output id="angleOut" for="angle">4.0°</output><input id="angle" type="range" min="0" max="8" step="0.1" value="4"><p class="hint" id="hint">${T.open.hintMouse}</p><button id="tilt" class="btn" hidden>${T.open.tilt}</button></div>`, { label: U.calculated, tall: 115 })}</section>`;

  const bubble = `<section id="bubble" class="scene night" aria-label="The bubble">${T.bubble.map((b, i) => beat('bub' + (i + 1), words(b.h, p(b.p), i ? 'h3' : 'h2'), { cls: i === 1 ? 'right high' : 'high', label: i ? U.sketch : U.calculated, tall: 135 })).join('')}</section>`;

  const B = T.band, band = `<section id="band" class="scene night">${beat('band0', words(B.intro.h, p(B.intro.p) + `<dl class="specs">${B.specs.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`, 'h2'), { label: U.cad, tall: 150 })}
    <ol class="fit">${B.steps.map((s, i) => `<li>${beat('fit' + (i + 1), `<div class="words step"><span class="n" aria-hidden="true">${i + 1}</span>${p(s)}</div>`, { label: U.cad, tall: i === 1 ? 290 : 130 })}</li>`).join('')}</ol>
    <figure class="solid night edge real" data-beat="real"><img src="${base}img/bench.webp" srcset="${base}img/bench-1200.webp 1200w, ${base}img/bench.webp 2400w" sizes="100vw" alt="${esc(T.bench.photo)}" width="2400" height="1082" loading="lazy" decoding="async"><figcaption><h3>${B.real.h}</h3>${p(B.real.p)}${tag(U.photo)}</figcaption></figure>
    ${beat('cling', words(B.after.h, p(B.after.p)), { cls: 'high', label: U.sketch, tall: 170 })}
    ${beat('peel', `<div class="words play">${`<h3>${B.play.h}</h3>`}${p(B.play.p)}<div class="peeler"><label for="peel">${B.play.control}</label><input id="peel" type="range" min="0" max="100" value="0"><output for="peel" id="peelOut">${B.play.on}</output></div></div>`, { cls: 'high', label: U.sketch, tall: 170 })}</section>`;

  const places = `<section id="places" class="scene night">${beat('hop', `<div class="words"><h2>${T.places.five.h}</h2>${p(T.places.five.p)}<div class="stops" role="group" aria-label="${T.places.five.h}">${T.places.list.map(([c, m], i) => `<button type="button" data-hop="${i}"${i ? '' : ' aria-current="true"'}><b>${c} %</b><span>${m} mm</span></button>`).join('')}</div></div>`, { cls: 'high', label: U.calculated, tall: 330 })}
    ${beat('ghosts', words(T.places.one.h, p(T.places.one.p)), { cls: 'high', label: U.cad, tall: 230 })}</section>`;

  const bench = `<section id="bench" class="solid day edge" data-beat="bench">${group ? `<figure class="wide">${img('held/team.webp', T.bench.teamAlt, 1600, 950)}<figcaption>${tag(U.photo)} ${esc(T.bench.team)}</figcaption></figure>` : ''}
    <div class="cols"><div class="story"><h2>${T.bench.h}</h2>${T.bench.p.map(x => p(x)).join('')}</div>
    <div class="log"><h3>${T.bench.logH}</h3><ol>${T.bench.log.map(([d, t]) => `<li><b>${d}</b><span>${esc(t)}</span></li>`).join('')}</ol></div></div></section>`;

  const inside = `<section id="inside" class="scene day">${beat('explode', words(T.inside.a.h, p(T.inside.a.p), 'h2'), { label: U.cad, tall: 170 })}
    ${beat('match', `<div class="photo" id="matchPhoto">${img('img/spar.webp', T.inside.alt, 1536, 2048)}</div>${words(T.inside.b.h, p(T.inside.b.p))}`, { cls: 'right', label: U.photo, tall: 220 })}</section>`;

  const M = T.microscope, pic = (f: string) => `${base}img/${f}.webp`;
  const mic = `<section id="microscope" class="scene day">${beat('mic', `<div class="words"><h2>${M.h}</h2>${p(M.p)}</div>
    <div class="lens" id="lens"><div class="glass">${M.stops.map(([n], i) => `<div class="slide${i ? '' : ' on'}"><img src="${pic(`rough_${n}mm`)}" alt="The rough wing under the microscope, ${n} mm from the front edge" width="444" height="375" loading="lazy"><div class="wrap"><img src="${pic(`smooth_${n}mm`)}" alt="The smooth wing under the microscope, ${n} mm from the front edge" width="444" height="375" loading="lazy"></div></div>`).join('')}<div class="slide"><img src="${pic('band_60mm')}" alt="${esc(M.bandStop[1])}" width="444" height="375" loading="lazy"></div><i class="cut"></i></div>
      <div class="lensui"><p class="where" id="where" aria-live="polite">${M.stops[0][1]}</p><div class="cmp"><span>${M.left}</span><input id="cmp" type="range" min="0" max="100" value="50" aria-label="${M.control}"><span>${M.right}</span></div></div></div>
    <p class="small micnote">${esc(M.note)}</p>`, { label: U.photo, tall: 460 })}</section>`;

  const P = T.prediction, names = ['bare', '5', '20', '30', '40', '50', 'rough'], nm: Record<string, string> = { bare: P.bare, rough: P.w2 }, A = ['0', '4.3', '20.1'], AT = [[P.none, P.none], ['about 4 %', '0.6 %'], ['up to 20 %', 'up to 5.2 %']];
  const prediction = `<section id="prediction" class="scene night"><div class="solid night edge full" data-beat="dusk"><div class="statement"><h2>${P.h}</h2>${p(P.p, 'big')}</div></div>${beat('pred', `
    <div class="words bet"><p class="stamp">${P.stamp}</p><h3 id="betAt">${P.at} 30 %</h3><p class="score"><output id="betV">26.3</output><span><b>${P.axisY}</b><br><span id="betB">${P.none1}: 25.2</span></span></p><p id="betT" aria-live="polite">${P.say.best}</p>
      <fieldset><legend>${P.speed}</legend><label><input type="radio" name="re" value="re_50000" checked><span>50,000</span></label><label><input type="radio" name="re" value="re_100000"><span>100,000</span></label></fieldset><p class="small">${esc(P.means)}</p></div>
    <div class="chart" id="chart"><svg role="img" aria-label="${P.axisY}: ${names.map(n => `${nm[n] ?? `band at ${n} %`} ${u[n].re_50000}`).join(', ')}, at Reynolds number 50,000"></svg></div>`, { cls: 'high', label: U.predicted, tall: 250 })}
    <div class="solid night predmore" data-beat="predmore"><div class="cols"><div>${p(P.best, 'big')}<h3 class="airH">${P.air}</h3><table class="air"><thead><tr><th scope="col">${P.gain}</th><th scope="col" class="num">Re 50,000</th><th scope="col" class="num">Re 100,000</th></tr></thead><tbody>${P.airs.map((a, i) => `<tr><th scope="row">${a}<i style="--g:${+A[i] / 20.1}"></i></th><td>${AT[i][0]}</td><td>${AT[i][1]}</td></tr>`).join('')}</tbody></table>${p(P.airNote, 'small')}${p(P.cfd, 'small')}</div><details open><summary>${P.table}</summary><table><thead><tr>${P.tableHead.map((h, i) => `<th scope="col"${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${names.map(n => `<tr${n === '30' ? ' class="win"' : ''}><th scope="row">${nm[n] ?? `Band at ${n}&nbsp;%`}</th><td>${u[n].re_50000.toFixed(1)}</td><td>${u[n].re_100000.toFixed(1)}</td></tr>`).join('')}</tbody></table></details></div></div></section>
  <section id="lab" class="solid night edge full" data-beat="lab"><div class="statement"><h2>${T.lab.h}</h2>${p(T.lab.full, 'fullname')}${p(T.lab.p, 'big')}</div>${lab ? `<figure class="rakepic">${L.labPhotos ? '' : wait('Rake photo')}${img('held/rake.webp', T.tunnel.rakeAlt, 900, 1200)}<figcaption>${tag(U.photo)} ${esc(T.tunnel.rakeCap)}</figcaption></figure>` : ''}</section>`;

  const Q = T.tunnel, tunnel = `<section id="tunnel" class="scene night">${beat('tun1', `${lab ? `<div class="held-photo" id="tunnelPhoto" data-src="${base}held/tunnel.webp">${L.labPhotos ? '' : wait('Tunnel photo')}<img src="${base}held/tunnel.webp" alt="${esc(Q.alt)}" width="1400" height="2102" loading="lazy" decoding="async"><p class="cap">${esc(Q.cap)}</p></div>` : ''}${words(Q.a.h, p(Q.a.p), 'h2')}`, { cls: lab ? 'withphoto' : '', label: lab ? U.photo : U.sketch, tall: lab ? 460 : 200 })}
    ${beat('wake', `<div class="words"><h3>${Q.b.h}</h3>${p(Q.b.p)}<fieldset class="which"><legend>${Q.b.wing}</legend>${Q.b.wings.map((t, i) => `<label><input type="radio" name="wing" value="${i}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</fieldset><p id="expect" class="small" aria-live="polite">${Q.b.expect[0]}</p><div class="rakeui"><label for="rake">${Q.b.control}</label><input id="rake" type="range" min="0" max="100" value="0"></div></div><div class="trace"><svg id="trace" role="img" aria-label="${Q.b.axis}. ${Q.b.dip}."></svg></div>`, { cls: 'high', label: U.sketch, tall: 300 })}
    <div class="solid night trust" id="trust" data-beat="trust"><div class="cols"><div class="words"><h3>${Q.c.h}</h3>${p(Q.c.p)}${p(Q.c.try, 'small')}</div>
      <div class="rule"><svg id="ruleSvg" aria-hidden="true"></svg><p class="verdict" id="verdict" aria-live="polite"></p><div class="sliders"><label>${Q.c.gap}<input id="gap" type="range" min="0" max="100" value="30"></label><label>${Q.c.scatter}<input id="scat" type="range" min="4" max="60" value="30"></label></div>${tag(U.sketch)}</div></div></div></section>`;

  const filled = R.published, rows = Object.entries(R.peak_lift_to_drag) as [string, { re_50000: number | null; re_100000: number | null }][];
  const results = `<section id="results" class="scene night">${beat('results', `<div class="frame"><h2>${T.results.h}</h2>${filled
    ? `<table><thead><tr><th scope="col">${T.results.done}</th>${['50,000', '100,000'].map(re => `<th class="num" scope="col">Re ${re}, ${T.results.measured}</th><th class="num" scope="col">${T.results.predicted}</th>`).join('')}</tr></thead><tbody>${rows.map(([n, v]) => `<tr><th scope="row">${nm[n] ?? `Band at ${n}&nbsp;%`}</th>${(['re_50000', 're_100000'] as const).map(re => `<td class="got">${v[re] ?? T.results.none}</td><td class="said">${u[n][re].toFixed(1)}</td>`).join('')}</tr>`).join('')}</tbody></table>${R.in_one_sentence ? p(R.in_one_sentence, 'big') : ''}${R.counts === null ? '' : p(R.counts ? Q.c.yes : Q.c.no, 'verdict')}`
    : `<div class="slots" aria-hidden="true">${'<i></i>'.repeat(5)}</div>${p(T.results.p)}${p(T.results.keep, 'small')}`}</div>`, { tall: 130, label: U.calculated })}</section>`;

  const W = T.team, team = `<section id="team" class="scene day"><div class="solid day edge full intro" data-beat="dawn"><h2>${W.h}</h2>${p(W.p, 'big')}</div>
    ${W.people.map((q, i) => beat('team' + (i + 1), `<div class="person">${L.teamPhotos && H.photos.includes(q.id + '.webp') ? img(`held/${q.id}.webp`, q.name, 480, 600, 'class="face"') : ''}<h3>${q.name}</h3><p class="role">${q.role}</p>${p(q.p)}<p class="made">${q.made}</p></div>${q.id === 'shaurya' ? `<div class="curve"><svg id="curve" role="img" aria-label="${W.curve}, ${W.curveBare} and ${W.curveBand}"></svg></div>` : ''}`, { cls: i === 1 ? 'right' : '', label: i === 2 ? U.predicted : U.cad, tall: 140 })).join('')}
    <div class="solid day mvv" data-beat="mvv">${!L.wordsApproved && review ? `<span class="wait">${U.draft}</span>` : ''}<div class="mv"><div><h3>${W.mission[0]}</h3>${p(W.mission[1] as string, 'big')}</div><div><h3>${W.vision[0]}</h3>${p(W.vision[1] as string, 'big')}</div><div><h3>${W.values[0]}</h3><ul>${(W.values[1] as string[]).map(v => `<li>${esc(v)}</li>`).join('')}</ul></div></div></div></section>`;

  const O = T.who, who = `<section id="who" class="scene day">
    <div class="solid day whoIntro"><h2>${O.h}</h2>${p(O.p)}${held(L.quotes, 'Quotes', () => `<div class="quotes"><h3>${O.quotesH}</h3>${H.quotes.map(q => `<figure><blockquote><p>“${esc(q.text)}”</p></blockquote><figcaption><b>${esc(q.name)}</b>, ${esc(q.who)}</figcaption></figure>`).join('')}</div>`)}</div>
    ${beat('kit', `<div class="words"><h3>${O.kitH}</h3><dl class="prices">${O.kit.map(([a, b, c]) => `<div><dt>${b}</dt><dd><b>${a}</b><span>${c}</span></dd></div>`).join('')}</dl>${p(O.price, 'strong')}${p(O.est, 'small')}</div>`, { cls: 'right', label: U.cad, tall: 190 })}
    <div class="solid day next" data-beat="next"><h3>${O.nextH}</h3>${p(O.next)}${p(O.rule, 'ruleline')}${held(!!L.video, 'Video', () => `<div class="video"><h3>${O.videoH}</h3><button class="btn" id="video" data-video="${esc(L.video)}">${O.videoPlay}</button></div>`)}</div></section>`;

  const K = T.thanks, thank = L.tunnelName && H.tunnel ? p(K.withName(H.tunnel), 'big') : p(K.noName, 'big') + (review && H.tunnel ? `<div class="held">${wait('With the name')}${p(K.withName(H.tunnel))}</div>` : '');
  const thanks = `<section id="thanks" class="scene night"><div class="solid night edge full credits" data-beat="credits"><h2>${K.h}</h2>${thank}<div class="cols3"><div><h3>${K.creditsH}</h3>${K.credits.map(c => p(c)).join('')}</div><div><h3>${K.drawnH}</h3>${p(K.drawn)}</div><div><h3>${K.sourcesH}</h3><ul>${K.sources.map(s => `<li>${s}</li>`).join('')}</ul></div></div></div>
    ${beat('end', `<div class="endline"><p>${esc(K.end)}</p><a href="#open">${K.top}</a></div>`, { label: U.calculated, tall: 120 })}</section>`;

  const ticks = Array.from({ length: 13 }, (_, i) => `<i style="--x:${i / 12}"${i % 3 ? '' : ` data-n="${i * 10}"`}></i>`).join('') + T.places.list.map(([c, m]) => `<b style="--x:${+m / 120}" title="${c} %, ${m} mm"></b>`).join('');
  return `<a class="skip" href="#text">${U.skip}</a><canvas id="world" aria-hidden="true"></canvas><div id="load" aria-hidden="true"><svg viewBox="0 0 240 10" preserveAspectRatio="none"><path pathLength="100" d="M0 10 ${Array.from({ length: 24 }, (_, i) => `L${i * 10 + 5} 0L${i * 10 + 10} 10`).join('')}"/></svg></div>
  <header class="top"><a href="#open" class="mark" aria-label="AERO, back to the start"><span>AERO</span><svg viewBox="0 0 80 5" aria-hidden="true"><path d="M0 5 ${Array.from({ length: 8 }, (_, i) => `L${i * 10 + 5} 0L${i * 10 + 10} 5`).join('')}"/></svg></a><div class="tools"><button id="pause" type="button" aria-pressed="false">${U.pause}</button><button id="menu" type="button" aria-expanded="false" aria-controls="contents">${U.contents}</button></div></header>
  <nav id="contents" aria-label="${U.contents}" hidden><ol>${T.nav.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ol></nav>
  <main id="text">${open}${bubble}${band}${places}${bench}${inside}${mic}${prediction}${tunnel}${results}${team}${who}${thanks}</main>
  <p id="label" class="tag" aria-hidden="true">${U.calculated}</p><p id="stillnote" hidden>${U.stills}</p><div id="turn"><p>${U.turn}</p><button type="button" class="btn">${U.turnOk}</button></div>
  <div id="ruler" aria-hidden="true"><div class="scale">${ticks}<em></em></div></div>
  <template id="phone">${phone(L, R, H)}</template>`;
}
