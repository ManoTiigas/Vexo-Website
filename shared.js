/* ==========================================================
   VEXO — compartilhado entre as páginas
   helpers · cursor líquido · transição entre páginas
   ========================================================== */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGsap = typeof window.gsap !== 'undefined';
  const root = document.documentElement;

  /* ---------- texto que rola nos botões ---------- */
  function rollButtons(scope = document) {
    $$('.btn__label', scope).forEach(l => {
      if (l.dataset.rolled) return;
      const t = l.textContent.trim();
      l.dataset.rolled = 1;
      l.setAttribute('aria-label', t);
      l.innerHTML = `<span class="btn__roll" aria-hidden="true"><span>${t}</span><span>${t}</span></span>`;
    });
  }

  /* ---------- quebra em palavras (mantém <em>, .muted, .kw) ---------- */
  function splitWords(el) {
    if (!el) return [];
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const i = document.createElement('span'); i.textContent = p;
            w.appendChild(i); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return $$('.w > span', el);
  }

  /* ---------- nav ---------- */
  function initNav() {
    const nav = $('[data-nav]'), burger = $('[data-burger]');
    if (!nav || !burger) return nav;
    burger.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    });
    $$('.nav__sheet a').forEach(a => a.addEventListener('click', () => {
      nav.classList.remove('is-open'); burger.setAttribute('aria-expanded', false);
    }));
    return nav;
  }

  /* ==========================================================
     CURSOR LÍQUIDO
     um ponto que estica com a velocidade e vira uma bolha
     azul com texto girando quando passa por um projeto
     ========================================================== */
  function initCursor() {
    const el = $('[data-cursor-el]');
    if (!el || !fine || reduce) return;
    root.classList.add('has-cursor');
    const pos = $('.cursor__pos', el), shape = $('.cursor__shape', el), label = $('[data-cursor-text]', el);

    let tx = -100, ty = -100, x = -100, y = -100, sx = 0, ang = 0, seen = false;
    addEventListener('pointermove', e => {
      tx = e.clientX; ty = e.clientY;
      if (!seen) { x = tx; y = ty; seen = true; el.classList.add('is-visible'); }
    }, { passive: true });
    document.addEventListener('pointerleave', () => el.classList.remove('is-visible'));
    document.addEventListener('pointerenter', () => seen && el.classList.add('is-visible'));
    addEventListener('pointerdown', () => el.classList.add('is-down'));
    addEventListener('pointerup', () => el.classList.remove('is-down'));

    let last = performance.now();
    const tick = now => {
      const dt = Math.min((now - last) / 16.667, 3); last = now;
      const k = 1 - Math.pow(1 - .2, dt);           // mola independente do fps
      const px = x, py = y;
      x += (tx - x) * k; y += (ty - y) * k;
      const vx = x - px, vy = y - py, sp = Math.hypot(vx, vy);
      const big = el.classList.contains('is-project');
      const target = Math.min(sp / (big ? 90 : 34), big ? .22 : .55);
      sx += (target - sx) * .2;
      if (sp > .4) ang = Math.atan2(vy, vx) * 180 / Math.PI;
      pos.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      shape.style.transform = `rotate(${ang}deg) scale(${1 + sx}, ${1 - sx * .5})`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    // estados por delegação (funciona com conteúdo gerado depois)
    let mode = '';
    document.addEventListener('pointerover', e => {
      const proj = e.target.closest('[data-cursor="project"]');
      const link = e.target.closest('a, button, [role="button"]');
      const next = proj ? 'project' : link ? 'link' : '';
      if (next === mode && !proj) return;
      mode = next;
      el.classList.toggle('is-project', next === 'project');
      el.classList.toggle('is-link', next === 'link');
      if (proj) label.textContent = proj.dataset.cursorLabel || 'Ver projeto';
    });
  }

  /* ==========================================================
     TRANSIÇÃO ENTRE PÁGINAS
     sai: painel azul abre em círculo a partir do clique
     entra: o painel sobe e revela a página
     ========================================================== */
  const KEY = 'vexo-pt';
  const pt = $('[data-pt-el]');
  const ptPanel = pt && $('.pt__panel', pt);
  const ptTitle = pt && $('.pt__title', pt);
  const ptKicker = pt && $('.pt__kicker', pt);
  const ptLogo = pt && $('.pt__logo img', pt);
  // indo para a Home (título "Vexo"), o painel mostra o logo no lugar do texto
  const isHome = t => !t || t === 'Vexo';
  const setLogo = on => { pt.classList.toggle('is-logo', on); };
  let leaving = false;

  function go(url, { x = innerWidth / 2, y = innerHeight / 2, title = 'Vexo', kicker = '' } = {}) {
    if (leaving) return;
    if (!pt || !hasGsap || reduce) { location.href = url; return; }
    leaving = true;
    try { sessionStorage.setItem(KEY, JSON.stringify({ title, kicker })); } catch (e) {}
    if (window.vexoLenis) window.vexoLenis.stop();
    const logo = isHome(title);
    setLogo(logo);
    ptTitle.textContent = logo ? '' : title; ptKicker.textContent = kicker;
    const words = splitWords(ptTitle);
    gsap.set(pt, { visibility: 'visible', pointerEvents: 'auto' });
    if (logo) gsap.set(ptLogo, { yPercent: 110 });
    gsap.set(ptKicker, { opacity: 0, y: 12 });
    gsap.set(words, { yPercent: 150 });
    const tl = gsap.timeline({ onComplete: () => { location.href = url; } });
    tl.fromTo(ptPanel, { clipPath: `circle(0% at ${x}px ${y}px)` },
                       { clipPath: `circle(150% at ${x}px ${y}px)`, duration: 1, ease: 'power3.inOut' })
      .to('main', { scale: .96, opacity: .6, duration: 1, ease: 'power3.inOut', transformOrigin: `50% ${scrollY + y}px` }, 0)
      .to(ptKicker, { opacity: 1, y: 0, duration: .6, ease: 'expo.out' }, .45)
      .to(words, { yPercent: 0, duration: .8, ease: 'expo.out', stagger: .05 }, .5)
      .to(logo ? ptLogo : {}, logo ? { yPercent: 0, duration: .8, ease: 'expo.out' } : { duration: 0 }, .5)
      .to({}, { duration: .15 });
  }

  // chega na página: o painel já está cobrindo (classe pt-enter vem do <head>)
  function enter() {
    let data = null;
    try { data = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (e) {}
    const done = () => { root.classList.remove('pt-enter'); dispatchEvent(new Event('vexo:entered')); };
    if (!root.classList.contains('pt-enter') || !pt) { window.vexoEntered = true; return; }
    if (!hasGsap || reduce) { done(); window.vexoEntered = true; return; }
    const logo = isHome(data && data.title);
    setLogo(logo);
    ptTitle.textContent = data && !logo ? data.title : '';
    ptKicker.textContent = data ? data.kicker : '';
    const words = splitWords(ptTitle);
    gsap.set(pt, { visibility: 'visible' });
    if (logo) gsap.set(ptLogo, { yPercent: 0 });
    const tl = gsap.timeline({ delay: .2, onComplete: () => { gsap.set(pt, { visibility: 'hidden', pointerEvents: 'none', clearProps: 'clipPath' }); } });
    tl.to(words, { yPercent: -150, duration: .6, ease: 'power3.in', stagger: .03 }, 0)
      .to(logo ? ptLogo : {}, logo ? { yPercent: -110, duration: .6, ease: 'power3.in' } : { duration: 0 }, 0)
      .to(ptKicker, { opacity: 0, y: -10, duration: .4, ease: 'power2.in' }, 0)
      .fromTo(ptPanel, { clipPath: 'inset(0% 0% 0% 0% round 0px)' },
              { clipPath: 'inset(0% 0% 100% 0% round 0px 0px 48px 48px)', duration: 1.1, ease: 'power4.inOut' }, .35)
      .add(() => { window.vexoEntered = true; done(); }, .75);
  }

  function initLinks() {
    document.addEventListener('click', e => {
      const a = e.target.closest('a[data-pt]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      go(a.getAttribute('href'), { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2, title: a.dataset.pt || 'Vexo', kicker: a.dataset.ptKicker || '' });
    });
    // voltar pelo navegador (bfcache): limpa o painel
    addEventListener('pageshow', e => {
      if (!e.persisted || !pt) return;
      leaving = false;
      if (hasGsap) { gsap.set(pt, { visibility: 'hidden', pointerEvents: 'none' }); gsap.set('main', { clearProps: 'transform,opacity' }); }
      if (window.vexoLenis) window.vexoLenis.start();
    });
  }

  window.Vexo = { $, $$, reduce, fine, hasGsap, rollButtons, splitWords, initNav, go };

  initCursor();
  initLinks();
  enter();
})();
