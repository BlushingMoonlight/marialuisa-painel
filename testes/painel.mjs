// Teste da página do painel de TV, no Chromium do Playwright, a 1920 por 1080. O 84 é imitado aqui: cada pedido ao
// endereço de teste recebe uma resposta inventada, por estado. Confere a entrada (o endereço, o código, a renovação), a
// leitura, o "desligado", a falta de rede, os números que faltam (o traço, nunca um número inventado), o movimento
// reduzido, o console limpo, nada cortado e nenhum pedido a outro endereço. Nenhum dado de verdade.
// Uso: node testes/painel.mjs   (CAPTURAS=<pasta> grava uma foto de cada estado; SO=<parte do nome> roda só
// esses casos). Não precisa de internet: a letra e o
// three.js são do próprio repositório.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TIPOS = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2'};
const servidor = http.createServer((q, r) => {
  const f = path.join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r);
});
await new Promise(ok => servidor.listen(0, '127.0.0.1', ok));
const PAGINA = `http://127.0.0.1:${servidor.address().port}/`;
const HOST = 'painel-teste.sslip.io', ENDERECO = `https://${HOST}/webhook/ml-${'0a'.repeat(24)}`;
const S1 = '1'.repeat(64), L1 = '2'.repeat(64), S2 = '3'.repeat(64), L2 = '4'.repeat(64);
const CAPTURAS = process.env.CAPTURAS;
if (CAPTURAS) fs.mkdirSync(CAPTURAS, {recursive: true});

// Os números inventados, no formato da ml.painel_numeros (sql/097).
const hora = h => Array.from({length: 24}, (_, i) => (i >= 8 && i <= 15 ? Math.round(h * (1 + ((i * 7) % 5) / 10)) : 0));
const papel = (passos, agora, h) => ({passos, contatos: 0, ultima_hora: Math.round(passos / 7), agora, por_hora: hora(h)});
const NUMEROS = {
  em: '2026-12-05T15:20',
  esperam: {conversas: 1, lotes: 2, plano: 0, frentes_freadas: 1},
  empresa: {cerca: 'ligada', frentes_ativas: 2, frentes_freadas: 1, passos_ultima_hora: 41,
    passos_5_minutos: [3, 4, 2, 5, 3, 4, 3, 2, 4, 5, 3, 3],
    papeis: {diretora: papel(6, 'escrevendo_o_plano', 1), supervisora: papel(31, 'esperando', 4), pesquisadora: papel(44, 'buscando_na_internet', 5),
      maria: papel(73, 'lendo_uma_resposta', 9), revisora: papel(58, 'conferindo_uma_mensagem', 7), analista: papel(12, 'esperando', 2)},
    passagens: [{de: 'contatos', para: 'maria', operacao: 'entrada', segundos: 12, quantas: 1}, {de: 'maria', para: 'revisora', operacao: 'conferir', segundos: 9, quantas: 1},
      {de: 'n8n', para: 'pesquisadora', operacao: 'pedir', segundos: 5, quantas: 2}, {de: 'pesquisadora', para: 'internet', operacao: 'busca', segundos: 2, quantas: 1}],
    ligacoes_hoje: [{de: 'contatos', para: 'maria', quantas: 40}, {de: 'maria', para: 'revisora', quantas: 35}, {de: 'n8n', para: 'pesquisadora', quantas: 12}]},
  marcas: [
    {marca: 'rxsync', abordados_hoje: 12, abordados_ontem: 9, leads_30_dias: 46, leads_30_anteriores: 40, reunioes_proximos_7_dias: 3, quarto: 5,
      abordados_30_dias: Array.from({length: 30}, (_, i) => (i === 29 ? 12 : i === 28 ? 9 : 6 + (i * 5) % 9)), funil_30_dias: {abordados: 312, responderam: 74, leads: 46, resultados: 9}},
    {marca: 'avx', abordados_hoje: 6, abordados_ontem: 5, leads_30_dias: 19, leads_30_anteriores: 16, reunioes_proximos_7_dias: 2, quarto: 4,
      abordados_30_dias: Array.from({length: 30}, (_, i) => (i === 29 ? 6 : i === 28 ? 5 : 2 + (i * 3) % 5)), funil_30_dias: {abordados: 140, responderam: 31, leads: 19, resultados: 5}}],
  frentes: [
    {frente: 1, negocio: 'rxsync', nicho: 'dentistas', cidade: 'Cidade Exemplo', estado: 'ativa', amostra_minima: 50, resultados_meta: 1, meta_por: 'jean', meta_em: '2026-12-03', contatos: 50, resultados: 2},
    {frente: 2, negocio: 'rxsync', nicho: 'psicologas', cidade: 'Vila Inventada - SC', estado: 'ativa', amostra_minima: 50, resultados_meta: 1, meta_por: 'jean', meta_em: '2026-12-03', contatos: 34, resultados: 0},
    {frente: 3, negocio: 'avx', estado: 'freada', amostra_minima: 40, resultados_meta: 1, meta_por: 'diretora', meta_em: '2026-12-04', contatos: 21, resultados: 0}],
  verba: {gasto_hoje: 2, gasto_mes: 18, verba_mes: 150, teto_dia: 7, por_dia: [3, 4, 4, 4, 2]},
  // O andamento (sql/208, DEC-447): só estados, horas e contagens.
  andamento: {parar_tudo: false, cerca: 'ligada', pausada_por: null, cerca_desde: '2026-12-05T08:02', janela: 'dentro', janela_fim: '19:00',
    janela_volta: null, plano: {numero: 3, estado: 'valendo', caminho: 'batch', pedido_em: '2026-12-04T09:00', feito_em: '2026-12-04T09:40', decidido_em: '2026-12-04T10:05'},
    plano_valendo: 3, sondagens_pedidas: 0, sondagem_pedida_em: null, pesquisa_pedida_em: '2026-12-05T08:15', pesquisas_no_lote: 0, pesquisa_enviada_em: null,
    pesquisa_lida_em: '2026-12-05T08:45', lotes_do_dia: 2, lote_do_dia_em: '2026-12-05T09:00', lote_contatos: 20, lotes_recusados: 0, na_fila: 4, saidas_hoje: 16,
    ultima_saida_em: '2026-12-05T15:12', verba: null, falhas_abertas: 1}
};
// O caso de 16/12/2026 (dados inventados): a cerca ligada às 12h49, o plano 1 pedido à Diretora às 13h00, no Batch.
const PEDIDO = structuredClone(NUMEROS);
PEDIDO.em = '2026-12-16T13:15';
Object.assign(PEDIDO.andamento, {cerca_desde: '2026-12-16T12:49', plano: {numero: 1, estado: 'pedido', caminho: 'batch', pedido_em: '2026-12-16T13:00', feito_em: null, decidido_em: null},
  plano_valendo: null, pesquisa_pedida_em: null, pesquisa_lida_em: null, lotes_do_dia: 0, lote_do_dia_em: null, lote_contatos: 0, na_fila: 0, saidas_hoje: 0,
  ultima_saida_em: null, falhas_abertas: 0});
