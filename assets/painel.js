// O painel de TV da empresa de agentes da Maria Luísa (DEC-296; o fluxo em docs/fluxo/painel.md do repositório do
// sistema; travas 70 e 94). O desenho é o do protótipo 5, aprovado pelo Jean; os números vêm só da porta do n8n (o
// workflow 84), que lê a ml.painel_pedido do banco. Este arquivo não tem dado nenhum: nem número, nem nome, nem endereço
// do servidor. O endereço do 84 é colado uma vez no notebook da TV e fica guardado só nele, como a sessão e a lembrança,
// que vão sempre no corpo do pedido, nunca no endereço.
'use strict';
(() => {
// Fora de qualquer moldura: a CSP numa meta não aceita frame-ancestors, e o GitHub Pages não deixa pôr o cabeçalho.
if (window.top !== window.self) { window.top.location = window.self.location.href; return; }
const $ = id => document.getElementById(id);
// Só o que é da lista fixa (trava 70): nunca uma chave herdada do objeto, como toString.
const daLista = (lista, chave) => typeof chave === 'string' && Object.hasOwn(lista, chave) ? lista[chave] : undefined;
const tv = $('tv');
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- o que fica guardado no notebook (só o endereço, a sessão e a lembrança; nunca um número) ----------
const memoria = {};
const guarda = {
  ler: k => { try { const v = localStorage.getItem('painel.' + k); if (v !== null) return v; } catch (e) { /* sem armazenamento */ } return memoria[k] ?? null; },
  gravar: (k, v) => { if (v == null) delete memoria[k]; else memoria[k] = v;
    try { if (v == null) localStorage.removeItem('painel.' + k); else localStorage.setItem('painel.' + k, v); } catch (e) { /* fica só na memória */ } }
};

// O endereço do 84: https, um host do sslip.io (o domínio automático do Dokploy), o caminho /webhook/ com um segmento
// longo e aleatório (DEC-071), sem usuário, porta, busca nem âncora.
const enderecoValido = s => {
  let u; try { u = new URL(String(s || '').trim()); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port || u.search || u.hash) return null;
  if (!/^([a-z0-9-]+\.)+sslip\.io$/.test(u.hostname)) return null;
  if (!/^\/webhook\/[A-Za-z0-9_-]{32,200}$/.test(u.pathname)) return null;
  return u.origin + u.pathname;
};
const HEX64 = /^[0-9a-f]{64}$/;

// ---------- o pedido ao 84 ----------
// Responde o JSON do 84, ou {rede: true} quando não chegou (sem internet, o n8n fora, a origem recusada, a demora de
// 10 s), ou {endereco: true} quando o endereço respondeu, mas não como o painel (o 404 do n8n).
const pedir = async corpo => {
  const endereco = enderecoValido(guarda.ler('endereco'));
  if (!endereco) return {endereco: true};
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = await fetch(endereco, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(corpo),
      mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal: ctl.signal});
    if (r.status === 404) return {endereco: true};
    if (!r.ok) return {rede: true};
    const j = await r.json().catch(() => null);
    return j && typeof j === 'object' && typeof j.ok === 'boolean' ? j : {rede: true};
  } catch (e) { return {rede: true}; } finally { clearTimeout(t); }
};

// ---------- as telas da entrada (seção 4 do fluxo) ----------
const TELAS = ['carregando', 'endereco', 'pedir', 'codigo', 'desligado', 'problema', 'painel'];
let tela = 'carregando';
const mostrar = (nome, aviso) => {
  tela = nome;
  TELAS.forEach(t => tv.classList.toggle('tela-' + t, t === nome));
  ['endereco', 'pedir', 'codigo'].forEach(t => { const a = $('aviso-' + t); if (a) a.textContent = t === nome && aviso ? aviso : ''; });
  if (nome === 'endereco') { $('endereco').value = ''; setTimeout(() => $('endereco').focus(), 0); }
  if (nome === 'codigo') { $('codigo').value = ''; casas(); setTimeout(() => $('codigo').focus(), 0); }
  if (nome === 'problema') $('problema-s').textContent = aviso || 'Confira a internet desta TV ou o endereço guardado.';
};
const casas = () => { const v = $('codigo').value; [...$('digitos').querySelectorAll('span')].forEach((s, i) => { s.textContent = v[i] || ''; s.classList.toggle('vez', i === Math.min(v.length, 5)); }); };

let leitura = null, desligadoTimer = null;
const parar = () => { clearTimeout(leitura); leitura = null; clearTimeout(desligadoTimer); desligadoTimer = null; };
const desligado = () => { parar(); mostrar('desligado'); desligadoTimer = setTimeout(comecar, 60000); };
// O problema sem números (a TV ligou antes do Wi-Fi, o n8n reiniciou): tenta de novo sozinho a cada minuto.
const problema = msg => { parar(); mostrar('problema', msg); desligadoTimer = setTimeout(comecar, 60000); };

// Começa: sem endereço, pede o endereço; com sessão, lê; com lembrança, renova; sem as duas, pede o código.
const comecar = async () => {
  parar();
  if (!enderecoValido(guarda.ler('endereco'))) return mostrar('endereco');
  if (HEX64.test(guarda.ler('sessao') || '')) return ler();
  if (HEX64.test(guarda.ler('lembranca') || '')) return renovar();
  mostrar('pedir');
};

// A sessão venceu (ou foi encerrada): a lembrança renova; sem ela, ou se ela não vale mais, volta ao código.
const renovar = async () => {
  const lembranca = guarda.ler('lembranca');
  guarda.gravar('sessao', null);
  if (!HEX64.test(lembranca || '')) { guarda.gravar('lembranca', null); return mostrar('pedir'); }
  const r = await pedir({acao: 'renovar', lembranca});
  if (r.ok && HEX64.test(r.sessao || '') && HEX64.test(r.lembranca || '')) { guarda.gravar('sessao', r.sessao); guarda.gravar('lembranca', r.lembranca); return ler(); }
  if (r.motivo === 'desligado') return desligado();
  if (r.rede) { // sem rede: a lembrança fica; o quadro (se já tinha números) fica com os últimos, e tenta de novo em 15 s
    if (ultimo) { semRede(true); leitura = setTimeout(renovar, 15000); return; }
    return problema();
  }
  if (r.endereco) return problema('O endereço guardado não respondeu como o painel. Confira ou troque o endereço.');
  guarda.gravar('lembranca', null);
  mostrar('pedir');
};

// A leitura de 15 em 15 segundos.
let ultimo = null, ultimoEm = 0;
const ler = async () => {
  clearTimeout(leitura); leitura = null;
  const sessao = guarda.ler('sessao');
  if (!HEX64.test(sessao || '')) return renovar();
  const r = await pedir({acao: 'ler', sessao});
  if (r.ok && r.numeros && typeof r.numeros === 'object') {
    ultimo = r.numeros; ultimoEm = Date.now(); semRede(false);
    if (tela !== 'painel') mostrar('painel');
    desenhar(r.numeros);
  } else if (r.motivo === 'desligado') return desligado();
  else if (r.motivo === 'nao_confere') return renovar();
  else if (r.rede || r.endereco) {
    if (!ultimo) return problema(r.endereco ? 'O endereço guardado não respondeu como o painel. Confira ou troque o endereço.' : undefined);
    semRede(true);
  }
  leitura = setTimeout(ler, 15000);
};

$('f-endereco').addEventListener('submit', e => {
  e.preventDefault();
  const v = enderecoValido($('endereco').value);
  if (!v) { $('aviso-endereco').textContent = 'Esse não é o endereço do painel. Ele começa com https://, termina em sslip.io/webhook/ e um caminho longo. Confira e cole de novo.'; return; }
  guarda.gravar('endereco', v); guarda.gravar('sessao', null); guarda.gravar('lembranca', null);
  comecar();
});
document.querySelectorAll('[data-trocar]').forEach(b => b.addEventListener('click', () => { parar(); mostrar('endereco'); }));
const pedirCodigo = async () => {
  const b = $('b-pedir'); b.disabled = true; $('b-outro').disabled = true;
  const r = await pedir({acao: 'codigo'});
  b.disabled = false; $('b-outro').disabled = false;
  if (r.ok) return mostrar('codigo');
  if (r.motivo === 'desligado') return desligado();
  if (r.endereco) return mostrar('problema', 'O endereço guardado não respondeu como o painel. Confira ou troque o endereço.');
  if (r.rede) return mostrar('pedir', 'O painel não respondeu. Confira a internet desta TV e peça de novo.');
  mostrar('pedir', 'Espere um pouco e peça de novo: o código pode ser pedido uma vez por minuto.');
};
$('b-pedir').addEventListener('click', pedirCodigo);
$('b-outro').addEventListener('click', pedirCodigo);
$('b-desligado').addEventListener('click', comecar);
$('b-problema').addEventListener('click', comecar);
let entrando = false;
const entrar = async () => {
  const codigo = $('codigo').value;
  if (!/^[0-9]{6}$/.test(codigo) || entrando) return;
  entrando = true; $('codigo').disabled = true;
  const r = await pedir({acao: 'entrar', codigo});
  entrando = false; $('codigo').disabled = false;
  if (r.ok && HEX64.test(r.sessao || '') && HEX64.test(r.lembranca || '')) { guarda.gravar('sessao', r.sessao); guarda.gravar('lembranca', r.lembranca); return ler(); }
  if (r.motivo === 'desligado') return desligado();
  if (r.rede) { mostrar('codigo', 'O painel não respondeu. Confira a internet desta TV e digite de novo.'); return; }
  // A página nunca diz se o código errou, venceu ou foi anulado (seção 4 do fluxo).
  mostrar('codigo', 'Não deu para entrar com esse código. Digite de novo ou peça outro.');
};
$('codigo').addEventListener('input', () => { const c = $('codigo'); const v = c.value.replace(/\D/g, '').slice(0, 6); if (v !== c.value) c.value = v; casas(); if (v.length === 6) entrar(); });
$('f-codigo').addEventListener('submit', e => { e.preventDefault(); entrar(); });

