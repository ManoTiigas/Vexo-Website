/* ==========================================================
   VEXO — home
   GSAP + ScrollTrigger + Lenis · fluido WebGL (fluid.js)
   helpers, cursor e transição de página vêm de shared.js
   ========================================================== */
(() => {
  // Troque pelo número real (só dígitos, com DDI e DDD)
  const WHATSAPP = '558185104573';
  const WA_MSG = 'Olá! Quero um diagnóstico gratuito com a Vexo.';

  const { $, $$, reduce, fine, hasGsap, rollButtons, splitWords, initNav } = window.Vexo;
  const root = document.documentElement;

  $$('[data-whatsapp]').forEach(a => {
    a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(WA_MSG)}`;
    a.target = '_blank'; a.rel = 'noopener';
  });

  rollButtons();
  const nav = initNav();

  /* ---------- accordion ---------- */
  let accRefresh;
  $$('.acc__q').forEach(q => q.addEventListener('click', () => {
    const item = q.parentElement;
    const open = !item.classList.contains('is-open');
    $$('.acc__item.is-open').forEach(i => { i.classList.remove('is-open'); $('.acc__q', i).setAttribute('aria-expanded', false); });
    item.classList.toggle('is-open', open);
    q.setAttribute('aria-expanded', open);
    // a altura do FAQ muda: recalcula os gatilhos de baixo (CTA, rodapé, indicador)
    clearTimeout(accRefresh);
    accRefresh = setTimeout(() => window.ScrollTrigger && ScrollTrigger.refresh(), 480);
  }));

  /* ---------- footer: pedido rápido abre o WhatsApp com a mensagem pronta ---------- */
  const fform = $('[data-fform]');
  if (fform) fform.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(fform);
    const txt = `Olá! Sou ${d.get('nome')}. Quero um diagnóstico gratuito com a Vexo: ${d.get('msg')}`;
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
  });
  /* footer: colunas viram sanfona no celular */
  $$('[data-fcol]').forEach(b => b.addEventListener('click', () => {
    const col = b.closest('.fcol');
    const open = col.classList.toggle('is-open');
    b.setAttribute('aria-expanded', open);
  }));

  /* ---------- dot-matrix icons ---------- */
  const MATRIX = {
    sheet: ['.........', '.#######.', '.#..#..#.', '.#######.', '.#..#..#.', '.####*##.', '.........'],
    chat: ['.#######.', '#.......#', '#.*.*.*.#', '#.......#', '.#######.', '..##.....', '..#......'],
    fire: ['....#....', '...##....', '..###.#..', '.##*####.', '.#**###..', '.##*###..', '..####...'],
  };
  $$('[data-matrix]').forEach(m => {
    MATRIX[m.dataset.matrix].join('').split('').forEach(c => {
      const i = document.createElement('i');
      if (c !== '.') i.dataset.k = c === '*' ? 'hi' : 'on';
      m.appendChild(i);
    });
  });
  const lightMatrix = (m, instant) => {
    const dots = $$('i[data-k]', m);
    dots.forEach((d, idx) => {
      const go = () => d.classList.add(d.dataset.k);
      instant ? go() : setTimeout(go, 40 + idx * 22);
    });
    if (!instant && !reduce) {
      setInterval(() => {
        const d = dots[Math.floor(Math.random() * dots.length)];
        if (!d || d.dataset.k === 'hi') return;
        d.classList.remove('on');
        setTimeout(() => d.classList.add('on'), 260);
      }, 700);
    }
  };

  /* ---------- odometer ---------- */
  function odoWidth(el, d) {
    const probe = document.createElement('span');
    probe.textContent = d;
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
    el.appendChild(probe);
    const w = probe.getBoundingClientRect().width;
    probe.remove();
    return w;
  }
  function odoSettle(c, animate) {
    const el = c.parentNode;
    const w = odoWidth(el, c.dataset.d);
    c.classList.add('is-done');
    if (animate && window.gsap) gsap.fromTo(c, { width: c.getBoundingClientRect().width }, { width: w, duration: .7, ease: 'power3.out' });
    else c.style.width = w + 'px';
  }
  $$('[data-odo]').forEach(el => {
    const val = el.dataset.odo;
    el.classList.add('odo');
    el.setAttribute('aria-label', val);
    const col = '0123456789'.split('').map(n => `<span>${n}</span>`).join('');
    el.innerHTML = val.split('').map(d => `<span class="odo__col" data-d="${d}" aria-hidden="true">${col}${col}</span>`).join('');
    // quando a roleta para, cada coluna encolhe para a largura do próprio dígito ("1" é mais estreito que "0")
    const fitCols = () => $$('.odo__col.is-done', el).forEach(c => { c.style.width = odoWidth(el, c.dataset.d) + 'px'; });
    document.fonts && document.fonts.ready.then(fitCols);
    window.addEventListener('resize', fitCols);
  });

  /* ---------- fluido líquido (hero + CTA) ---------- */
  let heroFluid = null;
  // no celular o líquido fica desligado: página mais leve e bateria poupada
  const lite = matchMedia('(pointer: coarse), (max-width: 767px)').matches;
  if (!reduce && !lite && window.VexoFluid) {
    const hc = $('[data-fluid="hero"]');
    heroFluid = hc && VexoFluid(hc, { host: $('.hero'), intensity: .15, force: 3000, curl: 14, radius: .16, densityDiss: 1.8 });
    if (heroFluid) root.classList.add('has-fluid');
    const cc = $('[data-fluid="cta"]');
    cc && VexoFluid(cc, {
      host: $('.cta__frame'), intensity: .07, force: 2600, curl: 12, radius: .14, densityDiss: 2.2,
      colors: [[.55, .65, 1], [.26, .84, .97], [1, 1, 1], [.4, .5, 1]],
    });
  }

  // Sem GSAP (CDN fora) ou reduced motion: mostra tudo e sai.
  if (!hasGsap || reduce) {
    root.classList.remove('js');
    $$('[data-matrix]').forEach(m => lightMatrix(m, true));
    $$('.odo__col').forEach(c => { c.style.transform = `translateY(-${(+c.dataset.d + 10) * 5}%)`; odoSettle(c, false); });
    $$('.svc__item').forEach(i => i.classList.add('is-active'));
    window.vexoStart = () => {};
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  const EASE = 'expo.out';
  const EASE_IO = 'power4.inOut';

  /* ---------- Lenis ---------- */
  const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  window.vexoLenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const t = $(id); if (!t) return;
    e.preventDefault();
    lenis.scrollTo(t, { offset: id === '#top' ? 0 : -20, duration: 1.4, easing: x => 1 - Math.pow(1 - x, 4) });
  }));

  /* nav: esconde ao descer, volta ao subir */
  let lastY = 0;
  lenis.on('scroll', ({ scroll }) => {
    const down = scroll > lastY && scroll > 200;
    if (!nav.classList.contains('is-open')) nav.classList.toggle('is-hidden', down);
    lastY = scroll;
  });
  $$('section[id]').forEach(sec => {
    const link = $(`.nav__links a[href="#${sec.id}"]`);
    if (!link) return;
    ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: s => link.classList.toggle('is-active', s.isActive) });
  });

  /* ==========================================================
     HERO
     ========================================================== */
  const heroWords = splitWords($('[data-split="hero"]'));
  gsap.set(heroWords, { yPercent: 115, rotate: 4 });
  gsap.set('[data-hero-fade]', { y: 24, filter: 'blur(8px)' });
  gsap.set('[data-hero-card]', { y: 60, rotate: 3, filter: 'blur(10px)' });
  gsap.set('.hero__glow', { scale: .6, opacity: 0 });
  gsap.set('.hero .fluid', { opacity: 0 });

  let started = false;
  function intro() {
    if (started) return; started = true;
    lenis.start();
    const tl = gsap.timeline({ defaults: { ease: EASE } });
    tl.to('.hero__glow', { scale: 1, opacity: 1, duration: 2.4, stagger: .15 }, 0)
      .to('.hero .fluid', { opacity: 1, duration: 1.6, ease: 'power2.out' }, 0)
      .add(() => {
        // jato de entrada: o líquido varre o hero da esquerda para a direita
        if (!heroFluid) return;
        [[.08, .2], [.2, .35], [.35, .5], [.55, .62], [.75, .7]].forEach(([x, y], i) =>
          setTimeout(() => heroFluid.splat(x, y, 900, 380, [.05, .09, .3 + i * .03]), i * 70));
        setTimeout(() => heroFluid.burst(.78, .62, 7, .8), 420);
      }, .1)
      .to(heroWords, { yPercent: 0, rotate: 0, duration: 1.4, stagger: .06 }, .15)
      .to('[data-hero-fade]', { y: 0, opacity: 1, filter: 'blur(0px)', duration: 1.2, stagger: .1 }, .55)
      .to('[data-hero-card]', { y: 0, rotate: 0, opacity: 1, filter: 'blur(0px)', duration: 1.4 }, .8)
      .add(() => gsap.set('[data-hero-fade], [data-hero-card]', { clearProps: 'filter' }));
  }
  window.vexoStart = intro;
  const loader = $('#loader');
  const hasLoader = loader && loader.children.length;
  if (root.classList.contains('pt-enter')) {
    // veio de uma página de projeto: espera o painel subir
    lenis.stop();
    if (window.vexoEntered) intro(); else addEventListener('vexo:entered', intro, { once: true });
  } else if (!hasLoader) requestAnimationFrame(intro);
  else lenis.stop();

  /* hero: glows com mola + conteúdo inclina em 3D seguindo o mouse */
  if (fine) {
    const a = $('[data-glow-a]'), b = $('[data-glow-b]');
    const ax = gsap.quickTo(a, 'x', { duration: 1.6, ease: 'power3' });
    const ay = gsap.quickTo(a, 'y', { duration: 1.6, ease: 'power3' });
    const bx = gsap.quickTo(b, 'x', { duration: 2.4, ease: 'power3' });
    const by = gsap.quickTo(b, 'y', { duration: 2.4, ease: 'power3' });
    const content = $('.hero__content');
    gsap.set(content, { transformPerspective: 1400 });
    const rx = gsap.quickTo(content, 'rotationX', { duration: 1.2, ease: 'power3' });
    const ry = gsap.quickTo(content, 'rotationY', { duration: 1.2, ease: 'power3' });
    const card = $('[data-hero-card]');
    const cx = gsap.quickTo(card, 'x', { duration: 1.4, ease: 'power3' });
    const cy = gsap.quickTo(card, 'y', { duration: 1.4, ease: 'power3' });
    $('.hero').addEventListener('pointermove', e => {
      const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5;
      ax(nx * 160); ay(ny * 120); bx(nx * -120); by(ny * -90);
      ry(nx * 5); rx(ny * -4);
      if (started) { cx(nx * -24); cy(ny * -18); }
    });
    $('.hero').addEventListener('pointerleave', () => { rx(0); ry(0); });
  }
  /* hero: ao rolar, conteúdo sobe e a moldura afunda */
  gsap.to('.hero__content', { yPercent: -18, opacity: .2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('[data-hero-frame]', { scale: .92, borderRadius: 48, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  /* ---------- marquee com velocidade do scroll ---------- */
  const track = $('[data-marquee]');
  track.appendChild(track.firstElementChild.cloneNode(true));
  const loop = gsap.to(track, { xPercent: -50, ease: 'none', duration: 40, repeat: -1 });
  let boost = 0;
  lenis.on('scroll', ({ velocity }) => { boost = gsap.utils.clamp(-6, 6, velocity * .25); });
  gsap.ticker.add(() => {
    loop.timeScale(gsap.utils.interpolate(loop.timeScale(), 1 + Math.abs(boost), .08));
    boost *= .92;
  });
  // marquee inclina levemente com a velocidade
  const skewTo = gsap.quickTo('.marquee__track', 'skewX', { duration: .5, ease: 'power3' });
  lenis.on('scroll', ({ velocity }) => skewTo(gsap.utils.clamp(-8, 8, velocity * -.35)));

  /* ==========================================================
     TRANSIÇÕES ENTRE SEÇÕES
     1) a seção que sai afunda (desce, encolhe e escurece)
        enquanto a próxima passa por cima;
     2) a próxima entra com uma linha de luz que corre na borda;
     3) o bloco azul do processo abre de "cartão" para tela cheia.
     ========================================================== */
  const layers = $$('.about, .problem, .services, .work, .founders, .faq');
  layers.forEach(sec => {
    const inner = $(':scope > .container', sec);
    sec.classList.add('layer');
    const edge = document.createElement('i');
    edge.className = 'layer__edge';
    sec.prepend(edge);
    gsap.fromTo(edge, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 35%', scrub: true } });
    // só afunda seção mais alta que a tela: numa seção baixa (Quem somos, FAQ) o fim dela
    // chega antes de ela terminar de entrar, e o conteúdo apagava enquanto a pessoa lia
    const tall = () => sec.offsetHeight > innerHeight * 1.15;
    gsap.to(inner, {
      y: () => (tall() ? innerHeight * .14 : 0),
      scale: () => (tall() ? .94 : 1),
      opacity: () => (tall() ? .3 : 1),
      ease: 'none',
      scrollTrigger: { trigger: sec, start: 'bottom bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
    });
  });
  // processo: cartão azul vira tela cheia
  gsap.fromTo('.process', { clipPath: 'inset(0% 3% 0% 3% round 40px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
    scrollTrigger: { trigger: '.process', start: 'top bottom', end: 'top top', scrub: true },
  });
  gsap.from('.process__head', { y: 80, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.process', start: 'top 85%', end: 'top 20%', scrub: true } });

  /* ---------- indicador de seção (canto inferior) ---------- */
  const ind = $('[data-sec-ind]'), indN = $('[data-sec-n]'), indT = $('[data-sec-t]');
  const secs = $$('main > section[data-title]');
  let curSec = -1;
  function setSec(i) {
    if (i === curSec) return;
    const dir = i > curSec ? 1 : -1;
    curSec = i;
    gsap.killTweensOf(indT);
    gsap.timeline()
      .to(indT, { yPercent: -110 * dir, duration: .28, ease: 'power3.in' })
      .add(() => { indT.textContent = secs[i].dataset.title; indN.textContent = String(i + 1).padStart(2, '0'); })
      .fromTo(indT, { yPercent: 110 * dir }, { yPercent: 0, duration: .5, ease: EASE });
  }
  secs.forEach((s, i) => ScrollTrigger.create({
    trigger: s, start: 'top 55%', end: 'bottom 55%',
    onEnter: () => setSec(i), onEnterBack: () => setSec(i),
  }));
  ScrollTrigger.create({ trigger: '.marquee', start: 'top 80%', endTrigger: '.footer', end: 'bottom bottom', toggleClass: { targets: ind, className: 'is-on' } });
  gsap.to('[data-sec-bar]', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });

  /* ---------- títulos de seção ---------- */
  $$('[data-split]:not([data-split="hero"])').forEach(h => {
    const w = splitWords(h);
    gsap.from(w, { yPercent: 115, rotate: 3, duration: 1.2, ease: EASE, stagger: .045, scrollTrigger: { trigger: h, start: 'top 85%' } });
  });

  /* ---------- reveals genéricos ---------- */
  gsap.set('[data-reveal]', { y: 32, opacity: 0, filter: 'blur(6px)' });
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%', once: true,
    onEnter: els => gsap.to(els, { y: 0, opacity: 1, filter: 'blur(0px)', duration: 1.1, ease: EASE, stagger: .08, clearProps: 'filter' }),
  });

  /* ---------- frase do sobre: palavras acendem com o scroll ---------- */
  const st = $('[data-words]');
  const sw = splitWords(st);
  gsap.fromTo(sw, { color: 'rgba(245,247,255,.14)' }, {
    color: (i, el) => (el.closest('.kw') ? '#2A45FF' : 'rgba(245,247,255,1)'), stagger: .1, ease: 'none',
    scrollTrigger: { trigger: st, start: 'top 80%', end: 'bottom 45%', scrub: true },
  });

  /* ---------- odometer ---------- */
  $$('.stat').forEach(card => {
    const cols = $$('.odo__col', card);
    gsap.set(cols, { yPercent: 0 });
    ScrollTrigger.create({
      trigger: card, start: 'top 85%', once: true,
      onEnter: () => cols.forEach((c, i) => {
        const d = +c.dataset.d;
        gsap.to(c, { yPercent: -((d + 10) / 20) * 100, duration: 2.2 + i * .25, ease: 'expo.out', delay: .15 + i * .08, onComplete: () => odoSettle(c, true) });
      }),
    });
  });

  /* ---------- matrizes ---------- */
  $$('[data-matrix]').forEach(m => ScrollTrigger.create({ trigger: m, start: 'top 85%', once: true, onEnter: () => lightMatrix(m) }));

  /* ---------- serviços ---------- */
  const items = $$('.svc__item');
  const screens = $$('.screen');
  const urls = ['vexo.app/landing', 'studio.com.br', 'app.suaempresa.com.br/pedidos', 'app · delivery', 'plataforma.io/painel', 'erp.suaempresa.com.br'];
  const urlEl = $('[data-svc-url]');
  const prog = $('[data-svc-progress]');
  let current = 0;
  function setService(i) {
    if (i === current) return;
    screens[current].classList.remove('is-active');
    screens[current].classList.add('is-leaving');
    const prev = screens[current];
    setTimeout(() => prev.classList.remove('is-leaving'), 950);
    screens[i].classList.remove('is-leaving');
    screens[i].classList.add('is-active');
    gsap.fromTo(urlEl, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: EASE, onStart: () => { urlEl.textContent = urls[i]; } });
    current = i;
  }

  const mm = gsap.matchMedia();
  mm.add('(min-width: 980px)', () => {
    items[0].classList.add('is-active');
    items.forEach((it, i) => ScrollTrigger.create({
      trigger: it, start: 'top 55%', end: 'bottom 55%',
      onToggle: s => { if (s.isActive) { items.forEach(x => x.classList.remove('is-active')); it.classList.add('is-active'); setService(i); } },
    }));
    gsap.to(prog, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.svc__list', start: 'top 55%', end: 'bottom 55%', scrub: true } });
    gsap.fromTo('.svc__window', { rotateX: 8, y: 40 }, { rotateX: 0, y: 0, ease: 'none', transformPerspective: 1200, scrollTrigger: { trigger: '.svc', start: 'top 90%', end: 'top 30%', scrub: true } });
    return () => items.forEach(x => x.classList.remove('is-active'));
  });
  mm.add('(max-width: 979px)', () => {
    items.forEach(it => {
      it.classList.add('is-active');
      gsap.from(it, { y: 30, opacity: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: it, start: 'top 88%' } });
    });
  });

  /* ---------- processo: horizontal fixo no desktop ---------- */
  mm.add('(min-width: 980px)', () => {
    const tr = $('[data-process-track]');
    const dist = () => tr.scrollWidth - innerWidth;
    const tw = gsap.to(tr, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: '[data-process]', pin: '.process__pin', start: 'top top', end: () => '+=' + dist(), scrub: 1, invalidateOnRefresh: true, refreshPriority: 1 },
    });
    gsap.to('[data-process-line]', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '[data-process]', start: 'top top', end: () => '+=' + dist(), scrub: 1 } });
    $$('.step').forEach(s => {
      gsap.from(s, { opacity: .25, y: 40, rotate: 2, ease: 'none', scrollTrigger: { trigger: s, containerAnimation: tw, start: 'left 95%', end: 'left 60%', scrub: true } });
    });
  });
  mm.add('(max-width: 979px)', () => {
    $$('.step').forEach(s => gsap.from(s, { y: 40, opacity: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: s, start: 'top 88%' } }));
  });

  /* ---------- imagens com clip-path reveal ---------- */
  // a revelação só começa quando a foto já está decodificada: rolando rápido,
  // ela não abre mais um quadro vazio
  const ready = img => (img.complete && img.naturalWidth ? Promise.resolve() : new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }))
    .then(() => (img.decode ? img.decode().catch(() => {}) : null));
  $$('[data-clip]').forEach(m => {
    const img = $('img', m);
    gsap.set(m, { clipPath: 'inset(100% 0% 0% 0% round 18px)' });
    gsap.set(img, { scale: 1.3 });
    ScrollTrigger.create({ trigger: m, start: 'top 92%', once: true, onEnter: () => ready(img).then(() => {
      gsap.to(m, { clipPath: 'inset(0% 0% 0% 0% round 18px)', duration: 1.4, ease: EASE_IO });
      gsap.to(img, { scale: 1, duration: 1.8, ease: EASE });
    }) });
  });
  // pré-carrega as fotos dos projetos assim que a página termina de abrir
  addEventListener('load', () => $$('.proj__media img, .services .screen img').forEach(img => ready(img)), { once: true });

  /* ---------- serviços: rolagem um pouco mais lenta, para as telas acompanharem ---------- */
  const setPace = slow => {
    const w = slow ? .55 : 1, t = slow ? .6 : 1;
    lenis.options.wheelMultiplier = w; lenis.options.touchMultiplier = t;
    lenis.options.lerp = slow ? .065 : .09;
    if (lenis.virtualScroll && lenis.virtualScroll.options) { lenis.virtualScroll.options.wheelMultiplier = w; lenis.virtualScroll.options.touchMultiplier = t; }
  };
  ScrollTrigger.create({ trigger: '.services', start: 'top 70%', end: 'bottom 30%', onToggle: s => setPace(s.isActive) });

  /* ---------- projetos: a imagem segue o mouse por dentro do card ---------- */
  if (fine) {
    $$('.proj').forEach(p => {
      const img = $('.proj__media img', p);
      const ix = gsap.quickTo(img, 'xPercent', { duration: .9, ease: 'power3' });
      const iy = gsap.quickTo(img, 'yPercent', { duration: .9, ease: 'power3' });
      p.addEventListener('pointermove', e => {
        const r = p.getBoundingClientRect();
        ix(((e.clientX - r.left) / r.width - .5) * -4);
        iy(((e.clientY - r.top) / r.height - .5) * -4);
      });
      p.addEventListener('pointerenter', () => gsap.to(img, { scale: 1.06, duration: 1, ease: EASE, overwrite: 'auto' }));
      p.addEventListener('pointerleave', () => { ix(0); iy(0); gsap.to(img, { scale: 1, duration: 1, ease: EASE, overwrite: 'auto' }); });
    });
  }

  /* ---------- CTA: moldura abre com o scroll ---------- */
  gsap.fromTo('[data-cta]', { clipPath: 'inset(6% 8% 6% 8% round 48px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none',
    scrollTrigger: { trigger: '.cta', start: 'top 95%', end: 'top 25%', scrub: true },
  });
  gsap.from('.cta__steps li', { y: 20, opacity: 0, duration: 1, ease: EASE, stagger: .08, scrollTrigger: { trigger: '.cta__steps', start: 'top 90%' } });

  /* ---------- footer: wordmark sobe ---------- */
  // letras do wordmark sobem em onda, do centro para as bordas
  const word = $('.footer__word-inner');
  word.innerHTML = word.textContent.split('').map(ch => `<span class="fl">${ch}</span>`).join('');
  // o nome ocupa a largura exata do footer, inteiro, sem cortar letra
  const fitWord = () => {
    word.style.fontSize = '100px';
    const w = word.scrollWidth, box = word.parentElement.clientWidth - parseFloat(getComputedStyle(word.parentElement).paddingLeft) * 2;
    word.style.fontSize = (100 * box / w).toFixed(2) + 'px';
  };
  fitWord();
  if (document.fonts) document.fonts.ready.then(() => { fitWord(); ScrollTrigger.refresh(); });
  addEventListener('resize', fitWord);
  const letters = $$('.fl', word);
  gsap.fromTo(letters, { yPercent: 105 }, {
    yPercent: 0, ease: 'none', stagger: { each: .06, from: 'center' },
    scrollTrigger: { trigger: '.footer__word', start: 'top bottom', end: 'bottom bottom', scrub: .6 },
  });
  gsap.from('.footer__top > *', { y: 40, opacity: 0, duration: 1.1, ease: EASE, stagger: .1, scrollTrigger: { trigger: '.footer', start: 'top 80%' } });

  /* ---------- botões magnéticos ---------- */
  if (fine) {
    $$('[data-magnetic]').forEach(btn => {
      const x = gsap.quickTo(btn, 'x', { duration: .6, ease: 'power3' });
      const y = gsap.quickTo(btn, 'y', { duration: .6, ease: 'power3' });
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        x((e.clientX - r.left - r.width / 2) * .25);
        y((e.clientY - r.top - r.height / 2) * .35);
      });
      btn.addEventListener('pointerleave', () => { x(0); y(0); });
    });
  }

  // o pin do Processo cria altura extra: ele precisa ser calculado antes dos gatilhos
  // que vêm depois dele na página (Projetos, Quem somos, FAQ, Contato)
  ScrollTrigger.sort();
  ScrollTrigger.refresh();

  addEventListener('load', () => {
    ScrollTrigger.refresh();
    // voltou de um projeto (index.html#projetos): reposiciona depois do pin calcular as alturas
    if (location.hash.length > 1 && !document.getElementById('loader')?.children.length) { const t = $(location.hash); if (t) lenis.scrollTo(t, { offset: -20, immediate: true }); }
  });
})();