PEDIDO.empresa.frentes_freadas = 0;
const NADA = structuredClone(NUMEROS);
Object.assign(NADA.esperam, {conversas: 0, lotes: 0, plano: 0, frentes_freadas: 0});
NADA.empresa.frentes_freadas = 0; NADA.empresa.frentes_ativas = 3; NADA.frentes[2].estado = 'ativa';
const FALTANDO = {em: '2026-12-05T15:20', esperam: {conversas: 1}, empresa: {cerca: 'ligada'}, marcas: [{marca: 'rxsync'}], frentes: [], verba: {}};

let n = 0;
const caso = async (nome, f) => { if (process.env.SO && !new RegExp(process.env.SO).test(nome)) return; await f(); n++; console.log('✅ ' + nome); };

// Um navegador por caso: a página, o 84 imitado (resposta por pedido) e o que foi pedido.
const abrir = async ({guardado = {}, respostas, movimento = 'no-preference', webgl = true} = {}) => {
  const navegador = await chromium.launch({args: webgl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-3d-apis']});
  const ctx = await navegador.newContext({viewport: {width: 1920, height: 1080}, deviceScaleFactor: 1, reducedMotion: movimento});
  const pagina = await ctx.newPage();
  const pedidos = [], hosts = new Set(), console_ = [];
  // O aviso de desempenho do driver de GL do teste (o SwiftShader, quando a foto lê a tela) não é da página.
  // O "sem rede" imitado (o pedido ao endereço de teste cortado) aparece no console como a falha do próprio pedido: é o
  // navegador contando o que o teste fez, não um erro da página.
  pagina.on('console', m => { if (!['error', 'warning'].includes(m.type()) || /GL Driver Message \(OpenGL, Performance/.test(m.text())) return;
    if (m.text() === 'Failed to load resource: net::ERR_INTERNET_DISCONNECTED' && new URL(m.location().url || 'http://x').host === HOST) return;
    if (!webgl && /WebGL/.test(m.text())) return; // sem WebGL de propósito: o three.js conta que não conseguiu
    console_.push(m.type() + ': ' + m.text()); });
  pagina.on('pageerror', e => console_.push('pageerror: ' + e.message));
  pagina.on('request', q => hosts.add(new URL(q.url()).host));
  const fila = [...(respostas || [])];
  await pagina.route(`https://${HOST}/**`, async r => {
    const q = r.request(), cors = {'Access-Control-Allow-Origin': new URL(PAGINA).origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'content-type'};
    if (q.method() === 'OPTIONS') return r.fulfill({status: 204, headers: cors});
    const corpo = q.postDataJSON(); pedidos.push({url: q.url(), corpo});
    const resp = typeof fila[0] === 'function' ? fila[0](corpo) : fila[0];
    if (fila.length > 1) fila.shift();
    if (resp === 'rede') return r.abort('internetdisconnected');
    return r.fulfill({status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(resp)});
  });
  await pagina.addInitScript(g => { for (const [k, v] of Object.entries(g)) localStorage.setItem('painel.' + k, v); }, guardado);
  await pagina.clock.install({time: new Date('2026-12-05T18:20:00Z')});
  await pagina.goto(PAGINA);
  const fim = async () => {
    assert.deepEqual(console_, [], 'o console');
    for (const h of hosts) assert.ok([new URL(PAGINA).host, HOST].includes(h), 'pedido a outro endereço: ' + h);
    for (const p of pedidos) { assert.equal(p.url, ENDERECO, 'o endereço do pedido'); }
    await navegador.close();
  };
  return {pagina, pedidos, fim, fila};
};
const visivel = (pagina, sel) => pagina.locator(sel).waitFor({state: 'visible', timeout: 20000});
const classe = (pagina, c) => pagina.evaluate(c => document.getElementById('tv').classList.contains(c), c);
const guardado = (pagina, k) => pagina.evaluate(k => localStorage.getItem('painel.' + k), k);
// O tempo anda em passos de 250 ms (fastForward): cada temporizador vencido dispara no passo dele, e a cena desenha um quadro
// por passo. O runFor desenhava os 60 quadros de cada segundo, e a cena no WebGL por software (SwiftShader) levava mais
// de 2 s reais por segundo do relógio: a suíte inteira passava de 10 minutos e parecia presa.
const anda = async (pagina, ms) => { for (let t = 0; t < ms; t += 250) await pagina.clock.fastForward(Math.min(250, ms - t)); };
const foto = async (pagina, nome) => { if (CAPTURAS) await pagina.screenshot({path: path.join(CAPTURAS, nome + '.png')}); };

// Nada cortado a 1920 por 1080: cada texto cabe na própria caixa e tudo fica dentro da TV.
const nadaCortado = async pagina => {
  const ruins = await pagina.evaluate(() => {
    const tv = document.getElementById('tv').getBoundingClientRect(), out = [];
    const sels = ['.agora li', '.kpi', '.kpi b', '.kpi span', '.caixa h2', '.nums div', '.funil div', '.fr', '.fr > *', '.marca span', '.rot', '.entrada h1', '.entrada p', '.entrada button', '.cena .cab'];
    for (const s of sels) for (const el of document.querySelectorAll(s)) {
      const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).visibility === 'hidden' || el.closest('[hidden]') || !el.offsetParent) continue;
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') out.push(s + ' corta o texto: ' + el.textContent.trim().slice(0, 40));
      if (s === '.fr > *' && el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflow !== 'visible') out.push(s + ' corta o texto embaixo: ' + el.textContent.trim().slice(0, 40));
      if (s === '.fr > *') { const f = el.parentElement.getBoundingClientRect(); if (r.right > f.right + 1 || r.left < f.left - 1) out.push(s + ' sai da linha da frente: ' + el.textContent.trim().slice(0, 40)); }
      if (r.left < tv.left - 1 || r.right > tv.right + 1 || r.top < tv.top - 1 || r.bottom > tv.bottom + 1) out.push(s + ' fora da TV: ' + el.textContent.trim().slice(0, 40));
    }
    // nada passa da borda de baixo nem da direita do próprio bloco (a faixa do "agora" e os negócios mais compactos, DEC-447)
    for (const cx of document.querySelectorAll('.caixa:not(.cena)')) { const c = cx.getBoundingClientRect();
      for (const el of cx.querySelectorAll('h2, .nums div, .fig, .funil div, .agora li, .fr')) { const r = el.getBoundingClientRect();
        if (r.width && (r.bottom > c.bottom + 1 || r.right > c.right + 1)) out.push('passa do bloco: ' + el.textContent.trim().slice(0, 40)); } }
    return out;
  });
  assert.deepEqual(ruins, []);
};
// "Passos por hora": os rótulos das horas não se encostam nem saem do gráfico, de 1 a 24 horas no dia, em qualquer tela.
const rotulosDasHoras = async pagina => pagina.evaluate(() => {
  const fig = document.getElementById('g-horas').getBoundingClientRect(), out = [];
  const rots = [...document.querySelectorAll('#g-horas text')].filter(t => /^\d+h$/.test(t.textContent)).map(t => ({t: t.textContent, r: t.getBoundingClientRect()}));
  if (!rots.length) out.push('nenhum rótulo de hora');
  rots.forEach((a, i) => { const b = rots[i + 1];
    if (a.r.left < fig.left - 1 || a.r.right > fig.right + 1) out.push(a.t + ' sai do gráfico');
    if (b && b.r.left - a.r.right < a.r.height * .3) out.push(a.t + ' encosta em ' + b.t + ` (${Math.round(b.r.left - a.r.right)} px)`); });
  return out;
});
const semLixo = async pagina => { const t = await pagina.locator('#quadro').innerText(); assert.ok(!/NaN|undefined|null|Infinity|\[object/.test(t), 'texto com lixo: ' + t.match(/NaN|undefined|null|Infinity|\[object/)); };
const txt = (pagina, id) => pagina.locator('#' + id).innerText();

await caso('sem endereço: pede o endereço uma vez, recusa o que não é do painel e guarda só o certo', async () => {
  const {pagina, pedidos, fim} = await abrir({respostas: [{ok: true}]});
  await visivel(pagina, '.p-endereco');
  await foto(pagina, '1-endereco');
  for (const ruim of ['http://' + HOST + '/webhook/ml-' + '0a'.repeat(24), 'https://exemplo.com/webhook/ml-' + '0a'.repeat(24), `https://${HOST}/webhook/curto`,
    `https://${HOST}/outro/ml-${'0a'.repeat(24)}`, ENDERECO + '?x=1', `https://alguem@${HOST}/webhook/ml-${'0a'.repeat(24)}`, `https://${HOST}:8443/webhook/ml-${'0a'.repeat(24)}`]) {
    await pagina.fill('#endereco', ruim); await pagina.click('.p-endereco button[type=submit]');
    assert.match(await txt(pagina, 'aviso-endereco'), /não é o endereço do painel/, ruim);
    assert.equal(await guardado(pagina, 'endereco'), null, ruim);
  }
  await pagina.fill('#endereco', '  ' + ENDERECO + ' '); await pagina.click('.p-endereco button[type=submit]');
  assert.equal(await guardado(pagina, 'endereco'), ENDERECO);
  await visivel(pagina, '.p-pedir');
  assert.equal(pedidos.length, 0, 'pediu antes do toque');
  await nadaCortado(pagina);
  await fim();
});

await caso('sem sessão: pede o código, a resposta nunca diz se errou ou venceu, e entra com o certo', async () => {
  const {pagina, pedidos, fim} = await abrir({guardado: {endereco: ENDERECO}, respostas: [
    {ok: true}, {ok: false, motivo: 'nao_confere'}, {ok: true, sessao: S1, lembranca: L1}, {ok: true, numeros: NUMEROS}]});
  await visivel(pagina, '.p-pedir');
  await foto(pagina, '2-pedir-o-codigo');
  await pagina.click('#b-pedir');
  await visivel(pagina, '.p-codigo');
  assert.deepEqual(pedidos[0].corpo, {acao: 'codigo'});
  await pagina.locator('#codigo').pressSequentially('47');
  await foto(pagina, '3-digitar-o-codigo');
  await pagina.locator('#codigo').pressSequentially('1x');
  assert.equal(await pagina.inputValue('#codigo'), '471', 'só números');
  await pagina.locator('#codigo').pressSequentially('000');
  await pagina.waitForFunction(() => document.getElementById('aviso-codigo').textContent.length > 0);
  assert.deepEqual(pedidos[1].corpo, {acao: 'entrar', codigo: '471000'});
  const aviso = await txt(pagina, 'aviso-codigo');
  assert.ok(!/erra|venc|anul|expir|inválid/i.test(aviso), 'o aviso diz o motivo: ' + aviso);
  await pagina.locator('#codigo').pressSequentially('654321');
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  assert.equal(await guardado(pagina, 'sessao'), S1); assert.equal(await guardado(pagina, 'lembranca'), L1);
  assert.deepEqual(pedidos[3].corpo, {acao: 'ler', sessao: S1});
  await nadaCortado(pagina);
  await fim();
});

await caso('com sessão: lê de 15 em 15 segundos, e cada número vai ao lugar certo', async () => {
  const {pagina, pedidos, fim} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: NUMEROS}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  await anda(pagina, 3000);
  assert.equal(await txt(pagina, 'espera'), '4');
  assert.equal(await txt(pagina, 'espera-s'), '2 lotes, 1 conversa, 1 frente');
  assert.equal(await txt(pagina, 'k-hora'), '41');
  assert.equal(await txt(pagina, 'k-abordados'), '18'); assert.equal(await txt(pagina, 'k-abordados-d'), '+4');
  assert.equal(await txt(pagina, 'k-leads'), '65'); assert.equal(await txt(pagina, 'k-leads-d'), '+9');
  assert.equal(await txt(pagina, 'k-reunioes'), '5');
  assert.equal(await txt(pagina, 'k-teto'), 'R$ 2'); assert.equal(await txt(pagina, 'k-teto-s'), 'de R$ 7 hoje');
  assert.equal(await txt(pagina, 'hora'), '15:20');
  assert.equal(await txt(pagina, 'cerca'), 'ligada · 2 ativas, 1 freada');
  const neg = await pagina.locator('#negocios .caixa').allInnerTexts();
  assert.match(neg[0], /^RXSync/); assert.equal(await txt(pagina, 'k-reunioes-d'), 'RXSync 3 · AVX 2'); assert.equal((await pagina.locator('#quadro').innerText()).match(/reuniões, 7 dias/g).length, 1, 'as reuniões uma vez só'); assert.match(neg[0], /5\s*clínicas acompanhadas/);
  assert.match(neg[0], /abordadas\s*312/); assert.match(neg[0], /responderam\s*74/); assert.match(neg[0], /leads\s*46\s*\+6/); assert.match(neg[0], /reuniões ou clínicas\s*9/);
  assert.match(neg[1], /^AVX/); assert.match(neg[1], /4\s*pedidos de orçamento/); assert.match(neg[1], /reuniões com o Jean\s*5/);
  const fr = await pagina.locator('#frentes .fr').allInnerTexts();
  assert.match(fr[0], /dentistas · Cidade Exemplo[\s\S]*50\/50[\s\S]*Jean, 03\/12[\s\S]*✓ 2 de 1/);
  assert.match(fr[1], /psicologas · Vila Inventada[\s\S]*34\/50[\s\S]*0 de 1/);
  assert.match(fr[2], /Frente 3 · AVX[\s\S]*21\/40[\s\S]*Diretora, 04\/12[\s\S]*■ freada/);
  assert.equal(await txt(pagina, 'verba-n'), 'R$ 18'); assert.equal(await txt(pagina, 'verba-s'), 'de R$ 150 gastos'); assert.equal(await txt(pagina, 'mes'), 'dezembro');
  assert.match(await pagina.locator('#g-verba').innerHTML(), /no dia 31/);
  const ag = await pagina.locator('#agora li').allInnerTexts();
  assert.deepEqual(ag, ['Cerca ligada às 08h02 · 2 ativas · 1 freada, só você retoma · 1 falha aberta',
    'Plano 3 valendo desde 10h05 de 04/12', 'Abordagens: 16 saíram hoje (a última às 15h12), 4 na fila, até as 19h00']);
  const rot = await pagina.locator('.rot:not(.fora)').allInnerTexts();
  assert.ok(rot.some(t => /Maria\s*73/.test(t) && /lendo uma resposta/.test(t)), rot.join(' | '));
  assert.ok(rot.some(t => /Supervisora\s*31/.test(t) && !/\n/.test(t.trim())), 'a que espera fica sem a linha');
  // as passagens tocam com 15 s de atraso, e a leitura seguinte vem 15 s depois
  await anda(pagina, 12500);
  await foto(pagina, '4-normal');
  // o relógio da página também anda com o tempo real: numa máquina ocupada cabe mais de uma leitura, sempre a cada 15 s
  const passou = await pagina.evaluate(() => (Date.now() - Date.parse('2026-12-05T18:20:00Z')) / 1000);
  assert.ok(pedidos.length >= 2 && pedidos.length <= 1 + Math.floor(passou / 15), `${pedidos.length} leituras em ${passou} s`);
  assert.deepEqual(pedidos[1].corpo, {acao: 'ler', sessao: S1});
  await nadaCortado(pagina); await semLixo(pagina);
  await fim();
});

await caso('a sessão vencida renova pela lembrança, que muda; sem lembrança, volta ao código', async () => {
  let r = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [
    {ok: false, motivo: 'nao_confere'}, {ok: true, sessao: S2, lembranca: L2}, {ok: true, numeros: NUMEROS}]});
  await r.pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  assert.deepEqual(r.pedidos.map(p => p.corpo), [{acao: 'ler', sessao: S1}, {acao: 'renovar', lembranca: L1}, {acao: 'ler', sessao: S2}]);
  assert.equal(await guardado(r.pagina, 'sessao'), S2); assert.equal(await guardado(r.pagina, 'lembranca'), L2);
  await r.fim();
  r = await abrir({guardado: {endereco: ENDERECO, sessao: S1}, respostas: [{ok: false, motivo: 'nao_confere'}]});
  await visivel(r.pagina, '.p-pedir');
  assert.equal(await guardado(r.pagina, 'sessao'), null);
  await r.fim();
  r = await abrir({guardado: {endereco: ENDERECO, lembranca: L1}, respostas: [{ok: false, motivo: 'nao_confere'}]});
  await visivel(r.pagina, '.p-pedir');
  assert.deepEqual(r.pedidos[0].corpo, {acao: 'renovar', lembranca: L1});
  assert.equal(await guardado(r.pagina, 'lembranca'), null);
  await r.fim();
});