// ---------- os números (só o que a porta mandou; o que falta vira "—", nunca um número inventado) ----------
const NUM = v => typeof v === 'number' && Number.isFinite(v);
const int = v => NUM(v) ? Math.round(v) : null;
const soma = (lista, campo) => { if (!Array.isArray(lista) || !lista.length) return null; let s = 0; for (const x of lista) { if (!NUM(x?.[campo])) return null; s += x[campo]; } return s; };
const diferenca = (a, b) => NUM(a) && NUM(b) ? (a - b >= 0 ? '+' : '−') + Math.abs(a - b) : '';
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const MARCAS = { // a lista fixa dos negócios (trava 70); outro código não aparece
  rxsync: {nome: 'RXSync', quarto: 'clínicas acompanhadas', abordados: 'abordadas', resultado: 'reuniões ou clínicas'},
  avx: {nome: 'AVX', quarto: 'pedidos de orçamento', abordados: 'abordados', resultado: 'reuniões com o Jean'}
};
const META_POR = {jean: 'Jean', diretora: 'Diretora', partida: 'partida'};
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// O que cada papel faz agora: a lista fixa da seção 3.1 do fluxo (os tipos da ml.painel_tipo); outro valor não aparece.
const FAZ = {
  escrevendo_o_plano: 'escrevendo o plano', decidindo_uma_excecao: 'decidindo uma exceção', buscando_na_internet: 'buscando na internet',
  montando_uma_ficha: 'montando uma ficha', descartando_um_contato: 'descartando um contato', lendo_uma_resposta: 'lendo uma resposta',
  escrevendo_uma_mensagem: 'escrevendo uma mensagem', conferindo_uma_mensagem: 'conferindo uma mensagem',
  segurando_uma_mensagem: 'segurando uma mensagem', medindo_as_frentes: 'medindo as frentes', parado_no_teto: 'parado no teto do dia'
};
const PAPEIS = ['diretora', 'supervisora', 'pesquisadora', 'maria', 'revisora', 'analista'];
const NOMES = {diretora: 'Diretora', supervisora: 'Supervisora', pesquisadora: 'Pesquisadora', maria: 'Maria', revisora: 'Revisora', analista: 'Analista',
  jean: 'Jean', internet: 'Internet', contatos: 'Contatos', n8n: 'n8n'};

