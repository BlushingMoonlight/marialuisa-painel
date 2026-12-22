// O painel de TV da empresa de agentes da Maria Luísa (DEC-296; o fluxo em docs/fluxo/painel.md do repositório do
// sistema; travas 70 e 94). O desenho está no painel.css e a cena 3D, no cena.js; os números vêm só da porta do n8n (o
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
const css = n => getComputedStyle(tv).getPropertyValue(n).trim(); // da TV, para valer também a cor da noite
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

// ---------- os números (só o que a porta mandou; o que falta é dito em palavras pequenas, nunca um número inventado) ----------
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
const SEM = 'sem informação';
const contar = (el, novo) => {
  if (!NUM(novo)) { el.textContent = SEM; el.classList.add('falta'); delete el.dataset.v; return; }
  el.classList.remove('falta');
  const velho = +el.dataset.v; el.dataset.v = novo;
  if (isNaN(velho) || velho === novo || semMovimento()) { el.textContent = novo; return; }
  el.classList.remove('mudou'); void el.offsetWidth; el.classList.add('mudou'); // o número que mudou nesta leitura acende e volta
  const t0 = performance.now(), passo = agora => { const t = Math.min(1, (agora - t0) / 300), e = 1 - (1 - t) ** 3; el.textContent = Math.round(velho + (novo - velho) * e); if (t < 1) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
};
const texto = (el, v) => { el.textContent = v == null ? SEM : v; el.classList.toggle('falta', v == null); };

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
  $('espera-t').textContent = total == null ? 'sem informação' : total === 0 ? 'nada espera você' : 'esperam você';
  tv.classList.toggle('sem-espera', total == null); // sem o número, o título diz o que falta
  // a linha de baixo é medida com o número mais largo da contagem (o de antes ou o novo) já no lugar
  const velho = +$('espera').dataset.v; $('espera').textContent = NUM(total) ? String(isNaN(velho) ? total : Math.max(velho, total)) : '';
  // a linha de baixo diz o que espera, até onde cabe na largura do bloco; o que não cabe vira "e mais N"
  const com = tem ? partes.filter(([k]) => esp[k] > 0) : [], sub = $('espera-s');
  if (total === 0) sub.textContent = 'nenhum lote nem conversa';
  else if (total == null) sub.textContent = 'do que espera você';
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
  // as reuniões aparecem uma vez só: o total e, em cima do rótulo, as de cada negócio
  $('k-reunioes-d').textContent = Object.entries(MARCAS).map(([cod, m]) => [m.nome, marcas.find(x => x?.marca === cod)?.reunioes_proximos_7_dias]).filter(([, v]) => NUM(v)).map(([nome, v]) => nome + ' ' + int(v)).join(' · ');
  const hoje = int(verba.gasto_hoje), teto = int(verba.teto_dia);
  texto($('k-teto'), hoje == null ? null : 'R$ ' + hoje);
  $('k-teto-s').textContent = teto == null ? 'teto de hoje' : `de R$ ${teto} hoje`;
  $('k-teto-b').style.width = hoje != null && teto ? Math.min(100, hoje / teto * 100) + '%' : '0%';
  $('k-teto-barra').hidden = hoje == null || !teto; $('k-teto-barra').classList.toggle('perto', hoje != null && teto > 0 && hoje / teto >= .8);
  // A cerca, na nota da cena.
  const at = int(emp.frentes_ativas), fr = int(emp.frentes_freadas);
  $('cerca').textContent = emp.cerca === 'ligada' ? 'ligada' + (at != null ? ' · ' + plural(at, 'ativa', 'ativas') : '') + (fr ? ', ' + plural(fr, 'freada', 'freadas') : '')
    : emp.cerca === 'pausada' ? 'pausada' : emp.cerca === 'sem_cerca' ? 'sem cerca' : SEM;
  tv.classList.toggle('cerca-sem', !['ligada', 'pausada', 'sem_cerca'].includes(emp.cerca)); // o ponto verde só com a cerca ligada de verdade
  const pausada = n.andamento?.parar_tudo === true || emp.cerca === 'pausada' || emp.cerca === 'sem_cerca';
  tv.classList.toggle('cerca-desligada', pausada);
  // À noite (das 22h às 6h, pela hora da leitura), a mesma tela com menos luz.
  const eraNoite = tv.classList.contains('noite'), noite = horaAgora != null && (horaAgora >= 22 || horaAgora < 6);
  tv.classList.toggle('noite', noite); if (eraNoite !== noite) marca();
  negocios(marcas); frentes(Array.isArray(n.frentes) ? n.frentes : []);
  agora(n.andamento, esp, emp);
  const mes = typeof n.em === 'string' && /^\d{4}-(\d{2})/.test(n.em) ? MESES[+n.em.slice(5, 7) - 1] : '';
  $('mes').textContent = mes || '';
  const gm = int(verba.gasto_mes), vm = int(verba.verba_mes);
  $('verba-n').classList.toggle('falta', gm == null);
  $('verba-n').innerHTML = gm == null ? '' : `<small>R$</small> ${gm}`;
  $('verba-s').textContent = gm == null ? SEM_NUMERO : vm == null ? '' : `de R$ ${vm} gastos`;
  cena.atualizar(emp);
  relogio();
  redesenha();
};