await caso('sem rede: ficam os últimos números, com a hora deles, e a leitura volta sozinha', async () => {
  const {pagina, fim, fila} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: NUMEROS}, 'rede']});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  await anda(pagina, 1000);
  const antes = await txt(pagina, 'k-abordados');
  await anda(pagina, 15000);
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('semrede'));
  await anda(pagina, 20000);
  assert.equal(await txt(pagina, 'k-abordados'), antes);
  assert.equal(await txt(pagina, 'hora'), '15:20');
  assert.match(await txt(pagina, 'hora-s'), /^sem dado novo, há \d+ s$/);
  assert.equal(await txt(pagina, 'cerca'), 'sem dado novo');
  await foto(pagina, '5-sem-rede');
  await nadaCortado(pagina);
  fila.splice(0, fila.length, {ok: true, numeros: NUMEROS}); // a rede voltou
  await anda(pagina, 30000);
  await pagina.waitForFunction(() => !document.getElementById('tv').classList.contains('semrede'));
  await fim();
});

await caso('desligado: diz como ligar e tenta de novo a cada minuto', async () => {
  const {pagina, pedidos, fim} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: false, motivo: 'desligado'}, {ok: true, numeros: NUMEROS}]});
  await visivel(pagina, '.p-desligado');
  assert.match(await pagina.locator('.p-desligado').innerText(), /liga geral\.painel/);
  assert.equal(await guardado(pagina, 'sessao'), S1, 'o desligado não apaga a sessão');
  await foto(pagina, '6-desligado');
  await nadaCortado(pagina);
  await anda(pagina, 60500);
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  assert.equal(pedidos.length, 2);
  await fim();
});