// O número do alto conta até o valor novo em 300 ms; sem movimento, troca na hora (revisão do protótipo 5).
const contar = (el, novo) => {
  if (!NUM(novo)) { el.textContent = '—'; el.classList.add('falta'); delete el.dataset.v; return; }
  el.classList.remove('falta');
  const velho = +el.dataset.v; el.dataset.v = novo;
  if (isNaN(velho) || velho === novo || semMovimento()) { el.textContent = novo; return; }
  const t0 = performance.now(), passo = agora => { const t = Math.min(1, (agora - t0) / 300), e = 1 - (1 - t) ** 3; el.textContent = Math.round(velho + (novo - velho) * e); if (t < 1) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
};
const texto = (el, v) => { el.textContent = v == null ? '—' : v; el.classList.toggle('falta', v == null); };

// A hora: a do banco (o "em") e há quantos segundos chegou; sem rede, fica a última, com a hora dela.
const semRede = sim => { tv.classList.toggle('semrede', sim); relogio(); };
const relogio = () => {
  const em = typeof ultimo?.em === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(ultimo.em) ? ultimo.em : null;
  texto($('hora'), em ? em.slice(11, 16) : null);
  if (!ultimoEm) { $('hora-s').textContent = ''; return; }
  const s = Math.max(0, Math.round((Date.now() - ultimoEm) / 1000));
  $('hora-s').textContent = tv.classList.contains('semrede') ? 'sem dado novo, ' + (s < 120 ? `há ${s} s` : `há ${Math.round(s / 60)} min`) : `há ${s} s`;
  if (tv.classList.contains('semrede')) $('cerca').textContent = 'sem dado novo';
};
setInterval(relogio, 1000);

let numeros = {}, horaAgora = null;
const desenhar = n => {
  numeros = n;
  const esp = n.esperam || {}, emp = n.empresa || {}, marcas = Array.isArray(n.marcas) ? n.marcas : [], verba = n.verba || {};
  horaAgora = typeof n.em === 'string' && /T(\d{2}):/.test(n.em) ? +n.em.match(/T(\d{2}):/)[1] : null;
  // O que espera o Jean: as conversas, os lotes, o plano e as frentes freadas (seção 3 do fluxo).
  const partes = [['lotes', 'lote', 'lotes'], ['conversas', 'conversa', 'conversas'], ['plano', 'plano', 'planos'], ['frentes_freadas', 'frente', 'frentes']];
  const tem = partes.every(([k]) => NUM(esp[k]));
  const total = tem ? partes.reduce((s, [k]) => s + esp[k], 0) : null;
  tv.classList.toggle('nada', total === 0 || total == null); // o vermelho só quando algo espera de verdade
  $('espera-t').textContent = total === 0 ? 'nada espera você' : 'esperam você';
  // a linha de baixo é medida com o número mais largo da contagem (o de antes ou o novo) já no lugar
  const velho = +$('espera').dataset.v; $('espera').textContent = NUM(total) ? String(isNaN(velho) ? total : Math.max(velho, total)) : '—';
  // a linha de baixo diz o que espera, até onde cabe na largura do bloco; o que não cabe vira "e mais N"
  const com = tem ? partes.filter(([k]) => esp[k] > 0) : [], sub = $('espera-s');
  if (total === 0) sub.textContent = 'nenhum lote nem conversa';
  else for (let k = com.length; k >= 0; k--) {
    const resto = com.slice(k).reduce((s, [c]) => s + esp[c], 0);
    sub.textContent = com.slice(0, k).map(([c, um, v]) => plural(esp[c], um, v)).join(', ') + (resto ? (k ? ' e mais ' : 'mais ') + resto : '');
    if (sub.scrollWidth <= sub.clientWidth + 1 || k === 0) break;
  }
  contar($('espera'), total);
  // Os números do alto.
  contar($('k-hora'), int(emp.passos_ultima_hora));
  const abord = soma(marcas, 'abordados_hoje'), ontem = soma(marcas, 'abordados_ontem'), leads = soma(marcas, 'leads_30_dias'), antes = soma(marcas, 'leads_30_anteriores');
  contar($('k-abordados'), abord); $('k-abordados-d').textContent = diferenca(abord, ontem);
  contar($('k-leads'), leads); $('k-leads-d').textContent = diferenca(leads, antes);
  contar($('k-reunioes'), soma(marcas, 'reunioes_proximos_7_dias'));
  const hoje = int(verba.gasto_hoje), teto = int(verba.teto_dia);
  texto($('k-teto'), hoje == null ? null : 'R$ ' + hoje);
  $('k-teto-s').textContent = teto == null ? 'teto de hoje' : `de R$ ${teto} hoje`;
  $('k-teto-b').style.height = hoje != null && teto ? Math.min(100, hoje / teto * 100) + '%' : '0%';
  $('k-teto-barra').classList.toggle('perto', hoje != null && teto > 0 && hoje / teto >= .8);
  // A cerca, na nota da cena.
  const at = int(emp.frentes_ativas), fr = int(emp.frentes_freadas);
  $('cerca').textContent = emp.cerca === 'ligada' ? 'ligada' + (at != null ? ' · ' + plural(at, 'ativa', 'ativas') : '') + (fr ? ', ' + plural(fr, 'freada', 'freadas') : '')
    : emp.cerca === 'pausada' ? 'pausada' : emp.cerca === 'sem_cerca' ? 'sem cerca' : '—';
  tv.classList.toggle('cerca-desligada', emp.cerca !== 'ligada');
  negocios(marcas); frentes(Array.isArray(n.frentes) ? n.frentes : []);
  agora(n.andamento, esp, emp);
  const mes = typeof n.em === 'string' && /^\d{4}-(\d{2})/.test(n.em) ? MESES[+n.em.slice(5, 7) - 1] : '';
  $('mes').textContent = mes || '';
  const gm = int(verba.gasto_mes), vm = int(verba.verba_mes);
  $('verba-n').classList.toggle('falta', gm == null);
  $('verba-n').innerHTML = gm == null ? '—' : `<small>R$</small> ${gm}`;
  $('verba-s').textContent = vm == null ? '' : `de R$ ${vm} gastos`;
  cena.atualizar(emp);
  relogio();
  redesenha();
};

// Os dois negócios, sempre na mesma ordem e com o mesmo desenho; o negócio que não veio fica com traços.
const negocios = marcas => {
  const el = $('negocios');
  el.innerHTML = Object.entries(MARCAS).map(([cod, m], k) => {
    const g = marcas.find(x => x?.marca === cod) || {};
    const f = g.funil_30_dias || {};
    const v = x => NUM(x) ? int(x) : '—';
    const linhas = [[m.abordados, f.abordados], ['responderam', f.responderam], ['leads', f.leads, diferenca(g.leads_30_dias, g.leads_30_anteriores)], [m.resultado, f.resultados]];
    return `<div class="caixa c6"><h2>${esc(m.nome)} <small>hoje, 7 e 30 dias</small></h2>
     <div class="nums"><div><b class="${NUM(g.reunioes_proximos_7_dias) ? '' : 'falta'}">${v(g.reunioes_proximos_7_dias)}</b><span>reuniões, 7 dias</span></div>
      <div><b class="${NUM(g.quarto) ? '' : 'falta'}">${v(g.quarto)}</b><span>${esc(m.quarto)}</span></div></div>
     <div class="fig" id="g-dias-${k}"></div>
     <div class="funil">${linhas.map(([t, x, d]) => `<div><span>${esc(t)}</span><i></i><b class="${NUM(x) ? '' : 'falta'}">${v(x)}</b><small class="sobe">${esc(d || '')}</small></div>`).join('')}</div>
    </div>`;
  }).join('');
  // a largura das barras do funil, pelo estilo do elemento (a página não usa estilo escrito no HTML: CSP)
  Object.keys(MARCAS).forEach((cod, k) => {
    const g = marcas.find(x => x?.marca === cod) || {}, f = g.funil_30_dias || {}, base = NUM(f.abordados) && f.abordados > 0 ? f.abordados : null;
    [f.abordados, f.responderam, f.leads, f.resultados].forEach((x, i) => { const barra = el.children[k].querySelectorAll('.funil i')[i];
      barra.style.width = base && NUM(x) ? Math.max(3, Math.min(100, x / base * 100)) + '%' : '0%'; });
  });
};

// As frentes: o nicho e a cidade (da cerca do Jean, DEC-447; sem eles, o número e o negócio), os contatos medidos contra
// a amostra mínima, quem pôs a meta e quando, e os resultados contra a meta; até 6 na TV (a nota do título diz quantas
// ficaram de fora).
const NICHO = /^[a-z_]{2,40}$/, CIDADE = /^[\p{L}][\p{L} .'-]{1,79}$/u;
const nomeDaFrente = f => typeof f.nicho === 'string' && NICHO.test(f.nicho) && typeof f.cidade === 'string' && CIDADE.test(f.cidade)
  ? f.nicho.replace(/_/g, ' ') + ' · ' + f.cidade.replace(/ - [A-Z]{2}$/, '') // a UF fica de fora, para caber a cidade
  : `Frente ${NUM(f.frente) ? int(f.frente) : '—'} · ${daLista(MARCAS, f.negocio)?.nome || '—'}`;
const frentes = lista => {
  const el = $('frentes'), mostra = lista.slice(0, 6);
  el.classList.toggle('muitas', mostra.length > 3);
  $('frentes-s').textContent = lista.length > 6 ? `contatos e resultados contra a meta · mais ${lista.length - 6}` : 'contatos e resultados contra a meta';
  if (!mostra.length) { el.innerHTML = '<div class="fr"><b class="falta">—</b><div class="meio"></div><span class="quem">nenhuma frente</span><span class="res falta">—</span></div>'; return; }
  el.innerHTML = mostra.map(f => {
    const freada = f.estado === 'freada', meta = int(f.resultados_meta), res = int(f.resultados), batida = !freada && meta != null && meta > 0 && res != null && res >= meta;
    const em = typeof f.meta_em === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.meta_em) ? f.meta_em.slice(8, 10) + '/' + f.meta_em.slice(5, 7) : '—';
    const c = int(f.contatos), a = int(f.amostra_minima);
    return `<div class="fr ${freada ? 'freada' : batida ? 'batida' : ''}">
     <b>${esc(nomeDaFrente(f))}</b>
     <div class="meio"><div class="trilho"><i></i></div><span class="conta">${c ?? '—'}/${a ?? '—'}</span></div>
     <span class="quem">${esc(daLista(META_POR, f.meta_por) || '—')}, ${esc(em)}</span>
     <span class="res">${freada ? '■ freada' : (batida ? '✓ ' : '') + (res ?? '—') + ' de ' + (meta ?? '—')}</span>
    </div>`;
  }).join('');
  mostra.forEach((f, i) => { const c = int(f.contatos), a = int(f.amostra_minima); el.children[i].querySelector('.trilho i').style.width = c != null && a ? Math.min(100, c / a * 100) + '%' : '0%'; });
};

// ---------- o que está acontecendo agora (DEC-447; a lista fixa da seção 3.4 do fluxo) ----------
// Só estados da lista, horas e contagens: o estado que não está na lista não aparece, e o texto é sempre o desta página.
const HORA = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const quando = (v, hojeEm) => { // "às 13h00", ou "às 13h00 de 15/12" quando não é hoje
  const m = typeof v === 'string' && v.match(HORA); if (!m) return null;
  const h = `<time>${m[4]}h${m[5]}</time>`;
  return typeof hojeEm === 'string' && hojeEm.slice(0, 10) === v.slice(0, 10) ? h : `${h} de ${m[3]}/${m[2]}`;
};
const horaCurta = v => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? `<time>${v.slice(0, 2)}h${v.slice(3)}</time>` : null;
const conta = (n, um, varios) => NUM(n) ? plural(int(n), um, varios) : null;
const agora = (a, esp, emp) => {
  const el = $('agora');
  if (!a || typeof a !== 'object') { el.innerHTML = '<li class="falta">—</li>'; return; }
  // No máximo 3 linhas, na faixa própria: 1) a cerca, com o que pede atenção; 2) o plano, com as sondagens; 3) o trabalho
  // do dia, com um plano valendo, ou o que vem depois, sem ele.
  const em = numeros.em, q = v => quando(v, em), as = v => q(v) ? ' às ' + q(v) : '', linhas = [];
  const li = (partes, cls = '') => { const t = partes.filter(Boolean).join(' · '); if (t) linhas.push(`<li${cls ? ` class="${cls}"` : ''}>${t}</li>`); };
  const ate = horaCurta(a.janela_fim) ? ', até as ' + horaCurta(a.janela_fim) : '';
  // Linha 1: a cerca e o que pede atenção.
  const atencao = [NUM(emp.frentes_freadas) && emp.frentes_freadas > 0 ? `${conta(emp.frentes_freadas, 'freada', 'freadas')}, só você retoma` : null,
    NUM(a.falhas_abertas) && a.falhas_abertas > 0 ? conta(a.falhas_abertas, 'falha aberta', 'falhas abertas') : null];
  const cerca = a.cerca === 'sem_cerca' ? 'Sem cerca: a empresa não trabalha. Para começar, mande “bora trabalhar”'
    : a.cerca === 'pausada' ? (a.pausada_por === 'parar_tudo' ? 'Cerca pausada pelo “parar tudo”' : a.pausada_por === 'jean' ? 'Cerca pausada por você' : 'Cerca pausada') + as(a.cerca_desde)
    : a.cerca === 'ligada' ? 'Cerca ligada' + as(a.cerca_desde) + (NUM(emp.frentes_ativas) ? ' · ' + conta(emp.frentes_ativas, 'ativa', 'ativas') : '') : null;
  li([a.parar_tudo === true ? 'Parar tudo ligado: nada sai até você retomar' : null, cerca, ...atencao],
    a.parar_tudo === true || atencao.some(Boolean) ? 'atencao' : '');
  if (a.cerca !== 'ligada') { el.innerHTML = linhas.join('') || '<li class="falta">—</li>'; return; }
  // Linha 2: o plano da Diretora, as sondagens e, sem plano valendo, o que vem depois.
  const p = a.plano && typeof a.plano === 'object' ? a.plano : null, nP = p && NUM(p.numero) ? int(p.numero) : null;
  const N = nP == null ? 'Plano' : `Plano ${nP}`;
  const PLANO = {
    pedido: () => p.caminho === 'batch'
      ? `${N} pedido à Diretora${as(p.pedido_em)} · no lote da Anthropic (de minutos a 1 h)`
      : `${N} pedido à Diretora${as(p.pedido_em)}: ela está escrevendo`,
    proposta: () => `${N} pronto${as(p.feito_em)}, espera seu “pode” ou veto`,
    valendo: () => `${N} valendo` + (q(p.decidido_em || p.feito_em) ? ' desde ' + q(p.decidido_em || p.feito_em) : ''),
    vetado: () => `${N} vetado${as(p.decidido_em)}: a Diretora refaz na próxima rodada`,
    recusado: () => `${N} recusado${as(p.feito_em)} (fora da cerca): a Diretora refaz na próxima rodada`,
    falhou: () => `${N} sem resposta boa: a Diretora tenta de novo mais tarde`,
    substituido: () => `${N} substituído`
  };
  const plano = !p ? 'Plano: a Diretora recebe o pedido na próxima rodada (de hora em hora)' : daLista(PLANO, p.estado)?.() || null;
  const sond = NUM(a.sondagens_pedidas) && a.sondagens_pedidas > 0
    ? `${a.sondagens_pedidas === 1 ? '1 sondagem pedida' : int(a.sondagens_pedidas) + ' sondagens pedidas'}${as(a.sondagem_pedida_em)}` : null;
  const valendo = NUM(a.plano_valendo);
  li([plano, sond], p?.estado === 'proposta' ? 'atencao' : '');
  // Linha 3: sem plano valendo, o que vem depois.
  if (!valendo) li(['Depois: a pesquisa (a cada 15 min) e o 1º lote de abordagens' + ate], 'depois');
  // Linha 3: o trabalho do dia (com um plano valendo; o primeiro que vale, na ordem da seção 3.4 do fluxo).
  if (valendo) {
    const VERBA = {ia_dia: 'Teto da IA do dia atingido: tudo parado até a meia-noite', ia_mes: 'Teto da IA do mês atingido: tudo parado até o mês virar ou o teto mudar',
      cerca_dia: 'Teto do dia da empresa atingido: o trabalho volta amanhã', cerca_mes: 'Verba do mês da empresa no fim: o trabalho para até o mês virar ou a verba mudar'};
    const fila = int(a.na_fila) || 0, saiu = int(a.saidas_hoje) || 0, aprovar = NUM(esp.lotes) && esp.lotes > 0;
    if (daLista(VERBA, a.verba)) li([daLista(VERBA, a.verba)], 'atencao');
    else if (a.janela === 'fora') li(['Fora do horário da cerca: ' + (horaCurta(a.janela_volta) ? 'volta às ' + horaCurta(a.janela_volta) : 'volta no próximo dia dela')]);
    else if (fila > 0 || saiu > 0) li([`Abordagens: ${saiu} ${saiu === 1 ? 'saiu' : 'saíram'} hoje${saiu && q(a.ultima_saida_em) ? ' (a última às ' + q(a.ultima_saida_em) + ')' : ''}, ${fila} na fila${ate}`]);
    else if (NUM(a.lotes_do_dia) && a.lotes_do_dia > 0) li([`Lote do dia montado${as(a.lote_do_dia_em)}, com ${conta(a.lote_contatos, 'mensagem', 'mensagens') || '— mensagens'}`, aprovar ? 'esperando a sua aprovação' : null], aprovar ? 'atencao' : '');
    else if (NUM(a.pesquisas_no_lote) && a.pesquisas_no_lote > 0) li([`Pesquisa das empresas no lote da Anthropic${q(a.pesquisa_enviada_em) ? ' desde ' + q(a.pesquisa_enviada_em) : ''}`, 'esperando as fichas']);
    else if (q(a.pesquisa_lida_em)) li([`Fichas lidas às ${q(a.pesquisa_lida_em)}`, 'o lote do dia sai na próxima rodada (a cada 15 min)']);
    else if (q(a.pesquisa_pedida_em)) li([`Pesquisa das empresas pedida às ${q(a.pesquisa_pedida_em)}`]);
    else li(['Próximo: a pesquisa (a cada 15 min) e o 1º lote de abordagens' + ate]);
  }
  el.innerHTML = linhas.join('');
};

// ---------- os gráficos (SVG desenhado no tamanho real) ----------
const tvH = () => tv.clientHeight || 1080;
const desenhos = [];
const fig = (id, f) => desenhos.push(() => { const el = $(id); if (!el) return; const W = el.clientWidth, H = el.clientHeight; if (W && H) el.innerHTML = f(W, H, tvH() * 22 / 1080); });
const mono = () => css('--mono').replace(/"/g, "'");
const vazio = (W, H, fs, t) => `<svg viewBox="0 0 ${W} ${H}"><text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="${css('--texto-2')}" font-size="${fs}">${esc(t)}</text></svg>`;
[0, 1].forEach(k => fig('g-dias-' + k, (W, H, fs) => {
  const cod = Object.keys(MARCAS)[k], g = (Array.isArray(numeros.marcas) ? numeros.marcas : []).find(x => x?.marca === cod) || {};
  const dias = Array.isArray(g.abordados_30_dias) && g.abordados_30_dias.length === 30 && g.abordados_30_dias.every(NUM) ? g.abordados_30_dias : null;
  if (!dias) return vazio(W, H, fs, '—');
  const hoje = NUM(g.abordados_hoje) ? int(g.abordados_hoje) : '—', d = diferenca(g.abordados_hoje, g.abordados_ontem);
  const f4 = fs * 28 / 22, b = fs * 1.6, w = (W - f4 * 3.4) / 30, topo = Math.max(5, Math.ceil(Math.max(...dias) / 5) * 5);
  const y = v => (H - b) * (1 - v / topo);
  return `<svg viewBox="0 0 ${W} ${H}">
   ${dias.map((v, i) => `<rect x="${i * w + 1.5}" y="${y(v)}" width="${Math.max(1, w - 3)}" height="${Math.max(1, H - b - y(v))}" rx="1.5" fill="${i === 29 ? css('--texto') : css('--neutro-2')}"/>`).join('')}
   <text x="${W}" y="${H - b - fs * 1.4}" text-anchor="end" fill="${css('--texto')}" font-size="${f4}" font-weight="600">${hoje}<tspan font-size="${fs}" fill="${css('--texto-2')}" font-family="${mono()}" dx="${fs * .4}">${esc(d)}</tspan></text>
   <text x="${W}" y="${H - b - fs * .1}" text-anchor="end" fill="${css('--texto-2')}" font-size="${fs}">hoje</text>
   <text x="0" y="${H - fs * .3}" fill="${css('--texto-2')}" font-size="${fs}">${esc(MARCAS[cod].abordados)} por dia</text>
   <line x1="0" x2="${30 * w}" y1="${H - b}" y2="${H - b}" stroke="${css('--neutro')}"/></svg>`;
}));
fig('g-horas', (W, H, fs) => {
  const papeis = numeros.empresa?.papeis || {};
  const ok = PAPEIS.every(p => Array.isArray(papeis[p]?.por_hora) && papeis[p].por_hora.length === 24 && papeis[p].por_hora.every(NUM));
  if (!ok || horaAgora == null) return vazio(W, H, fs, '—');
  // das 8h (ou da primeira hora com passo, se antes) até a hora de agora
  let ini = 8; for (let h = 0; h < 8; h++) if (PAPEIS.some(p => papeis[p].por_hora[h] > 0)) { ini = h; break; }
  const fim = Math.max(ini, horaAgora), HORAS = Array.from({length: fim - ini + 1}, (_, i) => ini + i);
  const tot = HORAS.map(h => PAPEIS.reduce((s, p) => s + papeis[p].por_hora[h], 0)), topo = Math.max(10, Math.ceil(Math.max(...tot) / 10) * 10);
  const b = fs * 1.4, w = W / Math.max(8, HORAS.length), m = fs * 1.3, y = v => m + (H - b - m) * (1 - v / topo);
  // os rótulos das horas: cada um com a largura de "23h" na monoespaçada (0,62 da letra por caractere) e um respiro de
  // meia letra; o passo pula horas até caber, e o rótulo que sairia do gráfico entra para dentro, sem encostar no vizinho
  const lr = fs * .62 * 3, folga = fs * .6, passo = Math.max(1, Math.ceil(HORAS.length / 6), Math.ceil((lr + folga) / w));
  const rotulos = []; HORAS.forEach((h, i) => { if (i % passo) return; const x = Math.min(W - lr / 2, Math.max(lr / 2, i * w + w / 2));
    if (!rotulos.length || x - rotulos[rotulos.length - 1].x >= lr + folga) rotulos.push({h, x}); });
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  HORAS.forEach((h, i) => { let acum = 0; PAPEIS.forEach(p => { const v = papeis[p].por_hora[h]; if (!v) return; const y0 = y(acum + v), alt = y(acum) - y0 - 2; acum += v;
    s += `<rect x="${i * w + w * .18}" y="${y0}" width="${w * .64}" height="${Math.max(1, alt)}" rx="2" fill="${css('--' + p)}"/>`; });
  });
  rotulos.forEach(({h, x}) => { s += `<text x="${x}" y="${H - fs * .25}" text-anchor="middle" fill="${css('--texto-2')}" font-size="${fs}" font-family="${mono()}">${h}h</text>`; });
  const u = HORAS.length - 1;
  return s + `<text x="${u * w + w / 2}" y="${y(tot[u]) - fs * .3}" text-anchor="middle" fill="${css('--texto')}" font-size="${fs}" font-weight="600">${tot[u]}</text></svg>`;
});
fig('g-verba', (W, H, fs) => {
  const v = numeros.verba || {}, dias = Array.isArray(v.por_dia) && v.por_dia.length && v.por_dia.every(NUM) ? v.por_dia : null, VERBA = int(v.verba_mes);
  if (!dias || !VERBA || typeof numeros.em !== 'string') return vazio(W, H, fs, '—');
  const ano = +numeros.em.slice(0, 4), mes = +numeros.em.slice(5, 7), DIAS_MES = new Date(ano, mes, 0).getDate();
  let acum = 0; const GASTO = dias.map(d => (acum += d));
  // o gasto do mês (o número do bloco) manda no fim da linha: o de cada dia vem em reais inteiros
  const gasto = NUM(v.gasto_mes) ? Math.max(v.gasto_mes, GASTO[GASTO.length - 1]) : GASTO[GASTO.length - 1];
  GASTO[GASTO.length - 1] = gasto;
  const proj = gasto / GASTO.length * DIAS_MES, alto = Math.max(VERBA, gasto, proj);
  const b = fs * 1.4, t = fs * 1.5, x = d => W * (d / DIAS_MES), y = val => t + (H - b - t) * (1 - val / alto);
  const pts = GASTO.map((val, i) => `${x(i + 1)},${y(val)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}">
   <line x1="0" x2="${W}" y1="${y(VERBA)}" y2="${y(VERBA)}" stroke="${css('--texto-2')}" stroke-dasharray="6 6"/>
   <text x="0" y="${y(VERBA) - fs * .45}" fill="${css('--texto-2')}" font-size="${fs}">a verba, R$ ${VERBA}</text>
   <line x1="${x(GASTO.length)}" y1="${y(gasto)}" x2="${x(DIAS_MES)}" y2="${y(proj)}" stroke="${css('--verba')}" stroke-width="2" stroke-dasharray="3 6"/>
   <polygon points="${x(0)},${y(0)} ${pts} ${x(GASTO.length)},${y(0)}" fill="${css('--verba')}" opacity=".35"/>
   <polyline points="${x(0)},${y(0)} ${pts}" fill="none" stroke="${css('--verba')}" stroke-width="2.5"/>
   <line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="${css('--neutro')}"/>
   <text x="0" y="${H - fs * .3}" fill="${css('--texto-2')}" font-size="${fs}" font-family="${mono()}">1º</text><text x="${W}" y="${H - fs * .3}" text-anchor="end" fill="${css('--texto')}" font-size="${fs}">no ritmo, R$ ${Math.round(proj)} no dia ${DIAS_MES}</text></svg>`;
});
const spark = () => {
  const el = $('spark'), W = el.clientWidth || 100, H = el.clientHeight || 20, l = numeros.empresa?.passos_5_minutos;
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (!Array.isArray(l) || l.length !== 12 || !l.every(NUM)) { el.innerHTML = ''; return; }
  const t = Math.max(1, ...l) * 1.1;
  el.innerHTML = `<polyline fill="none" stroke="${css('--texto-2')}" stroke-width="2" points="${l.map((v, i) => `${i / 11 * W},${H - v / t * H}`).join(' ')}"/>`;
};
const marca = () => { $('marca').innerHTML = PAPEIS.slice().reverse().map(p => `<span><i data-papel="${p}"></i>${esc(NOMES[p])}</span>`).join('');
  $('marca').querySelectorAll('i').forEach(i => { i.style.background = css('--' + i.dataset.papel); }); };
const redesenha = () => { desenhos.forEach(d => d()); spark(); };
new ResizeObserver(redesenha).observe(tv);
let reduzido = new URLSearchParams(location.search).has('reduzido');
const semMovimento = () => reduzido || movimentoReduzido();
if (reduzido) tv.classList.add('reduzido');

// ---------- a cena 3D (o desenho do protótipo 5; os papéis, as passagens e os passos vêm da leitura) ----------
const cena = (() => {
  const caixa = $('cena'), tela = $('tela'), rotulos = $('rotulos');
  const nada = {atualizar() {}};
  if (!window.THREE) { $('semdesenho').style.display = 'grid'; return nada; }
  let render;
  try { render = new THREE.WebGLRenderer({canvas: tela, antialias: true, alpha: true}); } catch (e) { render = null; }
  if (!render) { $('semdesenho').style.display = 'grid'; return nada; }
  let semente = 20261206;
  const rnd = () => (semente = semente * 16807 % 2147483647) / 2147483647; // só para o desenho (a poeira), nunca para um número
  const NOS = [
    {id: 'diretora', p: [-8.5, 0, -3]}, {id: 'supervisora', p: [-3, 0, -8]}, {id: 'pesquisadora', p: [4, 0, -8]},
    {id: 'maria', p: [8.5, 0, 0]}, {id: 'revisora', p: [3.5, 0, 7.5]}, {id: 'analista', p: [-5, 0, 6.5]},
    {id: 'jean', p: [-16, 0, 1], fora: true}, {id: 'internet', p: [6, 0, -15.5], fora: true},
    {id: 'contatos', p: [16.5, 0, 4], fora: true}, {id: 'n8n', p: [0, 0, 0], fora: true}
  ];
  const porId = Object.fromEntries(NOS.map(n => [n.id, n]));
  NOS.forEach(n => { n.nome = NOMES[n.id]; n.cor = n.fora ? '#c9d2e0' : css('--' + n.id); n.hoje = null; n.tipo = 'esperando'; n.faz = ''; n.ate = 0; n.fazAte = 0; });
  render.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  render.outputEncoding = THREE.sRGBEncoding; render.toneMapping = THREE.ACESFilmicToneMapping; render.toneMappingExposure = .9;
  const lin = c => new THREE.Color(c).convertSRGBToLinear();
  const mundo = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 200), grupo = new THREE.Group();
  mundo.add(grupo);
  const CAM = {y: 27, z: 30, alvo: new THREE.Vector3(0, -1.5, -1)}; cam.position.set(0, CAM.y, CAM.z);
  mundo.fog = new THREE.Fog(lin(css('--painel-solido')), 34, 66);
  mundo.add(new THREE.HemisphereLight(lin('#d7e0ee'), lin('#05070b'), .55));
  const sol = new THREE.DirectionalLight(0xffffff, .95); sol.position.set(-10, 22, 14); mundo.add(sol);
  const contorno = new THREE.DirectionalLight(lin('#a9bde0'), .8); contorno.position.set(6, 8, -22); mundo.add(contorno); cam.lookAt(CAM.alvo);
  const textura = paradas => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    paradas.forEach(([k, cor]) => r.addColorStop(k, cor)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const brilho = textura([[0, 'rgba(255,255,255,1)'], [.22, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]);
  const nevoa = textura([[0, 'rgba(255,255,255,.55)'], [.4, 'rgba(255,255,255,.16)'], [1, 'rgba(255,255,255,0)']]);
  const sombra = textura([[0, 'rgba(0,0,0,.75)'], [.45, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]);
  const sprite = (cor, tam, op, mapa = brilho) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: mapa, color: lin(cor), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending})); s.scale.set(tam, tam, 1); return s; };
  const aura = (cor, forca) => new THREE.ShaderMaterial({uniforms: {cor: {value: lin(cor)}, forca: {value: forca}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 cor; uniform float forca; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(cor * f * forca, f * forca); }'});
  const disco = new THREE.Mesh(new THREE.CircleGeometry(23, 96), new THREE.MeshBasicMaterial({map: textura([[0, 'rgba(160,180,215,.10)'], [.7, 'rgba(160,180,215,.035)'], [1, 'rgba(160,180,215,0)']]), transparent: true, depthWrite: false}));
  disco.rotation.x = -Math.PI / 2; disco.position.y = -1.62; grupo.add(disco);
  [6.5, 11, 18].forEach(r => { const o = new THREE.Mesh(new THREE.RingGeometry(r - .03, r + .03, 160), new THREE.MeshBasicMaterial({color: lin('#7d8fae'), transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false}));
    o.rotation.x = -Math.PI / 2; o.position.y = -1.61; grupo.add(o); });
  const regua = (() => { const pts = []; for (let i = 0; i < 180; i++) { const a = i / 180 * Math.PI * 2, l = i % 15 === 0 ? .9 : i % 5 === 0 ? .5 : .25;
      pts.push(new THREE.Vector3(Math.cos(a) * 20.4, 0, Math.sin(a) * 20.4), new THREE.Vector3(Math.cos(a) * (20.4 + l), 0, Math.sin(a) * (20.4 + l))); }
    const m = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: lin('#8ea3c6'), transparent: true, opacity: .22, depthWrite: false}));
    m.position.y = -1.6; mundo.add(m); return m; })();
  const varre = new THREE.Mesh(new THREE.RingGeometry(1.2, 20.2, 64, 1, 0, .55), new THREE.MeshBasicMaterial({color: lin('#9fb4d8'), transparent: true, opacity: .035, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending}));
  varre.rotation.x = -Math.PI / 2; varre.position.y = -1.59; mundo.add(varre);
  const POEIRA = 220, poeira = new THREE.BufferGeometry(), pos = new Float32Array(POEIRA * 3), vel = new Float32Array(POEIRA);
  for (let i = 0; i < POEIRA; i++) { const a = rnd() * Math.PI * 2, r = 3 + Math.sqrt(rnd()) * 21; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = -1.5 + rnd() * 10; pos[i * 3 + 2] = Math.sin(a) * r; vel[i] = .12 + rnd() * .25; }
  poeira.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nuvem = new THREE.Points(poeira, new THREE.PointsMaterial({map: brilho, color: lin('#a9bde0'), size: .32, sizeAttenuation: true, transparent: true, opacity: .42, depthWrite: false, blending: THREE.AdditiveBlending}));
  mundo.add(nuvem);
  // O tamanho da esfera segue os passos de hoje do papel (devagar, sem salto); sem número, o tamanho de partida.
  const raioDe = n => n.fora ? .75 : Math.min(2.4, .7 + Math.sqrt(Math.max(0, n.hoje || 0)) * .11);
  NOS.forEach((n, i) => {
    const v = new THREE.Vector3(...n.p).multiplyScalar(n.fora ? .84 : .77); n.v = v; n.raio = raioDe(n);
    const g = new THREE.Group(); g.position.copy(v); grupo.add(g); n.g = g; n.fase = i * 1.7;
    const corpo = new THREE.Group(); g.add(corpo); n.corpo = corpo;
    n.mat = new THREE.MeshStandardMaterial({color: lin(n.cor), roughness: .38, metalness: .12, emissive: lin(n.cor), emissiveIntensity: n.fora ? .02 : .08, transparent: !!n.fora, opacity: n.fora ? .55 : 1});
    corpo.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), n.mat));
    if (!n.fora) corpo.add(new THREE.Mesh(new THREE.SphereGeometry(1.22, 48, 32), aura(n.cor, .9)));
    n.halo = sprite(n.cor, 2.6, n.fora ? .1 : .2); corpo.add(n.halo);
    n.halo2 = sprite(n.cor, 6, n.fora ? .03 : .07, nevoa); corpo.add(n.halo2);
    const so = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({map: sombra, transparent: true, depthWrite: false, opacity: n.fora ? .35 : .6}));
    so.rotation.x = -Math.PI / 2; so.position.y = -1.6; g.add(so); n.sombra = so;
    const anel = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.56, 64), new THREE.MeshBasicMaterial({color: lin(n.cor), transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false}));
    anel.rotation.x = -Math.PI / 2; anel.position.y = -1.54; g.add(anel); n.anel = anel;
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.6, 8), new THREE.MeshBasicMaterial({color: lin(n.cor), transparent: true, opacity: .2})); haste.position.y = -.8; g.add(haste);
    const d = document.createElement('div'); d.className = 'rot' + (n.fora ? ' fora' : ''); if (!n.fora) d.style.setProperty('--cor', n.cor); rotulos.appendChild(d); n.el = d;
  });
  const escala = n => { n.corpo.scale.setScalar(n.raio); n.sombra.scale.setScalar(n.raio); n.anel.scale.setScalar(n.raio); };
  NOS.forEach(escala);
  // As ligações: criadas quando a primeira passagem entre os dois nós aparece (o total de hoje ou uma passagem nova).
  const curvas = {}, fluxo = {};
  const ligacao = chave => {
    if (curvas[chave]) return curvas[chave];
    const [a, b] = chave.split('>'); if (!porId[a] || !porId[b] || a === b) return null;
    const A = porId[a].v, B = porId[b].v, meio = A.clone().add(B).multiplyScalar(.5), lado = new THREE.Vector3(B.z - A.z, 0, A.x - B.x).normalize().multiplyScalar(1.4);
    meio.add(lado); meio.y += 2.2 + A.distanceTo(B) * .08; const c = new THREE.QuadraticBezierCurve3(A, meio, B);
    const linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(48)), new THREE.LineBasicMaterial({color: lin(porId[a].cor), transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false}));
    grupo.add(linha); return (curvas[chave] = {c, linha, aceso: 0});
  };
  const ondas = [];
  const onda = (n, cor) => { if (semMovimento()) return; const m = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 72), new THREE.MeshBasicMaterial({color: lin(cor), transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending}));
    m.rotation.x = -Math.PI / 2; m.position.y = -1.53; n.g.add(m); ondas.push({m, n, t: 0}); };
  const voando = [];
  const pool = Array.from({length: 10}, () => { const miolo = sprite('#ffffff', .45, .9), cab = sprite('#ffffff', 1.5, .85), rastro = [0, 1, 2, 3, 4, 5].map(k => sprite('#ffffff', .9 - k * .12, .42 - k * .065));
    [miolo, cab, ...rastro].forEach(s => { s.visible = false; grupo.add(s); }); return {miolo, cab, rastro, uso: false}; });
  const passar = chave => { const cv = ligacao(chave); if (!cv) return; const [a] = chave.split('>'); porId[a].ate = performance.now() + 2600; porId[a].saiu = 1;
    if (semMovimento()) { cv.linha.material.opacity = .9; voando.push({chave, t: 0, dur: 1.2, parada: true}); return; }
    const par = pool.find(x => !x.uso); if (!par) return; par.uso = true; const cor = lin(porId[a].cor);
    par.cab.material.color.copy(cor); par.rastro.forEach(s => s.material.color.copy(cor)); [par.miolo, par.cab, ...par.rastro].forEach(s => s.visible = true);
    voando.push({chave, t: 0, dur: 1.3 + cv.c.getLength() * .045, par, miolo: par.miolo, cab: par.cab, rastro: par.rastro}); };
  const chegou = chave => { const [a, b] = chave.split('>'), n = porId[b]; n.ate = performance.now() + 2600; onda(n, porId[a].cor); n.saiu = Math.max(n.saiu || 0, .7); };
  // As passagens dos últimos 15 segundos tocam com 15 segundos de atraso, no mesmo ritmo em que aconteceram; a mesma
  // passagem, lida de novo na volta seguinte, não toca duas vezes.
  const fila = [], vistas = new Map();
  const NOS_OK = new Set(Object.keys(porId));
  const receber = passagens => {
    const agora = performance.now(), seg = Math.round(Date.now() / 1000);
    (Array.isArray(passagens) ? passagens : []).forEach(p => {
      if (!p || !NOS_OK.has(p.de) || !NOS_OK.has(p.para) || !NUM(p.segundos) || p.segundos < 0 || p.segundos > 15) return;
      const quando = seg - Math.round(p.segundos), chave = p.de + '>' + p.para + '>' + (typeof p.operacao === 'string' ? p.operacao : '');
      if ([-1, 0, 1].some(d => vistas.has(chave + '@' + (quando + d)))) return;
      vistas.set(chave + '@' + quando, seg);
      const vezes = Math.min(3, Math.max(1, int(p.quantas) || 1));
      for (let k = 0; k < vezes; k++) fila.push({quando: agora + (15 - p.segundos) * 1000 + k * 220, c: p.de + '>' + p.para});
    });
    for (const [k, s] of vistas) if (seg - s > 60) vistas.delete(k);
    fila.sort((x, y) => x.quando - y.quando);
  };
  const atualizar = emp => {
    const papeis = emp.papeis && typeof emp.papeis === 'object' ? emp.papeis : {};
    const agora = performance.now();
    PAPEIS.forEach(id => { const n = porId[id], p = papeis[id] || {};
      n.hoje = NUM(p.passos) ? int(p.passos) : null;
      const tipo = typeof p.agora === 'string' && (daLista(FAZ, p.agora) || p.agora === 'esperando') ? p.agora : null;
      if (tipo && tipo !== 'esperando') { n.faz = daLista(FAZ, tipo); n.fazAte = Infinity; n.ate = Math.max(n.ate, agora + 2600); }
      else if (n.fazAte === Infinity) n.fazAte = agora + 5000; // o que fazia fica 5 s depois de parar (DEC-295)
      n.tipo = tipo || 'esperando'; });
    (Array.isArray(emp.ligacoes_hoje) ? emp.ligacoes_hoje : []).forEach(l => { if (NOS_OK.has(l?.de) && NOS_OK.has(l?.para) && NUM(l.quantas)) { const k = l.de + '>' + l.para; if (ligacao(k)) fluxo[k] = l.quantas; } });
    receber(emp.passagens);
  };
  const textoRot = n => n.fora ? `<b>${esc(n.nome)}</b>`
    : `<b>${esc(n.nome)}<em>${n.hoje == null ? '—' : n.hoje}</em></b>` + (n.faz && n.fazAte > performance.now() && !tv.classList.contains('semrede') ? `<span>${esc(n.faz)}</span>` : '');
  const NS = 'http://www.w3.org/2000/svg', guias = document.createElementNS(NS, 'svg'); guias.setAttribute('class', 'guias'); rotulos.prepend(guias);
  NOS.forEach(n => { const l = document.createElementNS(NS, 'polyline'); l.setAttribute('fill', 'none'); l.setAttribute('stroke', n.cor); l.setAttribute('stroke-width', '1'); l.setAttribute('stroke-opacity', n.fora ? '.5' : '.75'); guias.appendChild(l); n.guia = l; });
  const tam = () => { const W = tela.clientWidth, H = tela.clientHeight; if (!W || !H) return; render.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
  new ResizeObserver(tam).observe(tela); tam();
  let antes = performance.now(), giro = 0.1, rotuloTick = -1e9;
  const p = new THREE.Vector3(), q = new THREE.Vector3(); let layoutTick = 0, ultimoQuadro = 0;
  const sobre = (a, b, f = 0) => a.x - f < b.x + b.w && b.x - f < a.x + a.w && a.y - f < b.y + b.h && b.y - f < a.y + a.h;
  // Os rótulos em duas faixas nas bordas da cena, ligados à esfera por uma linha fina (protótipo 5, a mesma conta).
  const rotulosNoLugar = agora => {
    const W = tela.clientWidth, H = tela.clientHeight, u = 8 * (tvH() / 1080), cab = caixa.querySelector('.cab');
    const TOPO = cab.offsetTop + cab.offsetHeight + u, BASE = H - 3 * u, M = 4 * u;
    NOS.forEach(n => { if (n.medir || !n.w) { n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; n.linha1 = n.fora ? n.h : n.el.firstChild.offsetTop + n.el.firstChild.offsetHeight; n.hc = n.fora ? n.h : n.linha1 + .5 * u + 1; n.medir = false; } });
    const dir = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    NOS.forEach(n => { n.g.getWorldPosition(p); q.copy(p).addScaledVector(dir, n.raio * 1.25); p.project(cam); q.project(cam);
      n.cx = (p.x + 1) / 2 * W; n.cy = (1 - p.y) / 2 * H; n.r = Math.max(8, Math.abs((q.x + 1) / 2 * W - n.cx)); n.bola = {x: n.cx - n.r, y: n.cy - n.r, w: n.r * 2, h: n.r * 2}; });
    const dt = Math.min(.5, (agora - (ultimoQuadro || agora)) / 1000); ultimoQuadro = agora;
    const papeis = NOS.filter(n => !n.fora), fora = NOS.filter(n => n.fora), bolas = NOS.map(n => n.bola);
    const LW = Math.max(...papeis.map(n => n.w)), faixaE = {x: 0, y: 0, w: M + LW + 2 * u, h: H}, faixaD = {x: W - M - LW - 2 * u, y: 0, w: M + LW + 2 * u, h: H};
    if (!papeis.every(n => n.lado)) papeis.slice().sort((a, b) => a.cx - b.cx).forEach((n, i) => n.lado = i < 3 ? 'esq' : 'dir');
    papeis.forEach(n => n.trocou = false);
    for (let volta = 0; volta < 3; volta++) { const E = papeis.filter(n => n.lado === 'esq'), D = papeis.filter(n => n.lado === 'dir');
      const e = E.reduce((a, b) => a.cx > b.cx ? a : b), d = D.reduce((a, b) => a.cx < b.cx ? a : b); if (d.cx < e.cx - 5 * u) { e.lado = 'dir'; d.lado = 'esq'; e.trocou = d.trocou = true; } else break; }
    const postosFora = [];
    fora.forEach(n => { const w = n.w, h = n.h;
      const lugares = [0, 2, 4, 6, 8, 10].flatMap(e => { const g = n.r + u + e * u; return [[n.cx - w / 2, n.cy + g], [n.cx - w / 2, n.cy - g - h], [n.cx + g, n.cy - h / 2], [n.cx - g - w, n.cy - h / 2], [n.cx + g * .7, n.cy + g * .7], [n.cx - g * .7 - w, n.cy + g * .7], [n.cx + g * .7, n.cy - g * .7 - h], [n.cx - g * .7 - w, n.cy - g * .7 - h]]; })
        .map(([x, y], i) => ({x, y, w, h, longe: i >= 24})).filter(c => c.x >= u && c.x + w <= W - u && c.y >= TOPO && c.y + h <= H - u);
      if (!lugares.length) { n.caixa = {x: n.cx - w / 2, y: n.cy + n.r + u, w, h}; n.oculto = true; return; }
      const entra = (c, b) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, d = Math.hypot(cx - Math.max(c.x, Math.min(cx, c.x + c.w)), cy - Math.max(c.y, Math.min(cy, c.y + c.h))); return Math.max(0, b.w / 2 + u / 2 - d); };
      const cruza = c => { const px = Math.max(c.x, Math.min(n.cx, c.x + c.w)), py = Math.max(c.y, Math.min(n.cy, c.y + c.h)), vx = n.cx - px, vy = n.cy - py, L2 = vx * vx + vy * vy || 1;
        if (Math.sqrt(L2) - n.r <= 2 * u) return false;
        return NOS.some(o => { if (o === n) return false; const t = Math.max(0, Math.min(1, ((o.cx - px) * vx + (o.cy - py) * vy) / L2)); return Math.hypot(o.cx - px - vx * t, o.cy - py - vy * t) < o.r + u / 2; }); };
      const custo = c => bolas.reduce((s, b) => s + entra(c, b) * 1e5, 0) + (cruza(c) ? 5e4 : 0) + postosFora.reduce((s, b) => s + (sobre(c, b, u) ? 1e6 : 0), 0)
        + (sobre(c, faixaE) ? (faixaE.x + faixaE.w - c.x) * 50 : 0) + (sobre(c, faixaD) ? (c.x + w - faixaD.x) * 50 : 0) + Math.hypot(c.x + w / 2 - n.cx, c.y + h / 2 - n.cy);
      let k = Math.min(n.lugar || 0, lugares.length - 1), melhor = custo(lugares[k]) - 40; lugares.forEach((c, i) => { const v = custo(c); if (v < melhor) { melhor = v; k = i; } }); n.lugar = k; n.caixa = lugares[k]; postosFora.push(lugares[k]);
      n.oculto = bolas.some(b => entra(lugares[k], b) > 0) || cruza(lugares[k]); });
    const G = 2 * u;
    ['esq', 'dir'].forEach(lado => { const faixa = lado === 'esq' ? faixaE : faixaD;
      const L = papeis.filter(n => n.lado === lado); L.forEach(n => { const alvo = n.cy - n.linha1 / 2; n.ay = n.ay == null || n.trocou || semMovimento() ? alvo : n.ay + (alvo - n.ay) * Math.min(1, dt / .5); });
      L.sort((a, b) => a.ay - b.ay);
      const empilhar = (obst, curto = false) => { obst = obst.filter(b => sobre(b, faixa, u)).sort((a, b) => a.y - b.y);
        const trechos = []; let ini = TOPO; obst.forEach(o => { if (o.y - u > ini) trechos.push([ini, o.y - u]); ini = Math.max(ini, o.y + o.h + u); }); if (BASE > ini) trechos.push([ini, BASE]);
        let melhor = null;
        const hh = n => curto ? n.hc : n.h;
        const arruma = (grupoR, [a, b]) => { const alt = grupoR.reduce((s, n) => s + hh(n), 0) + G * (grupoR.length - 1); if (alt > b - a) return null;
          const ys = []; let y0 = a; grupoR.forEach(n => { const y = Math.max(n.ay, y0); ys.push(y); y0 = y + hh(n) + G; });
          let y1 = b; for (let k = grupoR.length - 1; k >= 0; k--) { if (ys[k] + hh(grupoR[k]) > y1) ys[k] = y1 - hh(grupoR[k]); y1 = ys[k] - G; } return ys; };
        const tenta = (k, t, escolha) => { if (k === L.length) { let custo = 0; const ys = [];
            for (let i = 0; i < trechos.length; i++) { const grupoR = L.filter((n, j) => escolha[j] === i); if (!grupoR.length) continue; const r = arruma(grupoR, trechos[i]); if (!r) return;
              grupoR.forEach((n, j) => { ys[L.indexOf(n)] = r[j]; custo += Math.abs(r[j] - n.ay); }); }
            if (!melhor || custo < melhor.custo) melhor = {custo, ys}; return; }
          for (let i = t; i < trechos.length; i++) tenta(k + 1, i, [...escolha, i]); };
        tenta(0, 0, []); if (!melhor) return false; L.forEach((n, j) => { n.y = melhor.ys[j]; n.curto = curto; }); return true; };
      const obst = [...fora.map(n => n.bola), ...postosFora], bolasFora = fora.map(n => n.bola);
      if (!empilhar(obst) && !empilhar(bolasFora) && !empilhar(obst, true) && !empilhar(bolasFora, true) && !empilhar([], true)) L.forEach(n => { n.y = n.ay; n.curto = true; });
      L.forEach(n => { n.y = Math.max(TOPO, n.y); n.x = lado === 'esq' ? M : W - M - n.w; n.caixa = {x: n.x, y: n.y, w: n.w, h: n.curto ? n.hc : n.h}; }); });
    fora.forEach(n => { if (!papeis.some(m => sobre(m.caixa, n.caixa, u))) return; const w = n.w, h = n.h, g = n.r + u;
      const ocupado = [...bolas, ...papeis.map(m => m.caixa), ...fora.filter(m => m !== n).map(m => m.caixa)];
      const lugares = [1, 1.6, 2.3].flatMap(f => { const gg = g * f; return [[n.cx - w / 2, n.cy + gg], [n.cx - w / 2, n.cy - gg - h], [n.cx + gg, n.cy - h / 2], [n.cx - gg - w, n.cy - h / 2]]; })
        .map(([x, y]) => ({x: Math.max(u, Math.min(W - w - u, x)), y: Math.max(TOPO, Math.min(H - h - u, y)), w, h}));
      const livre = lugares.find(c => !ocupado.some(b => sobre(c, b, u / 2))); if (livre) { n.caixa = livre; n.oculto = false; } else n.oculto = true; });
    NOS.forEach(n => { const c = n.caixa; if (n.fora) n.el.style.opacity = n.oculto ? 0 : ''; else { n.el.className = 'rot ' + n.lado + (n.curto ? ' curto' : ''); if (n.trocou && !semMovimento()) { n.el.style.opacity = 0; n.volta = agora + 250; } else if (n.volta && agora >= n.volta) { n.el.style.opacity = ''; n.volta = 0; } }
      n.el.style.left = c.x + 'px'; n.el.style.top = c.y + 'px'; });
    papeis.forEach(n => { const ax = n.lado === 'esq' ? n.caixa.x + n.caixa.w : n.caixa.x, ay = n.caixa.y + n.linha1 / 2;
      const ang = Math.atan2(ay - n.cy, ax - n.cx), tx = n.cx + Math.cos(ang) * n.r, ty = n.cy + Math.sin(ang) * n.r; const pts = [[ax, ay], [tx, ty]];
      for (let volta = 0; volta < 3; volta++) { let pior = null;
        for (let k = 0; k < pts.length - 1 && !pior; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], vx = x1 - x0, vy = y1 - y0, L2 = vx * vx + vy * vy || 1;
          NOS.forEach(o => { if (o === n || pior) return; const t = ((o.cx - x0) * vx + (o.cy - y0) * vy) / L2; if (t <= 0 || t >= 1) return; const px = x0 + vx * t, py = y0 + vy * t, dd = Math.hypot(o.cx - px, o.cy - py), folga = o.r + 1.5 * u;
            if (dd < folga) { const nx = dd > .5 ? (px - o.cx) / dd : -vy / Math.sqrt(L2), ny = dd > .5 ? (py - o.cy) / dd : vx / Math.sqrt(L2); pior = {k, p: [o.cx + nx * folga, o.cy + ny * folga]}; } }); }
        if (!pior) break; pts.splice(pior.k + 1, 0, pior.p); }
      n.guiaPts = pts; n.guia.setAttribute('points', pts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ')); });
    fora.forEach(n => { const c = n.caixa, px = Math.max(c.x, Math.min(n.cx, c.x + c.w)), py = Math.max(c.y, Math.min(n.cy, c.y + c.h)), d = Math.hypot(px - n.cx, py - n.cy);
      if (n.oculto || d - n.r <= 2 * u) { n.guia.setAttribute('points', ''); n.guiaPts = null; return; }
      n.guiaPts = [[px, py], [n.cx + (px - n.cx) / d * n.r, n.cy + (py - n.cy) / d * n.r]]; n.guia.setAttribute('points', n.guiaPts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ')); });
    caixa.medida = NOS.map(n => ({nome: n.nome, fora: !!n.fora, bola: n.bola, rot: n.oculto ? null : n.caixa, guia: n.guiaPts || null})); // para o teste
  };
  const quadro = agora => {
    const dt = Math.min(.1, (agora - antes) / 1000); antes = agora;
    const vivo = tv.classList.contains('tela-painel') && !tv.classList.contains('semrede');
    if (vivo) while (fila.length && fila[0].quando <= agora) passar(fila.shift().c);
    else fila.length = 0;
    const parado = semMovimento();
    if (!parado) giro += dt * Math.PI * 2 / 120; // uma volta a cada 120 s
    grupo.rotation.y = giro; cam.position.y = CAM.y + (parado ? 0 : Math.sin(agora / 14300) * .8); cam.lookAt(CAM.alvo);
    regua.rotation.y = -giro * .5; varre.rotation.z = parado ? 0 : agora / 24000 * Math.PI * 2; varre.visible = !parado && vivo;
    if (!parado) { for (let i = 0; i < POEIRA; i++) { pos[i * 3 + 1] += vel[i] * dt; if (pos[i * 3 + 1] > 8.5) pos[i * 3 + 1] = -1.5; } poeira.attributes.position.needsUpdate = true; nuvem.rotation.y = giro * .35; }
    for (let i = voando.length - 1; i >= 0; i--) { const v = voando[i]; v.t += dt / v.dur; const cv = curvas[v.chave];
      if (v.parada) cv.linha.material.opacity = Math.max(.16, .9 - v.t * .74);
      else { const suave = t => { t = Math.max(0, Math.min(1, t)); return t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; };
        cv.c.getPoint(suave(v.t), v.cab.position); v.miolo.position.copy(v.cab.position); v.rastro.forEach((s, k) => cv.c.getPoint(suave(v.t - (k + 1) * .03), s.position)); cv.aceso = 1; }
      if (v.t >= 1) { chegou(v.chave); if (!v.parada) { [v.miolo, v.cab, ...v.rastro].forEach(s => s.visible = false); v.par.uso = false; } voando.splice(i, 1); } }
    Object.entries(curvas).forEach(([k, cv]) => { cv.aceso = Math.max(0, cv.aceso - dt * .8);
      if (!voando.some(v => v.parada && v.chave === k)) cv.linha.material.opacity = .1 + Math.min(.3, (fluxo[k] || 0) * .02) + .35 * cv.aceso; });
    for (let i = ondas.length - 1; i >= 0; i--) { const o = ondas[i]; o.t += dt / 1.4; const e = 1 - (1 - o.t) ** 3;
      o.m.scale.setScalar(o.n.raio * (1.3 + 2.4 * e)); o.m.material.opacity = .5 * (1 - o.t);
      if (o.t >= 1) { o.n.g.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); ondas.splice(i, 1); } }
    NOS.forEach(n => { const aceso = n.ate > agora, pulso = aceso && !parado ? 1 + .08 * Math.sin(agora / 260) : 1;
      const alvo = raioDe(n); n.raio += (alvo - n.raio) * Math.min(1, parado ? 1 : dt * 2); escala(n);
      n.corpo.position.y = parado ? 0 : Math.sin(agora / 2400 + n.fase) * .14;
      n.luz = (n.luz || 0) + ((aceso ? 1 : 0) - (n.luz || 0)) * Math.min(1, dt * 4);
      n.saiu = Math.max(0, (n.saiu || 0) - dt * 1.6);
      n.mat.emissiveIntensity = (n.fora ? .02 : .08) + .22 * n.luz + .35 * n.saiu;
      n.halo.scale.setScalar(2.6 * pulso * (1 + .2 * n.luz)); n.halo.material.opacity = (n.fora ? .08 : .16) + .2 * n.luz + .15 * n.saiu;
      n.halo2.material.opacity = (n.fora ? .025 : .06) + .07 * n.luz;
      n.anel.material.opacity = aceso ? .4 : .16; });
    render.render(mundo, cam);
    if (agora - rotuloTick > 400) { rotuloTick = agora; NOS.forEach(n => { const t = textoRot(n); if (t !== n.texto) { n.texto = t; n.el.innerHTML = t; n.medir = true; } }); }
    if (agora - layoutTick > 83) { layoutTick = agora; rotulosNoLugar(agora); }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
  return {atualizar};
})();

marca();
// O movimento reduzido do aparelho vale na hora em que muda.
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => tv.classList.toggle('reduzido', semMovimento()));
tv.classList.toggle('reduzido', semMovimento());
redesenha();
comecar();
})();
