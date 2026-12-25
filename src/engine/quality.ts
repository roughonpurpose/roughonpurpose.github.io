/** Watches real frame times and steps quality down when they slip, up again only after a long steady spell. */
export class Governor {
  private steps = [[2, 1], [1.5, 1], [1.5, 0.7], [1.15, 0.6], [1, 0.4], [0.8, 0.3]]; level = 0; private avg = 16; private n = 0; private cool = 0; private drops = 0;
  constructor(private change: () => void) { }
  get dpr() { return Math.min(devicePixelRatio || 1, this.steps[this.level][0]); } get density() { return this.steps[this.level][1]; }
  tick(dt: number) {
    if (dt > 0.25 || dt <= 0) return; this.avg += (dt * 1000 - this.avg) * 0.05; this.n++; if (this.n < this.cool) return;
    if (this.avg > 21 && this.level < this.steps.length - 1) { this.level++; this.drops++; this.n = 0; this.cool = 70; this.avg = 16; this.change(); }
    else if (this.avg < 17.2 && this.level > 0 && this.n > 900 && this.drops < 4) { this.level--; this.n = 0; this.cool = 120; this.change(); }
  }
}