await caso('sem rede antes da primeira leitura: mostra o problema e tenta de novo sozinho a cada minuto', async () => {
  const {pagina, pedidos, fim} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: ['rede', {ok: true, numeros: NUMEROS}]});
  await visivel(pagina, '.p-problema');
  await anda(pagina, 60500);
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  assert.equal(pedidos.length, 2);
  await fim();
});

await caso('a chave herdada do objeto (toString, constructor) não vira texto: só a lista fixa', async () => {
  const n = JSON.parse(JSON.stringify(NUMEROS));
  for (const p of Object.values(n.empresa.papeis || {})) if (p && typeof p === 'object') p.agora = 'toString';
  for (const f of n.frentes || []) { f.meta_por = 'constructor'; f.negocio = 'toString'; }
  const {pagina, fim} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: n}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  await anda(pagina, 3000);
  const t = await pagina.locator('#tv').innerText();
  assert.ok(!/native code|function /.test(t), 'a chave herdada apareceu');
  await semLixo(pagina);
  await fim();
});

await caso('o que está acontecendo agora: o caso de 16/12 e cada etapa, em palavras, só da lista fixa (DEC-447)', async () => {
  const etapas = [
    [PEDIDO, ['Cerca ligada às 12h49 · 2 ativas',
      'Plano 1 pedido à Diretora às 13h00 · no lote da Anthropic (de minutos a 1 h)', 'Depois: a pesquisa (a cada 15 min) e o 1º lote de abordagens, até as 19h00']]];
  const com = (f, mudar) => { const x = structuredClone(PEDIDO); mudar(x.andamento, x); return [x, f]; };
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 pronto às 13h40, espera seu “pode” ou veto · 2 sondagens pedidas às 13h41', 'Depois: a pesquisa (a cada 15 min) e o 1º lote de abordagens, até as 19h00'],
    a => { Object.assign(a.plano, {estado: 'proposta', feito_em: '2026-12-16T13:40'}); Object.assign(a, {sondagens_pedidas: 2, sondagem_pedida_em: '2026-12-16T13:41'}); }));
  const valendo = a => { Object.assign(a.plano, {estado: 'valendo', feito_em: '2026-12-16T13:40', decidido_em: '2026-12-16T13:50'}); a.plano_valendo = 1; };
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 valendo desde 13h50', 'Próximo: a pesquisa (a cada 15 min) e o 1º lote de abordagens, até as 19h00'], valendo));
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 valendo desde 13h50', 'Pesquisa das empresas pedida às 14h00'], a => { valendo(a); a.pesquisa_pedida_em = '2026-12-16T14:00'; }));
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 valendo desde 13h50', 'Pesquisa das empresas no lote da Anthropic desde 14h01 · esperando as fichas'],
    a => { valendo(a); Object.assign(a, {pesquisa_pedida_em: '2026-12-16T14:00', pesquisas_no_lote: 1, pesquisa_enviada_em: '2026-12-16T14:01'}); }));
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 valendo desde 13h50', 'Fichas lidas às 14h30 · o lote do dia sai na próxima rodada (a cada 15 min)'],
    a => { valendo(a); Object.assign(a, {pesquisa_pedida_em: '2026-12-16T14:00', pesquisa_lida_em: '2026-12-16T14:30'}); }));
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 valendo desde 13h50', 'Lote do dia montado às 14h45, com 10 mensagens · esperando a sua aprovação'],
    (a, x) => { valendo(a); Object.assign(a, {lotes_do_dia: 1, lote_do_dia_em: '2026-12-16T14:45', lote_contatos: 10}); x.esperam.lotes = 1; }));
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 valendo desde 13h50', 'Teto da IA do dia atingido: tudo parado até a meia-noite'],
    a => { valendo(a); Object.assign(a, {na_fila: 3, saidas_hoje: 2, verba: 'ia_dia'}); }));
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 valendo desde 13h50', 'Fora do horário da cerca: volta às 08h00'],
    a => { valendo(a); Object.assign(a, {janela: 'fora', janela_volta: '08:00'}); }));
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Plano 1 vetado às 13h55: a Diretora refaz na próxima rodada', 'Depois: a pesquisa (a cada 15 min) e o 1º lote de abordagens, até as 19h00'],
    a => { Object.assign(a.plano, {estado: 'vetado', decidido_em: '2026-12-16T13:55'}); }));
  etapas.push(com(['Cerca pausada por você às 14h10'], a => { Object.assign(a, {cerca: 'pausada', pausada_por: 'jean', cerca_desde: '2026-12-16T14:10'}); }));
  etapas.push(com(['Parar tudo ligado: nada sai até você retomar · Cerca pausada pelo “parar tudo” às 14h10'],
    a => { Object.assign(a, {parar_tudo: true, cerca: 'pausada', pausada_por: 'parar_tudo', cerca_desde: '2026-12-16T14:10'}); }));
  etapas.push(com(['Sem cerca: a empresa não trabalha. Para começar, mande “bora trabalhar”'], a => { a.cerca = 'sem_cerca'; }));
  // O estado fora da lista não aparece; o texto de fora nunca vira frase.
  etapas.push(com(['Cerca ligada às 12h49 · 2 ativas', 'Depois: a pesquisa (a cada 15 min) e o 1º lote de abordagens, até as 19h00'],
    a => { a.plano.estado = 'toString'; a.cerca_desde = 'Clínica Inventada'; a.janela_fim = '<b>'; a.cerca_desde = '2026-12-16T12:49'; a.janela_fim = '19:00'; }));
  const {pagina, fim, fila} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: etapas[0][0]}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  for (const [i, [numeros, frases]] of etapas.entries()) {
    fila.splice(0, fila.length, {ok: true, numeros});
    if (i) await anda(pagina, 15000);
    await anda(pagina, 500);
    assert.deepEqual(await pagina.locator('#agora li').allInnerTexts(), frases, 'a etapa ' + i);
    assert.ok(frases.length <= 3, 'mais de 3 linhas na etapa ' + i);
    if (i === 0) { assert.equal(await txt(pagina, 'cerca'), 'ligada · 2 ativas'); await foto(pagina, '10-plano-pedido'); await nadaCortado(pagina); }
  }
  await semLixo(pagina);
  await fim();
});

