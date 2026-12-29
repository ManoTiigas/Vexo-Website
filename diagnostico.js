/* Diagnóstico Vexo: conversa guiada + resultado por área.
   A partir do WhatsApp informado, cada resposta é salva no CRM (lead.js). */
(() => {
  // quem aparece no chat (a foto está em diagnostico.css). O atendimento é automático e a saudação diz isso.
  const BOT = 'Cleber';
  const WHATSAPP = '558185104573';

  const $ = (s, c = document) => c.querySelector(s);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const log = $('[data-log]'), dock = $('[data-dock]'), slot = $('[data-input]'), back = $('[data-back]'), note = $('.dg__note');
  const result = $('[data-result]'), bar = $('[data-bar]'), fill = $('[data-bar-fill]'), count = $('[data-count]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const { utm, novoId, enviar } = window.VexoLead || { utm: {}, novoId: () => '', enviar: async () => false };

  /* perguntas: `area` = vale nota (a posição da opção define 0, 25, 50, 75 ou 100) */
  const Q = [
    { key: 'nome', type: 'text', ac: 'name', ph: 'Seu nome', ask: 'Para começar, qual é o seu **nome**?' },
    { key: 'whatsapp', type: 'tel', ac: 'tel', ph: '(81) 98765-4321', ask: 'Prazer, {primeiro}. Qual o seu **WhatsApp**?' },
    { key: 'email', type: 'email', ac: 'email', ph: 'voce@empresa.com.br', ask: 'E o seu melhor **e-mail**?' },
    { key: 'empresa', type: 'text', ac: 'organization', ph: 'Nome da empresa', ask: 'Qual o **nome da sua empresa**?', skip: 'Ainda não tenho empresa' },
    { key: 'segmento', type: 'text', ph: 'Ex.: restaurante, clínica, loja', ask: 'Qual o **segmento** do negócio?' },
    { key: 'porte', ask: 'Quantas **pessoas** trabalham com você?',
      opts: ['Só eu', '2 a 10 pessoas', '11 a 50 pessoas', '51 a 100 pessoas', 'Mais de 100 pessoas'] },
    { key: 'presenca', echo: ["Certo. Tem espaço para ser mais encontrado.","Entendi. A base existe, falta atualizar.","Boa, essa parte já trabalha a favor de vocês."], area: 'Presença', ask: 'Agora, a operação. Quando alguém **procura a empresa na internet**, o que encontra?',
      opts: ['Quase nada', 'Só as redes sociais', 'Um site desatualizado', 'Um site que apresenta bem a empresa', 'Um site que traz contatos com frequência'] },
    { key: 'vendas', echo: ["Entendi. Assim o histórico do cliente fica em cada celular.","Já ajuda, mas alguém precisa lembrar de anotar.","Ótimo, ter o cliente registrado facilita o resto."], area: 'Vendas', ask: 'Como os **pedidos e clientes** são atendidos e acompanhados?',
      opts: ['Cada um no seu WhatsApp, sem registro', 'WhatsApp Business com respostas prontas', 'Anotamos em uma planilha', 'Um sistema registra cada cliente', 'Tudo registrado, com partes automáticas'] },
    { key: 'processos', echo: ["É bem comum, e costuma pesar quando o volume cresce.","Entendi. Cada parte resolvida em um lugar diferente.","Muito bom, o processo já tem um lugar certo."], area: 'Processos', ask: 'Como o **trabalho do dia a dia** é controlado?',
      opts: ['De cabeça, papel e mensagens', 'Em planilhas', 'Em vários aplicativos soltos', 'Um sistema cobre boa parte', 'Um sistema feito para o nosso processo'] },
    { key: 'integracao', echo: ["Entendi. Vamos levar isso em conta.","Certo, já tem um começo aí.","Ótimo, isso evita bastante retrabalho."], area: 'Integração', ask: 'As ferramentas que vocês usam **conversam entre si**?',
      opts: ['Quase não usamos ferramentas', 'Não, a mesma informação é digitada várias vezes', 'Algumas poucas conversam', 'A maioria conversa', 'Sim, está tudo integrado'] },
    { key: 'dados', echo: ["Certo. Decidir assim dá mais trabalho.","Bom, os números já existem. Falta chegarem sozinhos.","Muito bom, decidir com número à mão muda o jogo."], area: 'Dados', ask: 'E para **tomar decisões**, como vocês veem os números?',
      opts: ['Na base do sentimento', 'Juntamos na mão quando precisa', 'Em planilhas atualizadas', 'Em relatórios dos sistemas', 'Em um painel atualizado na hora'] },
    { key: 'dor', ask: 'O que mais **atrapalha** hoje?',
      opts: ['Perder cliente por demora no atendimento', 'Retrabalho e tarefas repetidas', 'Não saber os números do negócio', 'Ser pouco encontrado na internet', 'A ferramenta atual não atende'] },
    { key: 'prazo', ask: 'Última: **quando** você quer resolver isso?',
      opts: ['O quanto antes', 'Nos próximos 3 meses', 'Ainda este ano', 'Só estou pesquisando'] },
  ];

  // `now` acompanha a resposta dada (posições 0 a 3; a posição 4 é nota máxima)
  const AREAS = {
    'Presença': {
      now: ['Quem procura a empresa na internet quase não encontra informação.', 'Quem procura encontra as redes sociais, mas não um lugar que explique o serviço e leve ao contato.', 'O site existe, mas está desatualizado e pode passar a impressão errada.', 'O site apresenta bem a empresa, mas ainda traz poucos contatos.'],
      fix: 'Um site ou landing page rápido, pensado para gerar contato.', sol: 'Landing page · Site institucional' },
    'Vendas': {
      now: ['As conversas ficam em cada celular, e é fácil um cliente ficar sem resposta.', 'As respostas prontas ajudam, mas não há um registro de cada cliente.', 'A planilha registra, mas depende de alguém lembrar de preencher.', 'Os clientes estão registrados, e dá para automatizar parte do acompanhamento.'],
      fix: 'Um fluxo único para registrar, acompanhar e responder cada cliente.', sol: 'Sistema sob medida · Aplicativo' },
    'Processos': {
      now: ['A rotina depende da memória das pessoas.', 'As planilhas seguram a rotina, mas exigem preenchimento manual.', 'Cada parte do trabalho está em um aplicativo diferente.', 'O sistema cobre boa parte, e o resto ainda corre por fora.'],
      fix: 'Um sistema desenhado em cima do processo que vocês já usam.', sol: 'Sistema sob medida · ERP' },
    'Integração': {
      now: ['Com poucas ferramentas, dá para começar já com tudo no mesmo lugar.', 'A mesma informação é digitada várias vezes, com retrabalho e chance de erro.', 'Parte das ferramentas conversa, e o resto ainda depende de alguém copiar.', 'A maioria conversa. Falta ligar o que ficou de fora.'],
      fix: 'Reunir ou ligar as ferramentas para cada dado ser digitado uma vez só.', sol: 'Sistema sob medida · Plataforma' },
    'Dados': {
      now: ['As decisões saem sem números à mão.', 'Os números existem, mas precisam ser montados a cada vez.', 'As planilhas mostram o quadro, desde que alguém as atualize.', 'Os relatórios existem, mas estão separados em cada sistema.'],
      fix: 'Um painel que mostra vendas, pedidos e operação sem montar planilha.', sol: 'Painel sob medida · ERP' },
  };
  // a área ligada a cada opção da pergunta "o que mais atrapalha"
  const PAIN = ['Vendas', 'Processos', 'Dados', 'Presença', 'Processos'];

  const STAGES = [
    { max: 25, name: 'Operação no improviso', desc: 'Quase tudo depende de pessoas lembrando e repetindo tarefas. O primeiro passo é organizar o ponto que mais pesa.' },
    { max: 50, name: 'Organizando a casa', desc: 'Já existe algum controle, mas ele ainda é manual e espalhado.' },
    { max: 75, name: 'Digital em partes', desc: 'Boa parte funciona, e os ganhos agora estão em ligar o que está separado.' },
    { max: 100, name: 'Operação conectada', desc: 'A base é boa. Vale atacar gargalos específicos e automatizar o que sobrou.' },
  ];

  const answers = {};
  let step = 0, busy = false, run = 0, envio = novoId();

  function registrar(extra) {
    if (!answers.nome || !answers.whatsapp) return;
    const dados = { ...extra };
    Q.forEach(q => {
      if (answers[q.key] == null) return;
      dados[q.key] = answers[q.key];
      if (q.area) dados['nota_' + q.key] = answers['nota_' + q.key];
    });
    enviar(envio, 'diagnostico', dados, !!extra);
  }

  // recarregar a página não perde as respostas; some ao fechar a aba
  const SAVE = 'vexo-diagnostico';
  const save = () => { try { sessionStorage.setItem(SAVE, JSON.stringify({ step, answers, envio })); } catch (e) {} };
  const load = () => {
    try {
      const d = JSON.parse(sessionStorage.getItem(SAVE) || 'null');
      if (d && d.step > 0 && d.step <= Q.length && Q.slice(0, d.step).every(q => d.answers[q.key] != null)) { Object.assign(answers, d.answers); step = d.step; envio = d.envio || envio; }
    } catch (e) {}
  };

  const first = () => (answers.nome || '').split(' ')[0];
  const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));
  const toEnd = () => requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduce ? 'auto' : 'smooth' }));
  const fillText = text => text.replace('{primeiro}', first());
  const rich = (node, text) => {
    text.split('**').forEach((part, i) => part && node.appendChild(i % 2 ? el('strong', '', part) : document.createTextNode(part)));
  };

  function bubble(who, content, i) {
    const row = el('div', `dg__row dg__row--${who}`);
    row.dataset.step = i;
    if (who === 'bot') row.appendChild(el('span', 'dg__avatar'));
    const b = el('div', 'dg__bubble');
    if (who === 'bot') {
      // o nome aparece na primeira mensagem de cada sequência
      if (!log.lastElementChild?.classList.contains('dg__row--bot')) b.appendChild(el('span', 'dg__name', BOT));
      rich(b, content);
    } else b.textContent = content;
    row.appendChild(b);
    log.appendChild(row);
  }

  // o que a Vexo fala no passo i: reação à resposta anterior + pergunta
  function lines(i) {
    const out = [], prev = Q[i - 1];
    if (i === 0) out.push(`Oi! Eu sou o **${BOT}**, founder da Vexo. Este é um atendimento automático: em poucos minutos você vê em que ponto está a operação da sua empresa e por onde começar.`);
    if (prev && prev.echo) { const v = answers['nota_' + prev.key]; out.push(prev.echo[v < 50 ? 0 : v === 50 ? 1 : 2]); }
    if (Q[i]) out.push(Q[i].ask);
    return out;
  }

  async function say(text, i, id, ms = 450) {
    const t = el('div', 'dg__row dg__row--bot');
    t.innerHTML = '<span class="dg__avatar"></span><div class="dg__bubble dg__typing"><b></b><b></b><b></b></div>';
    log.appendChild(t); toEnd();
    await wait(ms);
    t.remove();
    if (id !== run) return false;
    bubble('bot', fillText(text), i); toEnd();
    return true;
  }

  function progress() {
    fill.style.transform = `scaleX(${step / Q.length})`;
    bar.setAttribute('aria-valuenow', Math.round(step / Q.length * 100));
    count.textContent = step < Q.length ? `${step + 1}/${Q.length}` : '100%';
  }

  async function ask() {
    const id = ++run, q = Q[step];
    busy = true; slot.innerHTML = ''; back.hidden = step === 0; note.hidden = !!q.opts; progress(); save();
    for (const t of lines(step)) if (!await say(t, step, id)) return;
    busy = false;
    if (q.opts) options(q); else field(q);
    toEnd();
  }

  function options(q) {
    const box = el('div', 'dg__opts');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Opções de resposta');
    q.opts.forEach((o, i) => {
      const b = el('button', 'dg__opt');
      const n = el('span', 'dg__key mono', String(i + 1)); n.setAttribute('aria-hidden', 'true');
      b.append(n, el('span', '', o));
      b.type = 'button';
      if (answers[q.key] === o) b.classList.add('is-picked');
      b.style.animationDelay = i * 40 + 'ms';
      b.addEventListener('click', () => answer(o, i));
      box.appendChild(b);
    });
    slot.appendChild(box);
  }

  // teclas 1 a 5 escolhem a opção
  document.addEventListener('keydown', e => {
    if (busy || e.repeat || e.metaKey || e.ctrlKey || e.altKey || dock.hidden) return;
    const b = /^[1-9]$/.test(e.key) && slot.querySelectorAll('.dg__opt')[e.key - 1];
    if (b) { e.preventDefault(); b.click(); }
  });

  const maskPhone = v => {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length < 3) return d;
    const cut = d.length > 10 ? 7 : 6;
    return `(${d.slice(0, 2)}) ${d.slice(2, cut)}${d.length > cut ? '-' + d.slice(cut) : ''}`;
  };
  const check = (q, v) => {
    if (q.type === 'tel') return v.replace(/\D/g, '').length >= 10 || 'Informe o DDD e o número.';
    if (q.type === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'Confira o e-mail.';
    return v.length >= 2 || 'Escreva pelo menos 2 letras.';
  };

  function field(q) {
    const form = el('form', 'dg__form'), input = el('input', 'dg__field'), send = el('button', 'dg__send'), err = el('p', 'dg__error');
    form.noValidate = true;
    input.type = q.type; input.name = q.key; input.placeholder = q.ph; input.maxLength = 90;
    input.autocomplete = q.ac || 'off'; input.enterKeyHint = 'send';
    input.setAttribute('aria-label', fillText(q.ask).replace(/\*\*/g, ''));
    input.value = answers[q.key] && answers[q.key] !== q.skip ? answers[q.key] : '';
    send.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/></svg>';
    send.type = 'submit'; send.setAttribute('aria-label', 'Enviar resposta'); send.disabled = !input.value;
    err.setAttribute('role', 'alert');
    input.addEventListener('input', () => {
      if (q.type === 'tel') input.value = maskPhone(input.value);
      send.disabled = !input.value.trim(); err.textContent = '';
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = input.value.trim(), ok = check(q, v);
      if (ok !== true) { err.textContent = ok; return; }
      answer(v);
    });
    form.append(input, send);
    slot.append(form, err);
    if (q.skip) {
      const s = el('button', 'dg__skip', q.skip);
      s.type = 'button';
      s.addEventListener('click', () => answer(q.skip));
      slot.appendChild(s);
    }
    // no celular o teclado só abre quando a pessoa toca no campo
    if (fine) input.focus({ preventScroll: true });
  }

  function answer(value, index) {
    if (busy) return;
    busy = true;
    const q = Q[step];
    answers[q.key] = value;
    if (q.area) answers['nota_' + q.key] = index * 25;
    bubble('me', value, step);
    step++;
    if (step < Q.length) registrar();
    if (step < Q.length) ask(); else close();
  }

  async function close() {
    const id = ++run;
    slot.innerHTML = ''; back.hidden = true; note.hidden = true; progress(); save();
    if (!await say('Pronto, {primeiro}. Aqui está o seu resultado.', step, id)) return;
    await wait(900);
    if (id === run) finish();
  }

  back.addEventListener('click', () => {
    if (step === 0) return;
    step--;
    run++;
    log.querySelectorAll('.dg__typing').forEach(n => n.parentNode.remove());
    log.querySelectorAll('[data-step]').forEach(n => { if (+n.dataset.step >= step && step > 0) n.remove(); });
    if (step === 0) log.innerHTML = '';
    ask();
  });

  /* ---------- resultado ---------- */
  function radar(scores) {
    const NS = 'http://www.w3.org/2000/svg', cx = 180, cy = 140, R = 96, n = scores.length;
    const at = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const node = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const svg = node('svg', { viewBox: '0 0 360 250', class: 'dg__radar', role: 'img', 'aria-label': scores.map(s => `${s.area}: ${s.v} de 100`).join(', ') });
    const poly = f => scores.map((s, i) => at(i, f(s)).join(',')).join(' ');
    [.25, .5, .75, 1].forEach(k => svg.appendChild(node('polygon', { class: 'ring', points: poly(() => R * k) })));
    scores.forEach((s, i) => { const [x, y] = at(i, R); svg.appendChild(node('line', { class: 'ring', x1: cx, y1: cy, x2: x, y2: y })); });
    // nota zero ainda aparece como um ponto perto do centro
    const r = s => Math.max(s.v, 4) / 100 * R;
    const shape = node('g', { class: 'shape' });
    svg.appendChild(shape);
    shape.appendChild(node('polygon', { class: 'area', points: poly(r) }));
    scores.forEach((s, i) => {
      const [x, y] = at(i, r(s)); shape.appendChild(node('circle', { cx: x, cy: y, r: 3.5 }));
      const [lx, ly] = at(i, R + 16);
      const t = node('text', { x: lx, y: ly + 4, 'text-anchor': Math.abs(lx - cx) < 5 ? 'middle' : lx > cx ? 'start' : 'end' });
      t.textContent = s.area;
      svg.appendChild(t);
    });
    return svg;
  }

  function countUp(node, to) {
    if (reduce || document.hidden) return;
    const t0 = performance.now(), D = 1100;
    node.nodeValue = '0';
    const tick = now => {
      const k = Math.min(Math.max((now - t0) / D, 0), 1);
      node.nodeValue = Math.round(to * (1 - Math.pow(1 - k, 4)));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    setTimeout(() => { node.nodeValue = to; }, D + 200);
  }

  function message(scores, total, stage, top) {
    const lines = [
      'Olá! Fiz o diagnóstico no site da Vexo.', '',
      `Nome: ${answers.nome}`, `WhatsApp: ${answers.whatsapp}`, `E-mail: ${answers.email}`,
      `Empresa: ${answers.empresa}`, `Segmento: ${answers.segmento}`, `Equipe: ${answers.porte}`, '',
      `Resultado: ${stage} (${total}/100)`, ...scores.map(s => `${s.area}: ${s.v}/100`), '',
      `O que mais atrapalha: ${answers.dor}`, `Prazo: ${answers.prazo}`,
      ...(top ? [`Começar por: ${top.area} (${AREAS[top.area].sol})`] : []),
    ];
    const origin = [utm.utm_source, utm.utm_campaign].filter(Boolean).join(' / ');
    if (origin) lines.push(`Origem: ${origin}`);
    return lines.join('\n');
  }

  function finish() {
    run++; progress(); dock.hidden = true; log.hidden = true;
    const scores = Q.filter(q => q.area).map(q => ({ area: q.area, v: answers['nota_' + q.key] }));
    const total = Math.round(scores.reduce((a, s) => a + s.v, 0) / scores.length);
    const stage = STAGES.find(s => total <= s.max);
    registrar({ nota: total, estagio: stage.name });
    // a área ligada à dor vem primeiro; depois, a de menor nota
    const pain = PAIN[Q.find(q => q.key === 'dor').opts.indexOf(answers.dor)];
    const weak = scores.filter(s => s.v < 100).sort((a, b) => (b.area === pain) - (a.area === pain) || a.v - b.v).slice(0, 2);
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message(scores, total, stage.name, weak[0]))}`;

    const hero = el('div', 'dg__card dg__card--hero');
    const title = el('h2', 'dg__title', stage.name); title.tabIndex = -1;
    const score = el('p', 'dg__score', String(total)); score.appendChild(el('small', '', ' de 100'));
    const steps = el('ol', 'dg__steps');
    STAGES.forEach(st => {
      const li = el('li', st === stage ? 'is-on' : '', st.name);
      if (st === stage) li.setAttribute('aria-current', 'step');
      steps.appendChild(li);
    });
    hero.append(el('p', 'dg__kicker mono', `${first()}, este é o seu diagnóstico`), title, el('p', 'dg__text', stage.desc), score, steps);

    const chart = el('div', 'dg__card dg__card--chart');
    const bars = el('ul', 'dg__bars');
    scores.forEach((s, i) => {
      const li = el('li'), track = el('i'), f = el('b');
      f.style.setProperty('--v', Math.max(s.v, 2) / 100); f.style.animationDelay = 200 + i * 70 + 'ms';
      track.appendChild(f);
      li.append(el('span', '', s.area), el('span', 'mono', String(s.v)), track);
      bars.appendChild(li);
    });
    chart.append(el('h2', 'dg__h2', 'As cinco áreas da operação'), radar(scores), bars);

    const next = el('div', 'dg__card dg__card--next');
    next.appendChild(el('h2', 'dg__h2', weak.length ? 'Por onde começar' : 'O próximo passo'));
    if (weak.length) {
      const list = el('ol', 'dg__list');
      weak.forEach((s, i) => {
        const a = AREAS[s.area], li = el('li');
        const head = el('p', 'dg__area'); head.append(el('span', 'mono', '0' + (i + 1)), el('b', '', s.area));
        if (s.area === pain) head.appendChild(el('em', 'dg__pain', 'O que mais atrapalha'));
        li.append(head, el('p', 'dg__now', a.now[s.v / 25]), el('p', 'dg__fix', a.fix), el('p', 'dg__sol mono', a.sol));
        list.appendChild(li);
      });
      next.appendChild(list);
    } else {
      next.appendChild(el('p', 'dg__text', 'Sua operação marcou o máximo nas cinco áreas. Conte para a gente o gargalo que ainda incomoda.'));
    }

    const cta = el('div', 'dg__card dg__card--cta');
    cta.append(el('h2', 'dg__h2', 'Quer conversar sobre isso?'), el('p', 'dg__text', 'Envie o resultado pelo WhatsApp. A mensagem já vai escrita, e a conversa começa pelo que mais atrapalha vocês.'));

    const actions = el('div', 'dg__actions');
    const wa = el('a', 'btn btn--white');
    wa.href = url; wa.target = '_blank'; wa.rel = 'noopener';
    wa.innerHTML = '<span class="btn__label">Enviar no WhatsApp</span><span class="btn__icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 12 12 4M6 4h6v6"/></svg></span>';
    const quote = el('a', 'btn btn--ghost');
    quote.href = 'orcamento.html'; quote.dataset.pt = 'Proposta'; quote.dataset.ptKicker = 'Próximo passo';
    quote.appendChild(el('span', 'btn__label', 'Solicitar proposta'));
    actions.append(wa, quote);
    cta.appendChild(actions);
    if (window.Vexo) window.Vexo.rollButtons(cta);

    const redo = el('button', 'dg__redo', 'Refazer o diagnóstico');
    redo.type = 'button';
    redo.addEventListener('click', () => {
      Object.keys(answers).forEach(k => delete answers[k]);
      try { sessionStorage.removeItem(SAVE); } catch (e) {}
      document.body.classList.remove('is-result');
      envio = novoId();
      step = 0; log.innerHTML = ''; log.hidden = false; dock.hidden = false; result.hidden = true; result.innerHTML = '';
      window.scrollTo(0, 0); ask();
    });

    result.innerHTML = '';
    result.append(hero, chart, next, cta, redo);
    result.hidden = false;
    document.body.classList.add('is-result');
    countUp(score.firstChild, total);
    window.scrollTo(0, 0);
    title.focus({ preventScroll: true });
  }

  load();
  if (step === Q.length) finish();
  else {
    for (let i = 0; i < step; i++) { lines(i).forEach(t => bubble('bot', fillText(t), i)); bubble('me', answers[Q[i].key], i); }
    ask();
  }
})();
