// The partners' logos. The first time they are seen, specks of air drift in from the left and settle into each one. Then the real logo takes over.
const TIME = 2.3, LATE = 0.9;
export function logos(quiet: () => boolean) {
  const all = [...document.querySelectorAll<HTMLElement>('.logo')]; if (!all.length || quiet()) return;
  const see = new IntersectionObserver(hits => { for (const h of hits) if (h.isIntersecting) { see.unobserve(h.target); settle(h.target as HTMLElement).catch(() => h.target.classList.remove('blown')); } }, { threshold: 0.6 });
  for (const el of all) { if (!quiet()) el.classList.add('blown'); see.observe(el); }
  async function settle(el: HTMLElement) {
    if (quiet()) return el.classList.remove('blown');
    const img = el.querySelector('img')!; img.loading = 'eager'; await img.decode();
    const w = img.clientWidth, h = img.clientHeight, left = Math.min(img.getBoundingClientRect().left, 220), pad = 26, dpr = Math.min(devicePixelRatio || 1, 2);
    const pick = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!; pick.drawImage(img, 0, 0, w, h); const a = pick.getImageData(0, 0, w, h).data, dots: number[][] = [];
    for (let y = 0; y < h; y += 1.5) for (let x = 0; x < w; x += 1.5) { const v = a[((y | 0) * w + (x | 0)) * 4 + 3] / 255; if (v > 0.3 && Math.random() < 0.8) dots.push([x, y, v * (0.45 + 0.55 * Math.random()), Math.random(), Math.random()]); }
    const c = document.createElement('canvas'), g = c.getContext('2d')!; c.setAttribute('aria-hidden', 'true'); c.width = (w + left + pad) * dpr; c.height = (h + pad * 2) * dpr; c.style.cssText = `left:${-left}px;top:${img.offsetTop - pad}px;width:${w + left + pad}px;height:${h + pad * 2}px`; el.prepend(c);
    const t0 = performance.now(); let done = false; const end = () => { if (done) return; done = true; el.classList.remove('blown'); c.style.opacity = '0'; setTimeout(() => c.remove(), 900); }; setTimeout(end, (TIME + 1.5) * 1000);
    const draw = (now: number) => {
      const t = (now - t0) / 1000; if (done && !c.isConnected) return; if (!done && t > TIME) end();
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#DCE6F5';
      for (const [x, y, v, r, q] of dots) {
        const u = Math.min(Math.max((t - LATE * (0.35 * r + 0.65 * x / w)) / (TIME - LATE), 0), 1), k = 1 - (1 - u) ** 3, away = 1 - k; if (u <= 0) continue;
        g.globalAlpha = v * Math.min(1, u * 3); g.fillRect(left + x - away * (left * (0.55 + 0.45 * q)), pad + y + away * (Math.sin(x * 0.02 + q * 2 + t * 2.2) * 16 + (r - 0.5) * 18), 1.3, 1.3);
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
}