await caso('as frentes: o nicho e a cidade inteiros (cidades longas de verdade), com 3, 4 e 6 na TV, e a nota só acima de 6', async () => {
  const base = structuredClone(NUMEROS);
  const cidades = ['Balneário Camboriú - SC', 'São José dos Pinhais - PR', 'Cidade Exemplo', 'Florianópolis - SC', 'Vila Inventada - SC', 'Jaraguá do Sul', 'Sétima Cidade'];
  const todas = cidades.map((c, i) => ({frente: i + 1, negocio: i % 2 ? 'avx' : 'rxsync', nicho: i % 2 ? 'arquitetura' : i % 3 ? 'psicologas' : 'dentistas', cidade: c,
    estado: i === 4 ? 'freada' : 'ativa', amostra_minima: 150, resultados_meta: 12, meta_por: i % 2 ? 'diretora' : 'jean', meta_em: '2026-12-03', contatos: 120 * i, resultados: 10 + i}));
  todas[6].cidade = '<script>';
  const com = k => ({...base, frentes: todas.slice(0, k)});
  const {pagina, fim, fila} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: com(3)}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  await anda(pagina, 2000);
  let fr = await pagina.locator('#frentes .fr > b').allInnerTexts();
  assert.deepEqual(fr.map(t => t.replace(/\s+/g, ' ')), ['dentistas · Balneário Camboriú', 'arquitetura · São José dos Pinhais', 'psicologas · Cidade Exemplo'], 'a UF fica de fora');
  await foto(pagina, '11-tres-frentes'); await nadaCortado(pagina);
  for (const k of [4, 6]) {
    fila.splice(0, fila.length, {ok: true, numeros: com(k)});
    await anda(pagina, 15500);
    fr = await pagina.locator('#frentes .fr > b').allInnerTexts();
    assert.equal(fr.length, k); assert.equal(fr[1], 'arquitetura · São José dos Pinhais'); assert.equal(fr[5 % k], k === 6 ? 'arquitetura · Jaraguá do Sul' : 'arquitetura · São José dos Pinhais');
    assert.equal(await txt(pagina, 'frentes-s'), 'contatos e resultados contra a meta');
    await foto(pagina, `11-${k}-frentes`); await nadaCortado(pagina);
  }
  // 7 frentes: 6 na TV e a nota; o nicho fora do padrão e a cidade com HTML não aparecem
  const sete = com(7); sete.frentes[5] = {...sete.frentes[5], nicho: 'Nome De Empresa'};
  fila.splice(0, fila.length, {ok: true, numeros: sete});
  await anda(pagina, 15500);
  fr = await pagina.locator('#frentes .fr > b').allInnerTexts();
  assert.equal(fr.length, 6); assert.equal(fr[5], 'Frente 6 · AVX', 'o nicho fora do padrão não aparece');
  assert.equal(await txt(pagina, 'frentes-s'), 'contatos e resultados contra a meta · mais 1');
  assert.ok(!(await pagina.locator('#frentes').innerHTML()).includes('<script>'));
  await semLixo(pagina);
  await fim();
});

