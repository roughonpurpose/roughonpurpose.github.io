// The team's tunnel photo with real depth. Nothing in the picture is changed or invented: each pixel only shifts by how far away it is.
// Distances are read off the photo by hand: door frame nearest, then the floor, the wing, and the shelves behind.
const POLY: [number, number[]][] = [ // [nearness 0..1, outline in 0..1 of the picture], painted far to near
  [0.10, [0.12, 0.10, 1, 0.10, 1, 0.56, 0.12, 0.56]],
  [0.22, [0.50, 0.215, 0.625, 0.215, 0.625, 0.53, 0.50, 0.53]],
  [0.46, [0.381, 0.262, 0.474, 0.262, 0.476, 0.64, 0.386, 0.64]],
  [0.92, [0, 0, 1, 0.03, 1, 0.135, 0.13, 0.115, 0.13, 0.125, 0.155, 0.79, 0, 0.79]],
  [0.96, [0.13, 0.79, 1, 0.685, 1, 0.80, 0.70, 0.83, 0.10, 0.90]],
  [0.80, [0, 0.79, 0.13, 0.79, 0.4, 0.86, 1, 0.78, 1, 1, 0, 1]],
];
export class Depth {
  private gl: WebGLRenderingContext; private u: WebGLUniformLocation; private shown = -1;
  private constructor(private canvas: HTMLCanvasElement, img: HTMLImageElement) {
    const gl = this.gl = canvas.getContext('webgl', { antialias: false, alpha: false })!; const W = 256, H = 384, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
    x.fillStyle = '#1a1a1a'; x.fillRect(0, 0, W, H); const g = x.createLinearGradient(0, H * 0.52, 0, H * 0.80); g.addColorStop(0, 'rgb(40,40,40)'); g.addColorStop(1, 'rgb(225,225,225)');
    const poly = (p: number[]) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i] * W, p[i + 1] * H); x.closePath(); x.fill(); };
    x.filter = 'blur(2px)'; POLY.slice(0, 2).forEach(([d, p]) => { x.fillStyle = `rgb(${d * 255},${d * 255},${d * 255})`; poly(p); }); x.fillStyle = g; x.fillRect(0, H * 0.52, W, H * 0.3); POLY.slice(2).forEach(([d, p]) => { x.fillStyle = `rgb(${d * 255},${d * 255},${d * 255})`; poly(p); });
    const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v=p*0.5+0.5; v.y=1.0-v.y; gl_Position=vec4(p,0.0,1.0); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision mediump float; varying vec2 v; uniform sampler2D c,d; uniform vec3 m;
      void main(){ vec2 q=(v-0.5)/m.z+0.5, s=q; for(int i=0;i<7;i++){ float n=texture2D(d,s).r-0.45; s=q-m.xy*n; } gl_FragColor=texture2D(c,clamp(s,0.001,0.999)); }`));
    gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    [img, c].forEach((s, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, s); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); });
    gl.uniform1i(gl.getUniformLocation(pr, 'c'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'd'), 1); this.u = gl.getUniformLocation(pr, 'm')!;
  }
  static async make(host: HTMLElement) { const img = host.querySelector('img')!; img.loading = 'eager'; await img.decode(); const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); if (!c.getContext('webgl')) return undefined; const k = Math.min(2, devicePixelRatio); c.width = Math.min(1400, Math.round(host.clientWidth * k)); c.height = Math.round(c.width * img.naturalHeight / img.naturalWidth); img.after(c); return new Depth(c, img); }
  frame(q: number, _vis: number, still: boolean) { const t = still ? 0.5 : q; if (Math.abs(t - this.shown) < 0.001) return; this.shown = t; const gl = this.gl; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.uniform3f(this.u, (t - 0.5) * 0.055, (t - 0.5) * -0.028, 1.05 + 0.05 * t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
}
