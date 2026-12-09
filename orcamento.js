/* ==========================================================
   VEXO — página de proposta (orcamento.html)
   validação, máscaras, lista de soluções e envio
   ========================================================== */
(() => {
  // Troque pelo número real (só dígitos, com DDI e DDD) — o mesmo do main.js
  const WHATSAPP = '558185104573';
  // Se tiver um serviço que receba formulários (Formspree, Make, Zapier, API própria),
  // coloque o endereço aqui: o pedido vai por POST em JSON e o WhatsApp vira só um extra.
  // Vazio = o pedido sai montado para o WhatsApp da Vexo.
  const FORM_ENDPOINT = '';

  const { $, $$, reduce, hasGsap, rollButtons, splitWords, initNav } = window.Vexo;
  const root = document.documentElement;

  $$('[data-whatsapp]').forEach(a => {
    a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Olá! Quero um diagnóstico gratuito com a Vexo.')}`;
    a.target = '_blank'; a.rel = 'noopener';
  });
  rollButtons();
  initNav();

  const form = $('[data-oc-form]');
  const done = $('[data-oc-done]');

  /* ---------- máscaras ---------- */
  const whats = $('#f-whats');
  whats.addEventListener('input', () => {
    const d = whats.value.replace(/\D/g, '').slice(0, 11);
    whats.value = !d ? '' : d.length <= 2 ? `(${d}` : d.length <= 6 ? `(${d.slice(0, 2)}) ${d.slice(2)}`
      : d.length <= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  });
  const invest = $('#f-invest');
  invest.addEventListener('input', () => {
    const d = invest.value.replace(/\D/g, '').slice(0, 9);
    invest.value = d ? 'R$ ' + Number(d).toLocaleString('pt-BR') : '';
  });

  /* ---------- lista de soluções (várias escolhas) ---------- */
  const ms = $('[data-ms]'), msBtn = $('[data-ms-btn]'), msVal = $('[data-ms-value]');
  const boxes = $$('input[name="solucoes"]', ms);
  const msOpen = open => { ms.classList.toggle('is-open', open); msBtn.setAttribute('aria-expanded', open); };
  const msRender = () => {
    const sel = boxes.filter(b => b.checked).map(b => b.value);
    msVal.textContent = !sel.length ? 'Selecione' : sel.length <= 2 ? sel.join(', ') : `${sel.length} soluções`;
    msBtn.classList.toggle('is-empty', !sel.length);
    if (sel.length) clearError(msBtn.closest('.oc__field'));
  };
  msBtn.addEventListener('click', () => msOpen(!ms.classList.contains('is-open')));
  boxes.forEach(b => b.addEventListener('change', msRender));
  document.addEventListener('pointerdown', e => { if (!ms.contains(e.target)) msOpen(false); });
  ms.addEventListener('keydown', e => { if (e.key === 'Escape') { msOpen(false); msBtn.focus(); } });
  msRender();

  /* ---------- lista de porte (escolha única) ---------- */
  const dd = $('[data-dd]'), ddBtn = $('[data-dd-btn]'), ddVal = $('[data-dd-value]');
  const ddInput = $('input[name="porte"]', dd);
  const ddOpts = $$('[data-value]', dd);
  const ddOpen = (open, focusSel) => {
    dd.classList.toggle('is-open', open); ddBtn.setAttribute('aria-expanded', open);
    if (open && focusSel) (ddOpts.find(o => o.getAttribute('aria-selected') === 'true') || ddOpts[0]).focus({ preventScroll: true });
  };
  const ddPick = o => {
    ddOpts.forEach(x => x.setAttribute('aria-selected', x === o ? 'true' : 'false'));
    ddInput.value = o.dataset.value; ddVal.textContent = o.dataset.value;
    ddBtn.classList.remove('is-empty'); ddBtn.classList.add('is-filled');
    ddInput.dispatchEvent(new Event('change', { bubbles: true }));
    ddOpen(false); ddBtn.focus({ preventScroll: true });
  };
  ddBtn.addEventListener('click', () => { const o = !dd.classList.contains('is-open'); if (o) msOpen(false); ddOpen(o); });
  ddBtn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); msOpen(false); ddOpen(true, true); } });
  ddOpts.forEach((o, i) => {
    o.addEventListener('click', () => ddPick(o));
    o.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); (ddOpts[i + 1] || ddOpts[0]).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (ddOpts[i - 1] || ddOpts[ddOpts.length - 1]).focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); ddOpen(false); ddBtn.focus(); }
    });
  });
  document.addEventListener('pointerdown', e => { if (!dd.contains(e.target)) ddOpen(false); });
  msBtn.addEventListener('click', () => ddOpen(false));

  /* ---------- validação ---------- */
  const rules = {
    nome: v => v.trim().split(/\s+/).filter(Boolean).length >= 2 || 'Escreva nome e sobrenome.',
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Esse e-mail não parece certo.',
    whatsapp: v => v.replace(/\D/g, '').length >= 10 || 'Informe o DDD e o número.',
    empresa: v => v.trim().length >= 2 || 'Qual é o nome do negócio?',
    segmento: v => v.trim().length >= 2 || 'Conte em que segmento você atua.',
    tempo: v => v.trim().length >= 1 || 'Há quanto tempo o negócio existe?',
    porte: v => !!v || 'Escolha o porte.',
    investimento: v => v.replace(/\D/g, '').length >= 1 || 'Informe uma faixa, mesmo aproximada.',
    origem: v => v.trim().length >= 2 || 'Conte como chegou até nós.',
    mensagem: v => v.trim().length >= 15 || 'Escreva um pouco mais (pelo menos uma frase).',
  };
  const fieldOf = el => el.closest('.oc__field');
  function setError(field, msg) {
    field.classList.add('has-error');
    $('.oc__err', field).textContent = msg;
    const c = $('input:not([type=checkbox]):not([type=hidden]), textarea, select, .oc__ms-btn', field);
    c && c.setAttribute('aria-invalid', 'true');
  }
  function clearError(field) {
    if (!field) return;
    field.classList.remove('has-error');
    const c = $('input:not([type=checkbox]):not([type=hidden]), textarea, select, .oc__ms-btn', field);
    c && c.removeAttribute('aria-invalid');
  }
  Object.keys(rules).forEach(name => {
    const el = form.elements[name];
    const check = () => { const r = rules[name](el.value); r === true ? clearError(fieldOf(el)) : null; };
    el.addEventListener('input', check);
    el.addEventListener('change', check);
    el.addEventListener('blur', () => { if (el.value) { const r = rules[name](el.value); r === true ? clearError(fieldOf(el)) : setError(fieldOf(el), r); } });
  });

  function validate() {
    let first = null;
    Object.keys(rules).forEach(name => {
      const el = form.elements[name]; const r = rules[name](el.value);
      if (r !== true) { setError(fieldOf(el), r); first = first || (el.type === 'hidden' ? $('.oc__ms-btn', fieldOf(el)) : el); }
    });
    if (!boxes.some(b => b.checked)) { setError(msBtn.closest('.oc__field'), 'Escolha pelo menos uma solução.'); first = first || msBtn; }
    return first;
  }

  /* ---------- envio ---------- */
  function buildData() {
    const f = form.elements;
    return {
      nome: f.nome.value.trim(), email: f.email.value.trim(), whatsapp: f.whatsapp.value.trim(),
      empresa: f.empresa.value.trim(), segmento: f.segmento.value.trim(), tempo_de_mercado: f.tempo.value.trim(),
      porte: f.porte.value, solucoes: boxes.filter(b => b.checked).map(b => b.value),
      investimento: f.investimento.value.trim(), origem: f.origem.value.trim(), mensagem: f.mensagem.value.trim(),
    };
  }
  function toMessage(d) {
    return [
      `Olá, Vexo! Vim pelo site e quero uma proposta.`, ``,
      `*Nome:* ${d.nome}`, `*Empresa:* ${d.empresa} (${d.segmento})`, `*Porte:* ${d.porte}`,
      `*Tempo de mercado:* ${d.tempo_de_mercado}`, `*Soluções:* ${d.solucoes.join(', ')}`,
      `*Investimento:* ${d.investimento}`, `*E-mail:* ${d.email}`, `*WhatsApp:* ${d.whatsapp}`,
      `*Como encontrou a Vexo:* ${d.origem}`, ``, `*O problema:*`, d.mensagem,
    ].join('\n');
  }

  function showDone(d, viaWhats, wa) {
    const first = d.nome.split(/\s+/)[0];
    $('[data-oc-done-title]').textContent = `Recebido, ${first}.`;
    $('[data-oc-done-text]').textContent = viaWhats
      ? 'Abrimos o WhatsApp com o seu pedido já escrito. É só enviar a mensagem e a gente responde por lá. Se a janela não abriu, use o botão abaixo.'
      : 'Recebemos o seu pedido. Vamos ler com calma e responder pelo WhatsApp ou e-mail que você informou.';
    const b = $('[data-whatsapp-done]'); b.href = wa;
    b.hidden = false;
    form.hidden = true; done.hidden = false;
    done.classList.add('is-in');
    if (hasGsap && !reduce) gsap.from(done.children, { y: 24, opacity: 0, duration: .8, ease: 'expo.out', stagger: .07 });
    done.focus({ preventScroll: true });
    const top = done.getBoundingClientRect().top + scrollY - 140;
    if (window.vexoLenis) window.vexoLenis.scrollTo(Math.max(0, top), { duration: 1 }); else scrollTo({ top: Math.max(0, top) });
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.elements.site.value) return;            // robô preencheu a isca
    const bad = validate();
    if (bad) {
      msOpen(false); ddOpen(false);
      const t = bad.getBoundingClientRect().top + scrollY - 160;
      if (window.vexoLenis) window.vexoLenis.scrollTo(Math.max(0, t), { duration: .8 }); else scrollTo({ top: Math.max(0, t) });
      setTimeout(() => bad.focus({ preventScroll: true }), 120);
      return;
    }
    const d = buildData();
    const wa = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(toMessage(d))}`;

    if (FORM_ENDPOINT) {
      form.classList.add('is-sending');
      try {
        const r = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d) });
        if (!r.ok) throw new Error(r.status);
        showDone(d, false, wa);
      } catch (err) {
        form.classList.remove('is-sending');
        setError(fieldOf(form.elements.mensagem), 'Não deu para enviar agora. Tente de novo ou chame no WhatsApp.');
      }
      return;
    }
    window.open(wa, '_blank', 'noopener');
    showDone(d, true, wa);
  });

  /* ---------- animação de entrada ---------- */
  if (!hasGsap || reduce) { root.classList.remove('js'); return; }
  const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  window.vexoLenis = lenis;
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  const words = splitWords($('[data-oc-title]'));
  const ins = $$('[data-oc-in]');
  gsap.set(words, { yPercent: 110 });
  gsap.set(ins, { y: 28, opacity: 0 });
  const play = () => {
    gsap.to(words, { yPercent: 0, duration: 1, ease: 'expo.out', stagger: .06 });
    gsap.to(ins, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: .05, delay: .1, clearProps: 'transform' });
  };
  if (root.classList.contains('pt-enter') && !window.vexoEntered) addEventListener('vexo:entered', play, { once: true });
  else play();
})();