await caso('nada espera o Jean: o número de cima fica sem o vermelho', async () => {
  const {pagina, fim} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: NADA}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  await anda(pagina, 4000);
  assert.equal(await txt(pagina, 'espera'), '0'); assert.equal(await txt(pagina, 'espera-t'), 'nada espera você');
  assert.ok(await classe(pagina, 'nada'));
  await foto(pagina, '7-nada-espera');
  await fim();
});

await caso('muita coisa esperando e números grandes: nada corta', async () => {
  const muito = structuredClone(NUMEROS);
  Object.assign(muito.esperam, {conversas: 12, lotes: 10, plano: 1, frentes_freadas: 3});
  muito.marcas.forEach(m => { m.abordados_hoje = 128; m.leads_30_dias = 1460; m.reunioes_proximos_7_dias = 31; m.quarto = 240; m.funil_30_dias = {abordados: 3120, responderam: 740, leads: 1460, resultados: 99}; });
  muito.empresa.passos_ultima_hora = 1240; Object.values(muito.empresa.papeis).forEach(p => { p.passos = 1873; });
  Object.assign(muito.verba, {gasto_hoje: 148, teto_dia: 150, gasto_mes: 1499, verba_mes: 1500});
  muito.frentes.forEach(f => { f.contatos = 1200; f.amostra_minima = 1500; f.resultados = 120; f.resultados_meta = 150; f.frente = 1234; });
  const {pagina, fim} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: muito}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  await anda(pagina, 3000);
  assert.equal(await txt(pagina, 'espera'), '26'); assert.equal(await txt(pagina, 'espera-s'), '10 lotes, 12 conversas, 1 plano, 3 frentes');
  await nadaCortado(pagina); await semLixo(pagina);
  await fim();
});

