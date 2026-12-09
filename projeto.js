/* ==========================================================
   VEXO — página de projeto (projeto.html?p=<slug>)
   ========================================================== */
(() => {
  const WHATSAPP = '558185104573'; // mesmo número do main.js
  const { $, $$, reduce, fine, hasGsap, rollButtons, splitWords, initNav } = window.Vexo;
  const root = document.documentElement;
  const list = window.VEXO_PROJECTS || [];

  /* ---------- dados ---------- */
  const slug = new URLSearchParams(location.search).get('p');
  let idx = list.findIndex(p => p.slug === slug);
  if (idx < 0) idx = 0;
  const pj = list[idx];
  const next = list[(idx + 1) % list.length];
  const n = i => String(i + 1).padStart(2, '0');

  document.title = `${pj.title} — Vexo`;
  const fill = { ...pj, index: `Projeto ${n(idx)} / ${n(list.length - 1)}` };
  $$('[data-pj]').forEach(el => { el.textContent = fill[el.dataset.pj] || ''; });
  $$('[data-pj-img]').forEach(img => { img.src = pj.img; img.alt = pj.title; });
  $('[data-pj-features]').innerHTML = pj.features.map((f, i) => `<li data-reveal><span class="mono">${n(i)}</span>${f}</li>`).join('');

  const nx = $('[data-pj-next]');
  nx.href = `projeto.html?p=${next.slug}`;
  nx.dataset.pt = next.title;
  nx.dataset.ptKicker = `Projeto · ${n((idx + 1) % list.length)}`;
  $('[data-pj-next-title]').textContent = next.title;
  const nimg = $('[data-pj-next-img]'); nimg.src = next.img; nimg.alt = next.title;

  $$('[data-whatsapp]').forEach(a => {
    a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Olá! Vi o projeto "${pj.title}" e quero um diagnóstico gratuito com a Vexo.`)}`;
    a.target = '_blank'; a.rel = 'noopener';
  });

  rollButtons();
  const nav = initNav();

  /* ---------- fluido no CTA ---------- */
  // no celular o líquido fica desligado: página mais leve e bateria poupada
  const lite = matchMedia('(pointer: coarse), (max-width: 767px)').matches;
  if (!reduce && !lite && window.VexoFluid) {
    const cc = $('[data-fluid="cta"]');
    cc && VexoFluid(cc, { host: $('.cta__frame'), intensity: .07, force: 2600, curl: 12, radius: .14, densityDiss: 2.2, colors: [[.55, .65, 1], [.26, .84, .97], [1, 1, 1], [.4, .5, 1]] });
  }

  if (!hasGsap || reduce) { root.classList.remove('js'); return; }

  gsap.registerPlugin(ScrollTrigger);
  const EASE = 'expo.out';

  /* ---------- Lenis ---------- */
  const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  window.vexoLenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = $(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); lenis.scrollTo(t, { offset: -20, duration: 1.4 });
  }));
  let lastY = 0;
  lenis.on('scroll', ({ scroll }) => {
    if (!nav.classList.contains('is-open')) nav.classList.toggle('is-hidden', scroll > lastY && scroll > 200);
    lastY = scroll;
  });

  /* ---------- entrada ---------- */
  const titleWords = splitWords($('[data-pj-title]'));
  gsap.set(titleWords, { yPercent: 115, rotate: 4 });
  gsap.set('[data-pj-fade]', { y: 24, opacity: 0, filter: 'blur(8px)' });
  gsap.set('[data-pj-cover]', { clipPath: 'inset(40% 8% 0% 8% round 40px)' });
  gsap.set('[data-pj-cover] img', { scale: 1.25 });

  function intro() {
    lenis.start();
    gsap.timeline({ defaults: { ease: EASE } })
      .to(titleWords, { yPercent: 0, rotate: 0, duration: 1.4, stagger: .06 }, 0)
      .to('[data-pj-fade]', { y: 0, opacity: 1, filter: 'blur(0px)', duration: 1.2, stagger: .08, clearProps: 'filter' }, .25)
      .to('[data-pj-cover]', { clipPath: 'inset(0% 0% 0% 0% round 28px)', duration: 1.6, ease: 'power4.inOut' }, .35)
      .to('[data-pj-cover] img', { scale: 1, duration: 2, ease: EASE }, .35);
  }
  if (root.classList.contains('pt-enter')) {
    lenis.stop();
    if (window.vexoEntered) intro(); else addEventListener('vexo:entered', intro, { once: true });
  } else requestAnimationFrame(intro);

  /* capa: parallax ao rolar */
  gsap.to('[data-pj-cover] img', { yPercent: -12, ease: 'none', scrollTrigger: { trigger: '.pj-cover', start: 'top top', end: 'bottom top', scrub: true } });

  /* ---------- textos: palavras acendem com o scroll ---------- */
  $$('[data-pj-words]').forEach(p => {
    const w = splitWords(p);
    gsap.fromTo(w, { opacity: .12 }, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: p, start: 'top 85%', end: 'bottom 55%', scrub: true } });
  });

  /* ---------- reveals ---------- */
  gsap.set('[data-reveal]', { y: 28, opacity: 0 });
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 90%', once: true,
    onEnter: els => gsap.to(els, { y: 0, opacity: 1, duration: 1, ease: EASE, stagger: .07 }),
  });

  /* ---------- explorar: aproxima e percorre a tela com o scroll ---------- */
  const zImg = $('[data-pj-zoom-img]');
  gsap.timeline({ scrollTrigger: { trigger: '[data-pj-zoom]', start: 'top top', end: 'bottom bottom', scrub: 1 } })
    .fromTo('.pj-window', { scale: .86, rotateX: 10, transformPerspective: 1400 }, { scale: 1, rotateX: 0, duration: .2, ease: 'power2.out' }, 0)
    .fromTo(zImg, { scale: 1, transformOrigin: '0% 0%' }, { scale: 2, duration: .3, ease: 'power2.inOut' }, .15)
    .to(zImg, { transformOrigin: '100% 100%', duration: .45, ease: 'none' }, .3)
    .to(zImg, { scale: 1, duration: .25, ease: 'power2.inOut' }, .75);

  /* ---------- próximo projeto ---------- */
  const nt = splitWords($('[data-pj-next-title]'));
  gsap.from(nt, { yPercent: 115, rotate: 3, duration: 1.2, ease: EASE, stagger: .05, scrollTrigger: { trigger: '.pj-next', start: 'top 75%' } });
  gsap.fromTo('.pj-next__media', { clipPath: 'inset(100% 0% 0% 0% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 18px)', duration: 1.4, ease: 'power4.inOut', scrollTrigger: { trigger: '.pj-next', start: 'top 70%' } });

  /* ---------- CTA ---------- */
  $$('.cta [data-split]').forEach(h => gsap.from(splitWords(h), { yPercent: 115, duration: 1.2, ease: EASE, stagger: .05, scrollTrigger: { trigger: h, start: 'top 85%' } }));
  gsap.fromTo('[data-cta]', { clipPath: 'inset(6% 8% 6% 8% round 48px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none',
    scrollTrigger: { trigger: '.cta', start: 'top 95%', end: 'top 25%', scrub: true },
  });

  /* ---------- botões magnéticos ---------- */
  if (fine) {
    $$('[data-magnetic]').forEach(btn => {
      const x = gsap.quickTo(btn, 'x', { duration: .6, ease: 'power3' });
      const y = gsap.quickTo(btn, 'y', { duration: .6, ease: 'power3' });
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        x((e.clientX - r.left - r.width / 2) * .25); y((e.clientY - r.top - r.height / 2) * .35);
      });
      btn.addEventListener('pointerleave', () => { x(0); y(0); });
    });
  }

  addEventListener('load', () => ScrollTrigger.refresh());
})();
