/* ==========================================================
   VEXO — loader (clip-path reveal)
   O cartão central com a arte abre até virar a moldura do hero.
   As palavras e legendas trocam de lugar em volta do cartão até
   a pessoa rolar, tocar, apertar ↓ / espaço ou passar 10 s.
   Ao abrir, chama window.vexoStart() (definido em main.js).
   ========================================================== */
(() => {
  const root = document.documentElement;
  const loader = document.getElementById('loader');
  if (!loader) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // sem loader: esvazia o slot e o main.js começa sozinho
  if (root.hasAttribute('data-skip-loader') || reduce || typeof window.gsap === 'undefined') {
    loader.replaceChildren();
    return;
  }

  // o loader sempre começa do topo (o navegador não restaura a rolagem)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const toTop = () => { scrollTo(0, 0); if (window.vexoLenis) window.vexoLenis.scrollTo(0, { immediate: true, force: true }); };
  toTop();
  addEventListener('load', toTop, { once: true });
  const hash = location.hash.length > 1 ? location.hash : '';

  const stage = loader.querySelector('.ld-stage');
  const art = loader.querySelector('.ld-art');
  const INTERVAL = 2.4;

  /* ---------- texto trocando de lugar em volta do cartão ---------- */
  const motion = gsap.matchMedia();
  motion.add({ desktop: '(min-aspect-ratio: 1/1)', mobile: '(max-aspect-ratio: 1/1)' }, () => {
    for (const group of ['.ld-headline', '.ld-captions']) {
      const positions = gsap.utils.toArray(`${group} .ld-pos`, stage);
      const slots = positions.map(p => {
        const cs = getComputedStyle(p);
        const x = parseFloat(cs.getPropertyValue('--x'));
        return {
          x, y: parseFloat(cs.getPropertyValue('--y')),
          edge: x < 50 ? -55 : 155,
          align: parseFloat(cs.getPropertyValue('--align-x')),
          scale: parseFloat(cs.getPropertyValue('--scale')),
        };
      });
      const cycle = gsap.timeline({ repeat: -1, delay: .4 });
      const EXIT = .74, ENTER = .84, STAGGER = .07;

      positions.forEach((pos, i) => {
        const text = pos.firstElementChild;
        const fixed = text.hasAttribute('data-fixed-scale');
        const first = slots[i];
        gsap.set(pos, { x: 0, y: 0, xPercent: first.x, yPercent: first.y });
        gsap.set(text, { x: 0, xPercent: first.align, scale: first.scale });

        for (let step = 0; step < slots.length; step++) {
          const from = slots[(i + step) % slots.length];
          const to = slots[(i + step + 1) % slots.length];
          const end = (step + 1) * INTERVAL - (slots.length - 1 - i) * STAGGER;
          const out = end - ENTER;
          cycle.to(pos, { xPercent: from.edge, duration: EXIT, ease: 'power2.in' }, out - EXIT);
          // troca de faixa, alinhamento e escala enquanto está fora da tela
          cycle.set(pos, { xPercent: to.edge, yPercent: to.y }, out);
          cycle.set(text, { xPercent: to.align, scale: fixed ? 1 : to.scale }, out);
          cycle.to(pos, { xPercent: to.x, duration: ENTER, ease: 'power3.out' }, out);
        }
      });
    }
  });

  // entrada do próprio loader
  gsap.from(art, { clipPath: 'inset(50% 22% 50% 22% round 120px)', duration: 1.5, ease: 'expo.inOut' });
  gsap.from(art.querySelector('img'), { scale: 1.5, duration: 2.2, ease: 'expo.out' });

  /* ---------- gatilhos ---------- */
  const input = new AbortController();
  const opt = { passive: true, signal: input.signal };
  const timer = setTimeout(reveal, 10000);
  addEventListener('wheel', e => { if (e.deltaY > 0) reveal(); }, opt);
  addEventListener('keydown', e => {
    if (!['ArrowDown', 'PageDown', 'End', ' ', 'Enter'].includes(e.key)) return;
    e.preventDefault(); reveal();
  }, { signal: input.signal });
  let ty;
  addEventListener('touchstart', e => { ty = e.touches[0]?.clientY; }, opt);
  addEventListener('touchmove', e => { if (ty - e.touches[0]?.clientY > 16) reveal(); }, opt);
  loader.addEventListener('click', reveal, { signal: input.signal });

  /* ---------- clip-path reveal: cartão → moldura do hero ---------- */
  let done = false;
  function reveal() {
    if (done) return; done = true;
    clearTimeout(timer);
    input.abort();

    toTop();
    const frame = document.querySelector('[data-hero-frame]');
    const heroArt = frame.querySelector('.hero__art');
    const card = art.getBoundingClientRect();
    const f = frame.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(art).borderTopLeftRadius);
    const frameRadius = getComputedStyle(frame).borderTopLeftRadius;
    const aspect = (heroArt.naturalWidth / heroArt.naturalHeight) || 16 / 9;
    const coverScale = Math.max(card.width / aspect, card.height) / Math.max(f.width / aspect, f.height);
    const clip = `inset(${card.top - f.top}px ${f.right - card.right}px ${f.bottom - card.bottom}px ${card.left - f.left}px round ${radius}px)`;

    // o loader vira só a camada de texto; o hero assume o cartão
    loader.style.pointerEvents = 'none';
    gsap.set(loader, { backgroundColor: 'transparent' });
    gsap.set(art, { visibility: 'hidden' });
    gsap.set('[data-nav]', { autoAlpha: 0 });

    // 1) antecipação: o cartão recolhe um pouco, como quem toma impulso
    // 2) a moldura abre até o hero inteiro; a arte vem um passo atrás, dando profundidade
    // 3) o raio dos cantos se desfaz junto com a abertura
    const squeeze = Math.min(18, card.width * .03);
    const tight = `inset(${card.top - f.top + squeeze}px ${f.right - card.right + squeeze}px ${f.bottom - card.bottom + squeeze}px ${card.left - f.left + squeeze}px round ${radius + 10}px)`;
    const full = `inset(0px 0px 0px 0px round ${frameRadius})`;
    const T = .34;                                   // fim da antecipação

    gsap.timeline({
      onComplete: () => {
        motion.revert();
        loader.remove();
        gsap.set(frame, { clipPath: full });
        // abriu com âncora na URL (ex.: #faq): desce até ela depois da abertura
        const t = hash && document.querySelector(hash);
        if (t && window.vexoLenis) window.vexoLenis.scrollTo(t, { offset: -20, duration: 1.6 });
      },
    })
      .fromTo(frame, { clipPath: clip }, { clipPath: tight, duration: T, ease: 'power2.out' }, 0)
      .fromTo(frame, { clipPath: tight }, { clipPath: full, duration: 1.3, ease: 'power4.inOut', immediateRender: false }, T)
      .fromTo(heroArt, {
        x: card.left + card.width / 2 - (f.left + f.width / 2),
        y: card.top + card.height / 2 - (f.top + f.height / 2),
        scale: coverScale * 1.04,
      }, { x: 0, y: 0, scale: 1, duration: 1.5, ease: 'power4.inOut', clearProps: 'transform' }, T + .05)
      .to(stage.querySelector('.ld-text'), { opacity: 0, duration: .5, ease: 'power2.inOut' }, T * .6)
      .to('[data-nav]', { autoAlpha: 1, duration: .6, ease: 'power3.out', clearProps: 'opacity,visibility' }, T + .9)
      .add(() => window.vexoStart && window.vexoStart(), T + .62);
  }
})();