await caso('o número que não veio é dito em palavras, nem traço nem um número inventado', async () => {
  const {pagina, fim, fila} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: FALTANDO}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  await anda(pagina, 2000);
  for (const id of ['espera-t', 'k-hora', 'k-abordados', 'k-leads', 'k-reunioes', 'k-teto']) assert.equal(await txt(pagina, id), 'sem informação', id);
  assert.ok(!/—/.test(await pagina.locator('#quadro').innerText()), 'um traço no lugar do número');
  assert.ok(await classe(pagina, 'nada'), 'o traço ficou no vermelho');
  assert.equal(await txt(pagina, 'hora'), '15:20');
  const neg = await pagina.locator('#negocios .caixa').allInnerTexts();
  assert.ok(neg.every(t => !/\d/.test(t.replace(/e 30 dias/g, ''))), 'número inventado: ' + neg.join(' | '));
  const rot = await pagina.locator('.rot:not(.fora)').allInnerTexts();
  assert.ok(rot.every(t => /sem informação/.test(t)), rot.join(' | '));
  // sem a cerca na leitura: nada de ponto verde
  const x = structuredClone(FALTANDO); delete x.empresa.cerca; fila.splice(0, fila.length, {ok: true, numeros: x}); await anda(pagina, 15500);
  assert.equal(await txt(pagina, 'cerca'), 'sem informação'); assert.ok(await classe(pagina, 'cerca-sem'));
  await foto(pagina, '8-numeros-que-faltam');
  await nadaCortado(pagina); await semLixo(pagina);
  await fim();
});

await caso('movimento reduzido: o quadro não desliza e a cena não gira', async () => {
  const {pagina, fim} = await abrir({movimento: 'reduce', guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: NUMEROS}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  assert.ok(await classe(pagina, 'reduzido'));
  assert.equal(await pagina.evaluate(() => getComputedStyle(document.getElementById('quadro')).animationName), 'none');
  await anda(pagina, 2000);
  const a = await pagina.evaluate(() => JSON.stringify(document.getElementById('cena').medida.map(m => m.bola)));
  await anda(pagina, 5000);
  const b = await pagina.evaluate(() => JSON.stringify(document.getElementById('cena').medida.map(m => m.bola)));
  assert.equal(a, b, 'a cena girou');
  await foto(pagina, '9-movimento-reduzido');
  await fim();
});

await caso('passos por hora: os rótulos das horas não se encostam, com 1 a 24 horas, de 390 a 3840 px de largura', async () => {
  // a hora de agora (o "em") e a primeira hora com passo definem quantas horas o gráfico mostra
  const dia = (agora, primeira) => { const d = structuredClone(NUMEROS); d.em = `2026-12-05T${String(agora).padStart(2, '0')}:20`;
    Object.values(d.empresa.papeis).forEach(p => { p.por_hora = Array.from({length: 24}, (_, h) => (h >= primeira && h <= agora ? 3 + (h % 4) : 0)); }); return d; };
  const casos = [[8, 8], [10, 8], [15, 8], [16, 8], [20, 8], [23, 0]];
  const {pagina, fim, fila} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: dia(...casos[0])}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel'));
  for (const [i, c] of casos.entries()) {
    if (i) { fila.splice(0, fila.length, {ok: true, numeros: dia(...c)}); await anda(pagina, 15500); } else await anda(pagina, 1000);
    for (const [width, height] of [[1920, 1080], [1280, 720], [1024, 768], [820, 1180], [390, 844], [3840, 2160], [2560, 1080]]) {
      await pagina.setViewportSize({width, height}); await anda(pagina, 250);
      assert.deepEqual(await rotulosDasHoras(pagina), [], `das ${c[1]}h às ${c[0]}h, em ${width} por ${height}`);
    }
    await pagina.setViewportSize({width: 1920, height: 1080});
  }
  await fim();
});

// A cena: os rótulos não se cobrem nem saem da caixa, com a frase mais longa de cada papel, durante todo o balanço da câmera.
const LONGAS = {diretora: 'parado_no_teto', supervisora: 'decidindo_uma_excecao', pesquisadora: 'descartando_um_contato', maria: 'escrevendo_uma_mensagem', revisora: 'conferindo_uma_mensagem', analista: 'medindo_as_frentes'};
await caso('a cena: nenhum rótulo cobre outro nem sai da caixa, na TV, na TV de 4K e no iPad deitado', async () => {
  const n = structuredClone(NUMEROS); for (const [k, v] of Object.entries(LONGAS)) Object.assign(n.empresa.papeis[k], {agora: v, passos: 1873});
  const {pagina, fim} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: n}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel') && document.getElementById('cena').medida);
  for (const [width, height] of [[1920, 1080], [3840, 2160], [1180, 820], [1024, 768]]) {
    await pagina.setViewportSize({width, height});
    for (let k = 0; k < 8; k++) { await anda(pagina, 15000); await pagina.waitForTimeout(120); await anda(pagina, 250);
      const ruins = await pagina.evaluate(() => { const c = document.getElementById('cena'), m = c.medida, out = [];
        m.forEach((a, i) => { const r = a.rot; if (r.x < 0 || r.y < 0 || r.x + r.w > c.clientWidth + 1 || r.y + r.h > c.clientHeight + 1) out.push(a.nome + ' sai da cena');
          m.slice(i + 1).forEach(b => { const s = b.rot; if (r.x < s.x + s.w && s.x < r.x + r.w && r.y < s.y + s.h && s.y < r.y + r.h) out.push(a.nome + ' cobre ' + b.nome); }); }); return out; });
      assert.deepEqual(ruins, [], `${width} por ${height}, aos ${(k + 1) * 15} s`); }
    await nadaCortado(pagina);
    await foto(pagina, `12-frases-longas-${width}x${height}`);
  }
  await fim();
});

