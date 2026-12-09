/* ==========================================================
   VEXO — fluido líquido (WebGL, stable fluids)
   window.VexoFluid(canvas, { host, colors, intensity, ... })
   Retorna { splat, burst, setActive } ou null se o WebGL não existir.
   ========================================================== */
(() => {
  const VS = `
    precision highp float;
    attribute vec2 aPosition;
    varying vec2 vUv, vL, vR, vT, vB;
    uniform vec2 texelSize;
    void main () {
      vUv = aPosition * 0.5 + 0.5;
      vL = vUv - vec2(texelSize.x, 0.0);
      vR = vUv + vec2(texelSize.x, 0.0);
      vT = vUv + vec2(0.0, texelSize.y);
      vB = vUv - vec2(0.0, texelSize.y);
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }`;

  const FS = {
    clear: `precision mediump float; varying vec2 vUv; uniform sampler2D uTexture; uniform float value;
      void main () { gl_FragColor = value * texture2D(uTexture, vUv); }`,

    display: `precision highp float; varying vec2 vUv; uniform sampler2D uTexture;
      void main () {
        vec3 c = texture2D(uTexture, vUv).rgb;
        c = c / (1.0 + max(c.r, max(c.g, c.b)) * 0.35);   // tonemap suave
        c = min(c, vec3(1.0));
        float a = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c, a);
      }`,

    splat: `precision highp float; varying vec2 vUv;
      uniform sampler2D uTarget; uniform float aspectRatio; uniform vec3 color; uniform vec2 point; uniform float radius;
      void main () {
        vec2 p = vUv - point; p.x *= aspectRatio;
        vec3 s = exp(-dot(p, p) / radius) * color;
        gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + s, 1.0);
      }`,

    advection: `precision highp float; varying vec2 vUv;
      uniform sampler2D uVelocity; uniform sampler2D uSource;
      uniform vec2 texelSize; uniform vec2 dyeTexelSize; uniform float dt; uniform float dissipation;
      vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
        vec2 st = uv / tsize - 0.5; vec2 iuv = floor(st); vec2 fuv = fract(st);
        vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
        vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
        vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
        vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);
        return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
      }
      void main () {
      #ifdef MANUAL_FILTERING
        vec2 coord = vUv - dt * bilerp(uVelocity, vUv, texelSize).xy * texelSize;
        vec4 result = bilerp(uSource, coord, dyeTexelSize);
      #else
        vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
        vec4 result = texture2D(uSource, coord);
      #endif
        gl_FragColor = result / (1.0 + dissipation * dt);
      }`,

    divergence: `precision mediump float; varying vec2 vUv, vL, vR, vT, vB; uniform sampler2D uVelocity;
      void main () {
        float L = texture2D(uVelocity, vL).x; float R = texture2D(uVelocity, vR).x;
        float T = texture2D(uVelocity, vT).y; float B = texture2D(uVelocity, vB).y;
        vec2 C = texture2D(uVelocity, vUv).xy;
        if (vL.x < 0.0) { L = -C.x; } if (vR.x > 1.0) { R = -C.x; }
        if (vT.y > 1.0) { T = -C.y; } if (vB.y < 0.0) { B = -C.y; }
        gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
      }`,

    curl: `precision mediump float; varying vec2 vUv, vL, vR, vT, vB; uniform sampler2D uVelocity;
      void main () {
        float L = texture2D(uVelocity, vL).y; float R = texture2D(uVelocity, vR).y;
        float T = texture2D(uVelocity, vT).x; float B = texture2D(uVelocity, vB).x;
        gl_FragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
      }`,

    vorticity: `precision highp float; varying vec2 vUv, vL, vR, vT, vB;
      uniform sampler2D uVelocity; uniform sampler2D uCurl; uniform float curl; uniform float dt;
      void main () {
        float L = texture2D(uCurl, vL).x; float R = texture2D(uCurl, vR).x;
        float T = texture2D(uCurl, vT).x; float B = texture2D(uCurl, vB).x;
        float C = texture2D(uCurl, vUv).x;
        vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
        force /= length(force) + 0.0001; force *= curl * C; force.y *= -1.0;
        vec2 v = texture2D(uVelocity, vUv).xy + force * dt;
        v = min(max(v, -1000.0), 1000.0);
        gl_FragColor = vec4(v, 0.0, 1.0);
      }`,

    pressure: `precision mediump float; varying vec2 vUv, vL, vR, vT, vB;
      uniform sampler2D uPressure; uniform sampler2D uDivergence;
      void main () {
        float L = texture2D(uPressure, vL).x; float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x; float B = texture2D(uPressure, vB).x;
        float div = texture2D(uDivergence, vUv).x;
        gl_FragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
      }`,

    gradient: `precision mediump float; varying vec2 vUv, vL, vR, vT, vB;
      uniform sampler2D uPressure; uniform sampler2D uVelocity;
      void main () {
        float L = texture2D(uPressure, vL).x; float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x; float B = texture2D(uPressure, vB).x;
        vec2 v = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B);
        gl_FragColor = vec4(v, 0.0, 1.0);
      }`,
  };

  function VexoFluid(canvas, o = {}) {
    const small = Math.min(innerWidth, innerHeight) < 700;
    const cfg = Object.assign({
      simRes: small ? 96 : 128,
      dyeRes: small ? 512 : 1024,
      densityDiss: 1.1,
      velocityDiss: 0.3,
      pressure: 0.8,
      pressureIter: 20,
      curl: 26,
      radius: 0.22,
      force: 5200,
      intensity: 0.28,
      ambient: true,
      host: canvas.parentElement,
      colors: [[0.165, 0.27, 1.0], [0.0, 0.09, 0.89], [0.26, 0.84, 0.97], [0.12, 0.2, 0.85]],
    }, o);

    const ctxOpts = { alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false };
    let gl = canvas.getContext('webgl2', ctxOpts);
    const isGL2 = !!gl;
    if (!gl) gl = canvas.getContext('webgl', ctxOpts);
    if (!gl) return null;

    let TYPE, INTERNAL, FORMAT = gl.RGBA, linear;
    if (isGL2) {
      if (!gl.getExtension('EXT_color_buffer_float')) return null;
      TYPE = gl.HALF_FLOAT; INTERNAL = gl.RGBA16F; linear = true;
    } else {
      const hf = gl.getExtension('OES_texture_half_float');
      if (!hf) return null;
      TYPE = hf.HALF_FLOAT_OES; INTERNAL = gl.RGBA;
      linear = !!gl.getExtension('OES_texture_half_float_linear');
    }
    const FILTER = linear ? gl.LINEAR : gl.NEAREST;

    /* ---------- programas ---------- */
    function shader(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    const vs = shader(gl.VERTEX_SHADER, VS);
    function program(fsSrc) {
      if (!linear) fsSrc = fsSrc.replace('precision highp float;', 'precision highp float;\n#define MANUAL_FILTERING');
      const p = gl.createProgram();
      gl.attachShader(p, vs); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fsSrc));
      gl.bindAttribLocation(p, 0, 'aPosition');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; }
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
      return { p, u, bind() { gl.useProgram(p); } };
    }
    const P = {};
    for (const k in FS) { P[k] = program(FS[k]); if (!P[k]) return null; }

    /* ---------- quad ---------- */
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    function blit(target) {
      if (target) { gl.viewport(0, 0, target.w, target.h); gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo); }
      else { gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    }

    /* ---------- framebuffers ---------- */
    function fbo(w, h) {
      gl.activeTexture(gl.TEXTURE0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, FILTER);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, FILTER);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, INTERNAL, w, h, 0, FORMAT, TYPE, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex, fbo: fb, w, h, ok, tx: 1 / w, ty: 1 / h,
        attach(id) { gl.activeTexture(gl.TEXTURE0 + id); gl.bindTexture(gl.TEXTURE_2D, tex); return id; } };
    }
    function dfbo(w, h) {
      let a = fbo(w, h), b = fbo(w, h);
      return { w, h, tx: 1 / w, ty: 1 / h, ok: a.ok && b.ok,
        get read() { return a; }, get write() { return b; }, swap() { const t = a; a = b; b = t; } };
    }
    function res(r) {
      let ar = gl.drawingBufferWidth / gl.drawingBufferHeight;
      if (ar < 1) ar = 1 / ar;
      const mn = Math.round(r), mx = Math.round(r * ar);
      return gl.drawingBufferWidth > gl.drawingBufferHeight ? { w: mx, h: mn } : { w: mn, h: mx };
    }

    let dye, velocity, divergence, curl, pressure;
    function sizeCanvas() {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const w = Math.max(2, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(2, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width === w && canvas.height === h) return false;
      canvas.width = w; canvas.height = h; return true;
    }
    function initFBOs() {
      const s = res(cfg.simRes), d = res(cfg.dyeRes);
      dye = dfbo(d.w, d.h); velocity = dfbo(s.w, s.h);
      divergence = fbo(s.w, s.h); curl = fbo(s.w, s.h); pressure = dfbo(s.w, s.h);
      return dye.ok && velocity.ok && divergence.ok && curl.ok && pressure.ok;
    }
    sizeCanvas();
    if (!initFBOs()) return null;

    /* ---------- simulação ---------- */
    function step(dt) {
      gl.disable(gl.BLEND);
      P.curl.bind();
      gl.uniform2f(P.curl.u.texelSize, velocity.tx, velocity.ty);
      gl.uniform1i(P.curl.u.uVelocity, velocity.read.attach(0));
      blit(curl);

      P.vorticity.bind();
      gl.uniform2f(P.vorticity.u.texelSize, velocity.tx, velocity.ty);
      gl.uniform1i(P.vorticity.u.uVelocity, velocity.read.attach(0));
      gl.uniform1i(P.vorticity.u.uCurl, curl.attach(1));
      gl.uniform1f(P.vorticity.u.curl, cfg.curl);
      gl.uniform1f(P.vorticity.u.dt, dt);
      blit(velocity.write); velocity.swap();

      P.divergence.bind();
      gl.uniform2f(P.divergence.u.texelSize, velocity.tx, velocity.ty);
      gl.uniform1i(P.divergence.u.uVelocity, velocity.read.attach(0));
      blit(divergence);

      P.clear.bind();
      gl.uniform1i(P.clear.u.uTexture, pressure.read.attach(0));
      gl.uniform1f(P.clear.u.value, cfg.pressure);
      blit(pressure.write); pressure.swap();

      P.pressure.bind();
      gl.uniform2f(P.pressure.u.texelSize, velocity.tx, velocity.ty);
      gl.uniform1i(P.pressure.u.uDivergence, divergence.attach(0));
      for (let i = 0; i < cfg.pressureIter; i++) {
        gl.uniform1i(P.pressure.u.uPressure, pressure.read.attach(1));
        blit(pressure.write); pressure.swap();
      }

      P.gradient.bind();
      gl.uniform2f(P.gradient.u.texelSize, velocity.tx, velocity.ty);
      gl.uniform1i(P.gradient.u.uPressure, pressure.read.attach(0));
      gl.uniform1i(P.gradient.u.uVelocity, velocity.read.attach(1));
      blit(velocity.write); velocity.swap();

      P.advection.bind();
      gl.uniform2f(P.advection.u.texelSize, velocity.tx, velocity.ty);
      if (!linear) gl.uniform2f(P.advection.u.dyeTexelSize, velocity.tx, velocity.ty);
      const vid = velocity.read.attach(0);
      gl.uniform1i(P.advection.u.uVelocity, vid);
      gl.uniform1i(P.advection.u.uSource, vid);
      gl.uniform1f(P.advection.u.dt, dt);
      gl.uniform1f(P.advection.u.dissipation, cfg.velocityDiss);
      blit(velocity.write); velocity.swap();

      if (!linear) gl.uniform2f(P.advection.u.dyeTexelSize, dye.tx, dye.ty);
      gl.uniform1i(P.advection.u.uVelocity, velocity.read.attach(0));
      gl.uniform1i(P.advection.u.uSource, dye.read.attach(1));
      gl.uniform1f(P.advection.u.dissipation, cfg.densityDiss);
      blit(dye.write); dye.swap();
    }

    function render() {
      P.display.bind();
      gl.uniform1i(P.display.u.uTexture, dye.read.attach(0));
      blit(null);
    }

    function splat(x, y, dx, dy, color) {
      const ar = canvas.width / canvas.height;
      let r = cfg.radius / 100; if (ar > 1) r *= ar;
      P.splat.bind();
      gl.uniform1i(P.splat.u.uTarget, velocity.read.attach(0));
      gl.uniform1f(P.splat.u.aspectRatio, ar);
      gl.uniform2f(P.splat.u.point, x, y);
      gl.uniform3f(P.splat.u.color, dx, dy, 0);
      gl.uniform1f(P.splat.u.radius, r);
      blit(velocity.write); velocity.swap();
      gl.uniform1i(P.splat.u.uTarget, dye.read.attach(0));
      gl.uniform3f(P.splat.u.color, color[0], color[1], color[2]);
      blit(dye.write); dye.swap();
    }

    let ci = 0;
    function pickColor(mult = 1) {
      // azul na maior parte, ciano às vezes (60/30/10 também no fluido)
      const roll = Math.random();
      const c = roll < .62 ? cfg.colors[ci++ % 2] : roll < .88 ? cfg.colors[3] || cfg.colors[0] : cfg.colors[2];
      const k = cfg.intensity * mult;
      return [c[0] * k, c[1] * k, c[2] * k];
    }

    /* ---------- ponteiro ---------- */
    const ptr = { x: 0, y: 0, px: 0, py: 0, moved: false, init: false, color: pickColor() };
    let lastMove = 0;
    function toLocal(cx, cy) {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left) / r.width, y: 1 - (cy - r.top) / r.height, inside: cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom };
    }
    function move(cx, cy) {
      const p = toLocal(cx, cy);
      if (!p.inside) { ptr.init = false; return; }
      if (!ptr.init) { ptr.px = p.x; ptr.py = p.y; ptr.init = true; }
      else { ptr.px = ptr.x; ptr.py = ptr.y; }
      ptr.x = p.x; ptr.y = p.y; ptr.moved = true;
      lastMove = performance.now();
    }
    cfg.host.addEventListener('pointermove', e => move(e.clientX, e.clientY));
    cfg.host.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); }, { passive: true });
    cfg.host.addEventListener('pointerleave', () => { ptr.init = false; });
    cfg.host.addEventListener('pointerdown', e => {
      const p = toLocal(e.clientX, e.clientY);
      if (p.inside) burst(p.x, p.y, 5, .9);
    });

    function burst(x = .5, y = .5, n = 6, power = 1) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * .6;
        const f = (380 + Math.random() * 520) * power;
        splat(x, y, Math.cos(a) * f, Math.sin(a) * f, pickColor(1.4));
      }
    }

    /* ---------- loop ---------- */
    let active = true, raf = 0, last = performance.now(), nextAmbient = 0, colorTimer = 0;
    function frame(now) {
      raf = 0;
      if (!active) return;
      const dt = Math.min((now - last) / 1000, 1 / 60);
      last = now;
      if (sizeCanvas()) initFBOs();

      colorTimer += dt;
      if (colorTimer > .9) { colorTimer = 0; ptr.color = pickColor(); }

      if (ptr.moved) {
        ptr.moved = false;
        let dx = ptr.x - ptr.px, dy = ptr.y - ptr.py;
        const ar = canvas.width / canvas.height;
        if (ar < 1) dx *= ar; if (ar > 1) dy /= ar;
        if (Math.abs(dx) + Math.abs(dy) > 0) splat(ptr.x, ptr.y, dx * cfg.force, dy * cfg.force, ptr.color);
      }

      // vida própria quando ninguém mexe (e em touch)
      if (cfg.ambient && now > nextAmbient && now - lastMove > 1400) {
        nextAmbient = now + 900 + Math.random() * 1300;
        const x = .15 + Math.random() * .7, y = .2 + Math.random() * .6;
        const a = Math.random() * Math.PI * 2, f = 260 + Math.random() * 360;
        splat(x, y, Math.cos(a) * f, Math.sin(a) * f, pickColor(.9));
      }

      step(dt);
      render();
      raf = requestAnimationFrame(frame);
    }
    function setActive(v) {
      active = v;
      if (v && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    new IntersectionObserver(([e]) => setActive(e.isIntersecting && !document.hidden)).observe(canvas);
    document.addEventListener('visibilitychange', () => setActive(!document.hidden));
    raf = requestAnimationFrame(frame);

    return { splat, burst, setActive };
  }

  window.VexoFluid = VexoFluid;
})();
