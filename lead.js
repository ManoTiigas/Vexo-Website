/* Envia os contatos do site para o CRM.
   A chave abaixo é pública: ela só permite registrar um envio, nunca ler contatos. */
(() => {
  const API = 'https://dkeeqloiyipjsixwtxlr.supabase.co/rest/v1/rpc/registrar_envio';
  const KEY = 'sb_publishable_dkqllgiAW7LemVUk8e1R1g_JAoPV-Un';
  const params = new URLSearchParams(location.search);
  // em localhost nada é salvo, a não ser com ?salvar=1
  const ligado = !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || params.has('salvar');

  // origem do anúncio: acompanha a visita entre as páginas; ignora marcadores como {{ad.id}}
  const utm = {};
  params.forEach((v, k) => { if (/^utm_(source|medium|campaign|content|term)$/.test(k) && v && !v.includes('{{')) utm[k] = v.slice(0, 80); });
  try {
    if (Object.keys(utm).length) sessionStorage.setItem('vexo-utm', JSON.stringify(utm));
    else Object.assign(utm, JSON.parse(sessionStorage.getItem('vexo-utm') || '{}'));
  } catch (e) {}

  const novoId = () => crypto.randomUUID ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));

  // um envio por vez, para a resposta mais nova nunca chegar antes da anterior
  let fila = Promise.resolve();
  function enviar(id, tipo, dados, completo = false) {
    if (!ligado) return Promise.resolve(false);
    const body = JSON.stringify({ p_id: id, p_tipo: tipo, p_dados: { ...dados, ...utm }, p_completo: completo });
    fila = fila.then(() => fetch(API, {
      method: 'POST', keepalive: true, body,
      headers: { 'Content-Type': 'application/json', apikey: KEY },
    })).then(r => r.ok, () => false);
    return fila;
  }

  // cópia local: avisa na tela, para ninguém testar aqui esperando o contato no CRM
  if (!ligado) addEventListener('DOMContentLoaded', () => {
    const n = document.createElement('p');
    n.textContent = 'Cópia de teste: nada é enviado ao CRM. Use vexodgt.com.br';
    n.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;margin:0;padding:6px 12px;background:#ffb020;color:#000;font:500 13px/1.3 system-ui;text-align:center;pointer-events:none';
    document.body.append(n);
  });

  window.VexoLead = { utm, novoId, enviar };
})();