await caso('a cena dias seguidos: 3 horas de leituras com passagens, e a memória do vídeo e da página não cresce', async () => {
  const {pagina, fim} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: NUMEROS}]});
  await pagina.waitForFunction(() => document.getElementById('cena').info);
  await pagina.setViewportSize({width: 480, height: 270}); // pequena, só para o teste andar depressa
  const cdp = await pagina.context().newCDPSession(pagina); await cdp.send('Performance.enable');
  const mede = async () => { await cdp.send('HeapProfiler.collectGarbage'); const {metrics} = await cdp.send('Performance.getMetrics');
    return {...await pagina.evaluate(() => ({...document.getElementById('cena').info(), nos: document.querySelectorAll('*').length})), heap: metrics.find(m => m.name === 'JSHeapUsedSize').value}; };
  await anda(pagina, 60000); const a = await mede();
  // passos de 5 s: uma leitura a cada 3 quadros, 720 leituras
  for (let t = 0; t < 3 * 3600; t += 5) await pagina.clock.fastForward(5000);
  await anda(pagina, 2000); const b = await mede();
  console.log('   antes', JSON.stringify(a), '\n   depois', JSON.stringify(b));
  assert.equal(b.geometries, a.geometries, 'geometrias'); assert.equal(b.textures, a.textures, 'texturas'); assert.equal(b.nos, a.nos, 'elementos da página');
  assert.ok(a.heap > 0 && b.heap < a.heap * 1.35 + 3e6, 'a memória da página cresceu');
  await fim();
});

await caso('sem WebGL: os papéis ficam em lista, com os passos e o que fazem, e o resto da tela segue igual', async () => {
  const {pagina, fim, fila} = await abrir({webgl: false, guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: NUMEROS}]});
  await visivel(pagina, '#semdesenho'); await anda(pagina, 1000);
  assert.match(await pagina.locator('#rotulos').innerText(), /Maria 73\s*lendo uma resposta/);
  assert.equal(await txt(pagina, 'espera'), '4');
  await foto(pagina, '13-sem-webgl'); await nadaCortado(pagina);
  fila.splice(0, fila.length, {ok: true, numeros: FALTANDO}); await anda(pagina, 15500);
  assert.ok(!/esperando/.test(await pagina.locator('#rotulos').innerText()), 'diz esperando sem saber');
  await fim();
});

await caso('a empresa parada e a noite: a cerca pausada aparece na cena, e das 22h às 6h a tela baixa a luz', async () => {
  const p = structuredClone(NUMEROS); p.em = '2026-12-05T23:20'; p.empresa.cerca = 'pausada';
  Object.assign(p.andamento, {parar_tudo: true, cerca: 'pausada', pausada_por: 'parar_tudo', cerca_desde: '2026-12-05T14:10'});
  const {pagina, fim, fila} = await abrir({guardado: {endereco: ENDERECO, sessao: S1, lembranca: L1}, respostas: [{ok: true, numeros: p}]});
  await pagina.waitForFunction(() => document.getElementById('tv').classList.contains('tela-painel')); await anda(pagina, 2000);
  assert.ok(await classe(pagina, 'noite')); assert.ok(await classe(pagina, 'cerca-desligada')); assert.equal(await txt(pagina, 'cerca'), 'pausada');
  await foto(pagina, '14-parada-de-noite'); await nadaCortado(pagina); // a frase mais longa de todas cabe numa linha
  fila.splice(0, fila.length, {ok: true, numeros: NUMEROS}); await anda(pagina, 15500);
  assert.ok(!await classe(pagina, 'noite')); assert.ok(!await classe(pagina, 'cerca-desligada'));
  await fim();
});

await caso('o arquivo da página não tem endereço de servidor, número de telefone nem estilo escrito no HTML', async () => {
  const todos = ['index.html', 'assets/painel.js', 'assets/painel.css', 'README.md'].map(f => fs.readFileSync(path.join(RAIZ, f), 'utf8')).join('\n');
  assert.ok(!/https?:\/\/[a-z0-9.-]+\.sslip\.io/i.test(todos), 'um endereço do sslip.io');
  assert.ok(!/\(\d{2}\)\s?9?\d{4}-?\d{4}|\+55\s?\d{2}|\b\d{2}\s9\d{4}-\d{4}\b/.test(todos), 'algo como um telefone');
  assert.ok(!/style="/.test(todos.replace(/style=""/g, '')), 'estilo escrito no HTML (a CSP não deixa)');
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  assert.ok(!/<(script|link|img)[^>]+(src|href)="https?:/.test(html), 'um arquivo de fora');
  assert.match(html, /script-src 'self'; style-src 'self'; font-src 'self';/);
  assert.match(fs.readFileSync(path.join(RAIZ, 'assets/vendor/LICENSE-three.txt'), 'utf8'), /MIT/);
  assert.match(fs.readFileSync(path.join(RAIZ, 'assets/fontes/OFL.txt'), 'utf8'), /SIL Open Font License/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /connect-src https:\/\/\*\.sslip\.io;/);
});

servidor.close();
console.log(`\n${n} casos da página do painel.`);