// Os dois negócios, sempre na mesma ordem e com o mesmo desenho; o negócio que não veio fica com traços.
const SEM_NUMERO = 'sem informação nesta leitura';
const negocios = marcas => {
  const el = $('negocios');
  el.innerHTML = Object.entries(MARCAS).map(([cod, m], k) => {
    const g = marcas.find(x => x?.marca === cod) || {};
    const f = g.funil_30_dias || {};
    const v = x => NUM(x) ? int(x) : SEM;
    if (![g.reunioes_proximos_7_dias, g.quarto, g.abordados_hoje, f.abordados, f.responderam, f.leads, f.resultados].some(NUM)) // o negócio inteiro não veio
      return `<div class="caixa sem"><h2>${esc(m.nome)}</h2><p class="vazio">${SEM_NUMERO}</p></div>`;
    const linhas = [[m.abordados, f.abordados], ['responderam', f.responderam], ['leads', f.leads, diferenca(g.leads_30_dias, g.leads_30_anteriores)], [m.resultado, f.resultados]];
    return `<div class="caixa"><h2>${esc(m.nome)} <small>hoje e 30 dias</small></h2>
     <div class="nums"><div><b class="${NUM(g.quarto) ? '' : 'falta'}">${v(g.quarto)}</b><span>${esc(m.quarto)}</span></div></div>
     <div class="fig" id="g-dias-${k}"></div>
     <div class="funil">${linhas.map(([t, x, d]) => `<div><span>${esc(t)}</span><i></i><b class="${NUM(x) ? '' : 'falta'}">${v(x)}</b><small class="sobe">${esc(d || '')}</small></div>`).join('')}</div>
    </div>`;
  }).join('');
  // a largura das barras do funil, pelo estilo do elemento (a página não usa estilo escrito no HTML: CSP)
  Object.keys(MARCAS).forEach((cod, k) => {
    if (!el.children[k].querySelector('.funil')) return;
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
  if (!mostra.length) { $('frentes-s').textContent = ''; el.innerHTML = '<p class="vazio">nenhuma frente</p>'; return; }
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
  if (!a || typeof a !== 'object') { el.innerHTML = `<li class="falta">${SEM_NUMERO}</li>`; return; }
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
  if (a.cerca !== 'ligada') { el.innerHTML = linhas.join('') || `<li class="falta">${SEM_NUMERO}</li>`; caber(el); return; }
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
  caber(el);
};
// Cada frase numa linha só: a que não cabe diminui a letra até caber (nunca abaixo do menor texto da TV).
const caber = el => [...el.querySelectorAll('li')].forEach(li => { li.style.fontSize = ''; li.classList.remove('justa'); const e = tvW() / 1920;
  for (let f = parseFloat(getComputedStyle(li).fontSize); li.scrollWidth > li.clientWidth + 1 && f > 22 * e;) { f = Math.max(22 * e, f * .96); li.style.fontSize = f + 'px'; }
  li.classList.toggle('justa', li.scrollWidth > li.clientWidth + 1); });

// ---------- os gráficos (SVG desenhado no tamanho real) ----------
const tvW = () => tv.clientWidth || 1920;
const desenhos = [];
const fig = (id, f) => desenhos.push(() => { const el = $(id); if (!el) return; const W = el.clientWidth, H = el.clientHeight; if (W && H) el.innerHTML = f(W, H, tvW() * 22 / 1920); });
const vazio = (W, H, fs, t) => `<svg viewBox="0 0 ${W} ${H}"><text x="0" y="${fs}" fill="${css('--texto-2')}" font-size="${fs}">${esc(t)}</text></svg>`;
[0, 1].forEach(k => fig('g-dias-' + k, (W, H, fs) => {
  const cod = Object.keys(MARCAS)[k], g = (Array.isArray(numeros.marcas) ? numeros.marcas : []).find(x => x?.marca === cod) || {};
  const dias = Array.isArray(g.abordados_30_dias) && g.abordados_30_dias.length === 30 && g.abordados_30_dias.every(NUM) ? g.abordados_30_dias : null;
  if (!dias) return vazio(W, H, fs, SEM_NUMERO);
  const hoje = NUM(g.abordados_hoje) ? int(g.abordados_hoje) : '', d = diferenca(g.abordados_hoje, g.abordados_ontem);
  const f4 = fs * 40 / 22, b = fs * 1.5, w = (W - fs * Math.max(5.2, String(hoje).length * .95 + d.length * .55 + 1)) / 30, topo = Math.max(5, Math.ceil(Math.max(...dias) / 5) * 5);
  const y = v => (H - b) * (1 - v / topo);
  return `<svg viewBox="0 0 ${W} ${H}">
   ${dias.map((v, i) => `<rect x="${i * w + 1.5}" y="${y(v)}" width="${Math.max(1, w - 3)}" height="${Math.max(1, H - b - y(v))}" rx="1.5" fill="${i === 29 ? css('--texto') : css('--neutro-2')}"/>`).join('')}
   <text x="${W}" y="${H - b - fs * 1.3}" text-anchor="end" fill="${css('--texto')}" font-size="${f4}" font-weight="600">${hoje}<tspan font-size="${fs}" fill="${css('--texto-2')}" dx="${fs * .4}">${esc(d)}</tspan></text>
   <text x="${W}" y="${H - b - fs * .1}" text-anchor="end" fill="${css('--texto-2')}" font-size="${fs}">${hoje === '' ? SEM : 'hoje'}</text>
   <text x="0" y="${H - fs * .3}" fill="${css('--texto-2')}" font-size="${fs}">${esc(MARCAS[cod].abordados)} por dia</text>
   <line x1="0" x2="${30 * w}" y1="${H - b}" y2="${H - b}" stroke="${css('--neutro')}"/></svg>`;
}));
fig('g-horas', (W, H, fs) => {
  const papeis = numeros.empresa?.papeis || {};
  const ok = PAPEIS.every(p => Array.isArray(papeis[p]?.por_hora) && papeis[p].por_hora.length === 24 && papeis[p].por_hora.every(NUM));
  $('g-horas').parentElement.classList.toggle('sem', !ok || horaAgora == null); // sem as colunas, a legenda também sai
  if (!ok || horaAgora == null) return vazio(W, H, fs, SEM_NUMERO);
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
  rotulos.forEach(({h, x}) => { s += `<text x="${x}" y="${H - fs * .25}" text-anchor="middle" fill="${css('--texto-2')}" font-size="${fs}">${h}h</text>`; });
  const u = HORAS.length - 1;
  return s + `<text x="${u * w + w / 2}" y="${y(tot[u]) - fs * .3}" text-anchor="middle" fill="${css('--texto')}" font-size="${fs}" font-weight="600">${tot[u]}</text></svg>`;
});
fig('g-verba', (W, H, fs) => {
  const v = numeros.verba || {}, dias = Array.isArray(v.por_dia) && v.por_dia.length && v.por_dia.every(NUM) ? v.por_dia : null, VERBA = int(v.verba_mes);
  if (!dias || !VERBA || typeof numeros.em !== 'string') return int(v.gasto_mes) == null ? '' : vazio(W, H, fs, SEM_NUMERO);
  const ano = +numeros.em.slice(0, 4), mes = +numeros.em.slice(5, 7), DIAS_MES = new Date(ano, mes, 0).getDate();
  let acum = 0; const GASTO = dias.map(d => (acum += d));
  // o gasto do mês (o número do bloco) manda no fim da linha: o de cada dia vem em reais inteiros
  const gasto = NUM(v.gasto_mes) ? Math.max(v.gasto_mes, GASTO[GASTO.length - 1]) : GASTO[GASTO.length - 1];
  GASTO[GASTO.length - 1] = gasto;
  const proj = gasto / GASTO.length * DIAS_MES, alto = Math.max(VERBA, gasto, proj);
  const b = fs * 1.4, t = fs * 1.5, y = val => t + (H - b - t) * (1 - val / alto);
  // uma coluna por dia do mês: o gasto somado até cada dia, cheio; do dia de hoje em diante, o ritmo, mais apagado
  const w = W / DIAS_MES, coluna = (d, val, op) => `<rect x="${(d - .85) * w}" y="${y(val)}" width="${w * .7}" height="${Math.max(fs / 9, y(0) - y(val))}" fill="${css('--verba')}" opacity="${op}"/>`;
  const colunas = Array.from({length: DIAS_MES}, (_, i) => i < GASTO.length ? coluna(i + 1, GASTO[i], 1) : coluna(i + 1, gasto / GASTO.length * (i + 1), .3)).join('');
  return `<svg viewBox="0 0 ${W} ${H}">${colunas}
   <line x1="0" x2="${W}" y1="${y(VERBA)}" y2="${y(VERBA)}" stroke="${css('--texto-2')}" stroke-width="${fs / 12}" stroke-dasharray="${fs / 4} ${fs / 4}"/>
   <line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="${css('--neutro')}"/>
   <text x="0" y="${y(VERBA) - fs * .45}" fill="${css('--texto-2')}" stroke="${css('--fundo')}" stroke-width="${fs * .4}" paint-order="stroke" font-size="${fs}">a verba, R$ ${VERBA}</text>
   <text x="0" y="${H - fs * .3}" fill="${css('--texto-2')}" font-size="${fs}">1º</text><text x="${W}" y="${H - fs * .3}" text-anchor="end" fill="${css('--texto')}" font-size="${fs}">no ritmo, R$ ${Math.round(proj)} no dia ${DIAS_MES}</text></svg>`;
});
const spark = () => {
  const el = $('spark'), W = el.clientWidth || 100, H = el.clientHeight || 20, l = numeros.empresa?.passos_5_minutos;
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (!Array.isArray(l) || l.length !== 12 || !l.every(NUM)) { el.innerHTML = ''; return; }
  const t = Math.max(1, ...l) * 1.1;
  el.innerHTML = `<polyline fill="none" stroke="${css('--texto-2')}" stroke-width="${tvW() / 800}" points="${l.map((v, i) => `${i / 11 * W},${H - v / t * H}`).join(' ')}"/>`;
};
const marca = () => { $('marca').innerHTML = PAPEIS.slice().reverse().map(p => `<span><i data-papel="${p}"></i>${esc(NOMES[p])}</span>`).join('');
  $('marca').querySelectorAll('i').forEach(i => { i.style.background = css('--' + i.dataset.papel); }); };
const redesenha = () => { desenhos.forEach(d => d()); spark(); };
new ResizeObserver(() => { redesenha(); caber($('agora')); }).observe(tv);
let reduzido = new URLSearchParams(location.search).has('reduzido');
const semMovimento = () => reduzido || movimentoReduzido();
if (reduzido) tv.classList.add('reduzido');

// ---------- a cena 3D (cena.js; os papéis, as passagens e os passos vêm da leitura) ----------
// Sem WebGL, ou se o arquivo não vier, a caixa mostra os papéis em lista, com os mesmos números, e o resto segue igual.
const cena = (() => {
  const caixa = $('cena'), rotulos = $('rotulos'); let viva = null, ultima = null, lista = false;
  const emLista = () => { if (!lista || !ultima) return; const papeis = ultima.papeis || {};
    rotulos.innerHTML = PAPEIS.map(id => { const p = papeis[id] || {}, faz = daLista(FAZ, p.agora);
      return `<div class="rot"><b>${esc(NOMES[id])} <em>${NUM(p.passos) ? int(p.passos) : ''}</em></b><span>${esc(faz || (p.agora === 'esperando' ? 'esperando' : SEM))}</span></div>`; }).join(''); };
  import('./cena.js').then(m => { viva = m.criarCena({caixa, tela: $('tela'), rotulos, tv, css, esc, NOMES, FAZ, PAPEIS, daLista, NUM, int, SEM, semMovimento}); if (ultima) viva.atualizar(ultima); })
    .catch(() => { lista = true; rotulos.textContent = ''; caixa.classList.add('lista'); emLista(); });
  return {atualizar: emp => { ultima = emp; if (viva) viva.atualizar(emp); else emLista(); }};
})();

marca();
// O movimento reduzido do aparelho vale na hora em que muda.
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => tv.classList.toggle('reduzido', semMovimento()));
tv.classList.toggle('reduzido', semMovimento());
// A letra chegou: as frases e os gráficos são medidos de novo com ela.
document.fonts?.ready.then(() => { if (ultimo && tela === 'painel') desenhar(ultimo); });
redesenha();
comecar();
})();
