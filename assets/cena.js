// A cena 3D "A empresa agora" (three.js r183, do próprio repositório). Os 6 papéis e o n8n ficam sobre uma mesa; o Jean,
// a internet e os contatos, fora dela, no chão. Cada nó tem uma forma própria, e cada coisa quer dizer o que sempre quis:
//   o tamanho da forma = os passos de hoje do papel; o anel aceso, a forma que se mexe e a linha do rótulo = trabalhando agora;
//   a ligação (mais grossa, mais passagens hoje) = já houve passagem entre os dois; a luz que anda nela = uma passagem.
// Nada aqui é enfeite de atividade: sem passagem, nada anda; sem trabalho, nenhuma forma se mexe. A câmera balança devagar
// só para dar profundidade e não marcar a tela.
import * as THREE from './vendor/three.module.min.js';

const NOS = [ // x para a direita, z para a frente
  {id: 'diretora', p: [-10.6, .4]}, {id: 'supervisora', p: [-5.8, -5.6]}, {id: 'pesquisadora', p: [5.8, -5.6]},
  {id: 'maria', p: [10.7, .4], rot: .7}, {id: 'revisora', p: [4.3, 6]}, {id: 'analista', p: [-4.3, 6]},
  {id: 'jean', p: [-17.8, 3.4], fora: true}, {id: 'internet', p: [15.6, -7.8], fora: true, rot: 1},
  {id: 'contatos', p: [17.9, 3.4], fora: true}, {id: 'n8n', p: [0, -.2], fora: true, mesa: true}
];
const QUADROS = 30; // por segundo: o movimento é calmo, e a TV fica ligada dias seguidos
const PIXELS = 1.7e6; // o teto do desenho, para a TV de 4K não pesar

export const criarCena = ({caixa, tela, rotulos, tv, css, esc, NOMES, FAZ, PAPEIS, daLista, NUM, int, semMovimento}) => {
  const render = new THREE.WebGLRenderer({canvas: tela, antialias: true, alpha: true, stencil: true, powerPreference: 'low-power'});
  render.toneMapping = THREE.ACESFilmicToneMapping;
  render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap; render.shadowMap.autoUpdate = false;
  const mundo = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 5, 160), cor = n => new THREE.Color(css(n));
  const CLARO = css('--cena-tema') === 'claro';

  // ---------- a luz de estúdio: painéis macios em volta (o reflexo) e uma luz principal (a sombra) ----------
  const estudio = () => {
    const s = new THREE.Scene(), painel = (c, forca, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(forca), side: THREE.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color(CLARO ? '#a9adab' : '#1b2427');
    painel('#fff4e6', 7, 9, 5, -7, 9, 5); painel('#dfeeff', 4, 3, 9, 11, 4, -3); painel('#ffffff', 5, 12, 1.6, 0, 7, -10); painel('#ffffff', 1.6, 14, 14, 0, -9, 0);
    const g = new THREE.PMREMGenerator(render), alvo = g.fromScene(s, .035); g.dispose();
    s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    mundo.environment?.dispose(); mundo.environment = alvo.texture;
  };
  estudio(); mundo.environmentIntensity = CLARO ? .75 : .7;
  const chave = new THREE.DirectionalLight('#fff3e4', CLARO ? 2.4 : 2.9); chave.position.set(-13, 24, 11); chave.castShadow = true;
  Object.assign(chave.shadow.camera, {left: -23, right: 23, top: 15, bottom: -15, near: 5, far: 55}); chave.shadow.mapSize.set(1536, 1024); chave.shadow.radius = 5; chave.shadow.bias = -.0006; chave.shadow.normalBias = .03; mundo.add(chave);
  const contra = new THREE.DirectionalLight('#cfe4ff', CLARO ? .5 : 1.3); contra.position.set(12, 9, -18); mundo.add(contra);

  // ---------- os materiais ----------
  const metal = new THREE.MeshStandardMaterial({color: cor('--cena-metal'), metalness: .85, roughness: .34});
  const claro = new THREE.MeshPhysicalMaterial({color: '#f3efe7', roughness: .38, clearcoat: .6, clearcoatRoughness: .25});
  const neutro = new THREE.MeshPhysicalMaterial({color: cor('--cena-neutro'), roughness: .5, clearcoat: .35, clearcoatRoughness: .4});
  const base = new THREE.MeshStandardMaterial({color: cor('--cena-base'), metalness: .35, roughness: .42});

  // ---------- as formas (cada uma cabe num raio de 1) ----------
  const malha = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };
  const extr = (forma, fundo, chanfro = .07) => { const g = new THREE.ExtrudeGeometry(forma, {depth: fundo, bevelEnabled: true, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: 3, curveSegments: 12}); g.translate(0, 0, -fundo / 2); return g; };
  const retang = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
  const pessoa = m => { const g = new THREE.Group(), c = malha(new THREE.SphereGeometry(.36, 28, 20), m); c.position.y = .4;
    const pts = [[0, 0], [.6, 0], [.64, .06], [.6, .3], [.46, .52], [.24, .64], [0, .67]].map(([x, y]) => new THREE.Vector2(x, y)); const b = malha(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(24), 36), m); b.position.y = -.68; g.add(c, b); return g; };
  const FORMAS = {
    diretora: (g, m) => { // a bússola: dá a direção
      g.add(malha(new THREE.TorusGeometry(.92, .1, 18, 64), metal));
      const ag = new THREE.Group(), cone = (mat, s) => { const o = malha(new THREE.ConeGeometry(.25, .74, 4, 1), mat); o.scale.z = .55; o.position.y = .37 * s; o.rotation.x = s < 0 ? Math.PI : 0; return o; };
      ag.add(cone(m, 1), cone(claro, -1)); const pino = malha(new THREE.SphereGeometry(.12, 20, 14), metal); pino.position.z = .1; ag.add(pino); ag.rotation.z = -.6; g.add(ag);
      return t => { ag.rotation.z = -.6 + Math.sin(t * 1.1) * .55; }; },
    supervisora: (g, m) => { // o escudo: decide a exceção
      const f = k => { const s = new THREE.Shape(); s.moveTo(0, .98 * k); s.bezierCurveTo(.3 * k, .8 * k, .6 * k, .74 * k, .82 * k, .72 * k); s.bezierCurveTo(.86 * k, .0, .66 * k, -.62 * k, 0, -.98 * k); s.bezierCurveTo(-.66 * k, -.62 * k, -.86 * k, 0, -.82 * k, .72 * k); s.bezierCurveTo(-.6 * k, .74 * k, -.3 * k, .8 * k, 0, .98 * k); return s; };
      g.add(malha(extr(f(.94), .22), metal)); const a = malha(extr(f(.7), .2, .06), m); a.position.z = .16; g.add(a);
      return t => { g.rotation.y = Math.sin(t * 1.2) * .5; }; },
    pesquisadora: (g, m) => { // a lupa: procura
      const l = new THREE.Group(); l.add(malha(new THREE.TorusGeometry(.6, .13, 20, 56), m));
      const v = new THREE.Mesh(new THREE.SphereGeometry(.57, 32, 16), new THREE.MeshPhysicalMaterial({color: '#dff3ef', roughness: .05, clearcoat: 1, transparent: true, opacity: .3, depthWrite: false})); v.scale.z = .22; l.add(v);
      const c = malha(new THREE.CapsuleGeometry(.125, .62, 6, 18), metal); c.position.set(.72, -.72, 0); c.rotation.z = Math.PI / 4; l.add(c); l.position.set(-.16, .2, 0); g.add(l);
      return t => { l.position.x = -.16 + Math.cos(t * 1.4) * .14; l.position.y = .2 + Math.sin(t * 1.4) * .12; }; },
    maria: (g, m) => { // o balão: conversa
      const s = retang(1.86, 1.28, .4), b = malha(extr(s, .3, .09), m); b.position.y = .16; g.add(b);
      const r = new THREE.Shape(); r.moveTo(-.55, 0); r.lineTo(-.02, 0); r.lineTo(-.62, -.5); r.lineTo(-.55, 0); const q = malha(extr(r, .26, .07), m); q.position.y = -.42; g.add(q);
      const p = [-.48, 0, .48].map(x => { const o = malha(new THREE.SphereGeometry(.145, 20, 14), claro); o.position.set(x, .16, .26); g.add(o); return o; });
      return t => p.forEach((o, i) => { o.position.y = .16 + Math.max(0, Math.sin(t * 3.4 - i * .8)) * .2; }); },
    revisora: (g, m) => { // o selo com o visto: confere
      const d = malha(new THREE.CylinderGeometry(.92, .92, .26, 56), m); d.rotation.x = Math.PI / 2; g.add(d, malha(new THREE.TorusGeometry(.92, .12, 16, 64), metal));
      const s = new THREE.Shape(); [[-.5, .02], [-.32, .2], [-.12, 0], [.36, .48], [.54, .3], [-.12, -.36]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); const v = malha(extr(s, .14, .04), claro); v.position.set(0, -.04, .22); g.add(v);
      return t => { v.position.z = .22 + (1 + Math.sin(t * 2.6)) * .12; g.rotation.y = Math.sin(t * 1.1) * .3; }; },
    analista: (g, m) => { // o esquadro: mede
      const s = new THREE.Shape(); s.moveTo(-.8, -.72); s.lineTo(.92, -.72); s.lineTo(-.8, .98); s.closePath(); const f = new THREE.Path(); f.moveTo(-.44, -.36); f.lineTo(-.44, .16); f.lineTo(.1, -.36); f.closePath(); s.holes.push(f); g.add(malha(extr(s, .2, .06), m));
      const r = malha(new THREE.BoxGeometry(1.9, .16, .34), metal); r.position.set(.06, -.9, 0); g.add(r);
      return t => { g.position.x = Math.sin(t * 1.3) * .22; }; },
    jean: g => { g.add(pessoa(neutro)); },
    internet: g => { g.add(malha(new THREE.SphereGeometry(.72, 36, 26), neutro)); [[0, 0], [0, Math.PI / 3], [0, -Math.PI / 3], [Math.PI / 2, 0]].forEach(([x, y]) => { const o = malha(new THREE.TorusGeometry(.75, .035, 10, 56), metal); o.rotation.set(x, y, 0); g.add(o); }); g.rotation.z = .3; },
    contatos: g => { [[-.62, -.05, -.3, .74], [.62, -.05, -.3, .74], [0, -.02, .28, .92]].forEach(([x, y, z, k]) => { const p = pessoa(neutro); p.scale.setScalar(k); p.position.set(x, y - (1 - k) * .78, z); g.add(p); }); },
    n8n: g => { const s = new THREE.Shape(), f = new THREE.Path(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 1.2, Math.sin(a) * 1.2); } f.absarc(0, 0, .5, 0, Math.PI * 2, true); s.holes.push(f);
      const h = malha(extr(s, .42, .09), neutro); h.rotation.x = -Math.PI / 2; h.position.y = -.5; g.add(h); const c = malha(new THREE.CylinderGeometry(.4, .4, .5, 40), metal); c.position.y = -.46; g.add(c); }
  };

  // ---------- o chão e a mesa ----------
  const degrade = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    [[0, '#fff'], [.5, '#b4b4b4'], [.8, '#3a3a3a'], [.93, '#0a0a0a'], [1, '#000']].forEach(([k, v]) => r.addColorStop(k, v)); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(48, 27), new THREE.MeshLambertMaterial({color: cor('--cena-chao'), transparent: true, alphaMap: degrade, depthWrite: false})); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; chao.renderOrder = 0; mundo.add(chao);
  const MESA = .5, forma = retang(28, 18, 6.6);
  const corpoMesa = malha(extr(forma, MESA - .16, .08), base); corpoMesa.rotation.x = -Math.PI / 2; corpoMesa.position.y = MESA / 2 - .02; mundo.add(corpoMesa);
  // o tampo: escuro e acetinado, com o reflexo contido das formas (as formas espelhadas embaixo, recortadas pelo tampo)
  const tampoG = new THREE.ShapeGeometry(retang(27.72, 17.72, 6.46), 32);
  const recorte = new THREE.Mesh(tampoG, new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, transparent: true, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp}));
  const tampo = new THREE.Mesh(tampoG, new THREE.MeshStandardMaterial({color: cor('--cena-mesa'), roughness: .4, metalness: .15, envMapIntensity: .55, transparent: true, opacity: CLARO ? .82 : .74}));
  [recorte, tampo].forEach((o, i) => { o.rotation.x = -Math.PI / 2; o.position.y = MESA + .06 + i * .002; o.renderOrder = i ? 3 : 1; mundo.add(o); }); tampo.receiveShadow = true;
  corpoMesa.material = [new THREE.MeshBasicMaterial({visible: false}), base]; // só a borda: o tampo é o de cima, e o reflexo passa por dentro

  // ---------- os nós ----------
  const porId = {}, raioDe = n => n.fora ? (n.mesa ? 1.15 : 1.12) : 1.05 + Math.min(1.7, Math.sqrt(Math.max(0, n.hoje || 0)) * .11) * .32;
  const espelhados = new Map(), espelhar = m => { if (!espelhados.has(m)) { const c = m.clone(); c.transparent = true; c.stencilWrite = true; c.stencilRef = 1; c.stencilFunc = THREE.EqualStencilFunc; c.depthWrite = true; espelhados.set(m, c); } return espelhados.get(m); };
  const pedestalG = new THREE.CylinderGeometry(1.5, 1.6, .2, 48), anelG = new THREE.TorusGeometry(1.42, .055, 6, 56);
  NOS.forEach((n, i) => {
    porId[n.id] = n; Object.assign(n, {nome: NOMES[n.id], cor: n.fora ? css('--texto-2') : css('--' + n.id), hoje: null, faz: '', ate: 0, fazAte: 0, luz: 0, pulso: 0, t: i * 1.7});
    const y = n.fora && !n.mesa ? 0 : MESA + .06; n.v = new THREE.Vector3(n.p[0], y, n.p[1]); n.raio = raioDe(n);
    const g = new THREE.Group(); g.position.copy(n.v); mundo.add(g); n.g = g;
    if (!n.mesa) { const pe = malha(pedestalG, base); pe.position.y = .1; g.add(pe); }
    const corNo = n.corNo = new THREE.Color(n.cor);
    n.mat = new THREE.MeshPhysicalMaterial({color: corNo.clone(), roughness: .34, clearcoat: 1, clearcoatRoughness: .16, emissive: corNo, emissiveIntensity: 0});
    if (!n.fora) { n.anel = new THREE.Mesh(anelG, new THREE.MeshStandardMaterial({color: corNo.clone(), roughness: .5, emissive: corNo, emissiveIntensity: .05})); n.anel.rotation.x = -Math.PI / 2; n.anel.position.y = .2; g.add(n.anel); }
    const c = new THREE.Group(), dentro = new THREE.Group(); c.add(dentro); g.add(c); n.corpo = c; n.mexe = FORMAS[n.id](dentro, n.mat) || null; n.dentro = dentro;
    if (!n.mesa) dentro.rotation.x = n.fora ? 0 : -.2;
    if (n.y0 == null) n.y0 = n.mesa ? .6 : .2;
    if (!n.fora || n.mesa) { // o reflexo: a mesma forma, espelhada, com as mesmas geometrias
      const e = c.clone(true), pares = []; const a = [], b = []; c.traverse(o => a.push(o)); e.traverse(o => b.push(o)); a.forEach((o, k) => { pares.push([o, b[k]]); if (b[k].isMesh) { b[k].material = espelhar(b[k].material); b[k].castShadow = b[k].receiveShadow = false; b[k].renderOrder = 2; } });
      const v = new THREE.Group(); v.scale.y = -1; v.position.copy(n.v); v.add(e); mundo.add(v); n.espelho = pares; }
    // a onda de chegada: uma por nó, criada uma vez e reaproveitada
    n.onda = new THREE.Mesh(new THREE.RingGeometry(.965, 1, 72), new THREE.MeshBasicMaterial({color: corNo, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false})); n.onda.rotation.x = -Math.PI / 2; n.onda.position.y = .03; n.onda.renderOrder = 4; n.onda.visible = false; n.ondaT = 1; g.add(n.onda);
    const d = document.createElement('div'); d.className = 'rot' + (n.fora ? ' fora' : ''); d.dataset.id = n.id; rotulos.appendChild(d); n.el = d;
  });
  const refletir = n => { espelhados.get(n.mat)?.color.copy(n.mat.color); n.espelho?.forEach(([a, b]) => { b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale); }); };

  // ---------- as ligações: um tubo por sentido, criado na primeira passagem entre os dois; a passagem anda dentro dele ----------
  const curvas = {}, fluxo = {}, CABECAS = 3;
  const tubo = (c, r) => new THREE.TubeGeometry(c, 32, r, 6, false), grossura = q => .05 + .075 * Math.min(1, Math.log1p(q || 0) / Math.log(60));
  const ligacao = chaveL => {
    if (curvas[chaveL]) return curvas[chaveL];
    const [a, b] = chaveL.split('>'); if (!porId[a] || !porId[b] || a === b) return null;
    const A = porId[a].v.clone(), B = porId[b].v.clone(), dir = B.clone().sub(A).setY(0), d = dir.length(); dir.normalize(); const lado = new THREE.Vector3(dir.z, 0, -dir.x);
    A.addScaledVector(dir, 1.62).addScaledVector(lado, .34).setY(A.y + .3); B.addScaledVector(dir, -1.78).addScaledVector(lado, .34).setY(B.y + .3);
    const meio = A.clone().add(B).multiplyScalar(.5).addScaledVector(lado, .5 + d * .03); meio.y += .7 + d * .1;
    const c = new THREE.QuadraticBezierCurve3(A, meio, B), corA = new THREE.Color(porId[a].cor);
    const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {cor: {value: corA}, base: {value: .5}, cabeca: {value: new Float32Array(CABECAS).fill(-9)}, acesa: {value: 0}},
      vertexShader: 'varying float u; varying vec3 n; void main(){ u = uv.x; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 cor; uniform float base; uniform float acesa; uniform float cabeca[${CABECAS}]; varying float u; varying vec3 n;
        void main(){ float r = 0.0; for (int i = 0; i < ${CABECAS}; i++) { float d = cabeca[i] - u; r = max(r, d >= 0.0 ? exp(-d * 6.0) * step(d, 1.2) : smoothstep(-0.02, 0.0, d)); }
          float luz = 0.6 + 0.4 * n.y; vec3 c = cor * luz * (1.0 + acesa * 0.35) + (cor * 0.9 + 0.35) * r; gl_FragColor = vec4(c, clamp(base + acesa * 0.3 + r, 0.0, 1.0)); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include')});
    const m = new THREE.Mesh(tubo(c, grossura(fluxo[chaveL])), mat); m.renderOrder = 5; m.castShadow = true; mundo.add(m);
    const seta = new THREE.Mesh(new THREE.ConeGeometry(.24, .56, 20), new THREE.MeshStandardMaterial({color: corA, roughness: .4, emissive: corA, emissiveIntensity: .25})); // para onde vai
    seta.position.copy(B); seta.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.getTangent(1)); seta.castShadow = true; mundo.add(seta);
    sombra = true; return (curvas[chaveL] = {c, m, mat, seta, q: fluxo[chaveL], aceso: 0, comp: c.getLength()});
  };
  const engrossar = k => { const cv = ligacao(k); if (!cv || grossura(cv.q) === grossura(fluxo[k])) return; cv.q = fluxo[k]; cv.m.geometry.dispose(); cv.m.geometry = tubo(cv.c, grossura(cv.q)); sombra = true; };
  let sombra = true;
  const contaG = new THREE.SphereGeometry(.24, 20, 14);
  const contas = Array.from({length: 12}, () => { const m = new THREE.Mesh(contaG, new THREE.MeshBasicMaterial({color: '#fff', toneMapped: false})); m.visible = false; m.renderOrder = 6; mundo.add(m); return m; });
  const voando = [];
  const passar = k => { const cv = ligacao(k); if (!cv) return; const [a] = k.split('>'), agora = performance.now(); porId[a].ate = Math.max(porId[a].ate, agora + 2600); porId[a].pulso = 1;
    if (semMovimento()) { voando.push({k, t: 0, dur: 2.2, parada: true}); return; }
    const vaga = [0, 1, 2].find(i => !voando.some(v => v.k === k && v.vaga === i)), conta = contas.find(c => !c.visible); if (vaga == null || !conta) return;
    conta.visible = true; conta.material.color.set(porId[a].cor).lerp(new THREE.Color('#fff'), CLARO ? .1 : .55); voando.push({k, t: 0, dur: 1.5 + cv.comp * .07, vaga, conta}); };
  const chegou = k => { const [a, b] = k.split('>'), n = porId[b]; n.ate = Math.max(n.ate, performance.now() + 2600); n.pulso = Math.max(n.pulso, .7); if (!semMovimento()) { n.ondaT = 0; n.onda.material.color.set(porId[a].cor); n.onda.visible = true; } };

  // As passagens dos últimos 15 segundos tocam com 15 segundos de atraso, no mesmo ritmo em que aconteceram; a mesma
  // passagem, lida de novo na volta seguinte, não toca duas vezes.
  const fila = [], vistas = new Map(), NOS_OK = new Set(Object.keys(porId));
  const receber = passagens => {
    const agora = performance.now(), seg = Math.round(Date.now() / 1000);
    (Array.isArray(passagens) ? passagens : []).forEach(p => {
      if (!p || !NOS_OK.has(p.de) || !NOS_OK.has(p.para) || !NUM(p.segundos) || p.segundos < 0 || p.segundos > 15) return;
      const quando = seg - Math.round(p.segundos), k = p.de + '>' + p.para + '>' + (typeof p.operacao === 'string' ? p.operacao : '');
      if ([-1, 0, 1].some(d => vistas.has(k + '@' + (quando + d)))) return;
      vistas.set(k + '@' + quando, seg);
      const vezes = Math.min(3, Math.max(1, int(p.quantas) || 1));
      for (let i = 0; i < vezes; i++) fila.push({quando: agora + (15 - p.segundos) * 1000 + i * 420, k: p.de + '>' + p.para});
    });
    for (const [k, s] of vistas) if (seg - s > 60) vistas.delete(k);
    fila.sort((x, y) => x.quando - y.quando);
  };
  const atualizar = emp => {
    const papeis = emp.papeis && typeof emp.papeis === 'object' ? emp.papeis : {}, agora = performance.now();
    PAPEIS.forEach(id => { const n = porId[id], p = papeis[id] || {};
      n.hoje = NUM(p.passos) ? int(p.passos) : null;
      const tipo = typeof p.agora === 'string' && (daLista(FAZ, p.agora) || p.agora === 'esperando') ? p.agora : null;
      if (tipo && tipo !== 'esperando') { n.faz = daLista(FAZ, tipo); n.fazAte = Infinity; n.parado = tipo === 'parado_no_teto'; }
      else if (n.fazAte === Infinity) { n.fazAte = agora + 5000; n.parado = false; } }); // o que fazia fica 5 s depois de parar (DEC-295)
    (Array.isArray(emp.ligacoes_hoje) ? emp.ligacoes_hoje : []).forEach(l => { if (NOS_OK.has(l?.de) && NOS_OK.has(l?.para) && NUM(l.quantas) && l.quantas > 0) { const k = l.de + '>' + l.para; fluxo[k] = l.quantas; engrossar(k); } });
    receber(emp.passagens);
  };

  // ---------- os rótulos: embaixo do nó, sempre no mesmo lugar (quem olha de longe sabe onde cada papel está) ----------
  const textoRot = n => n.fora ? `<b>${esc(n.nome)}</b>`
    : `<b>${esc(n.nome)} <em>${n.hoje == null ? '—' : n.hoje}</em></b>` + (n.faz && n.fazAte > performance.now() && !tv.classList.contains('semrede') ? `<span>${esc(n.faz)}</span>` : '');
  const v = new THREE.Vector3(); let W = 0, H = 0, foco = null;
  const naTela = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  const rotulosNoLugar = () => {
    const e = tv.clientWidth / 1920;
    NOS.forEach(n => { const [cx, cy] = naTela(n.v.x, n.v.y + n.y0 + n.raio * .9, n.v.z), [bx, by] = naTela(n.v.x + (n.rot || 0), n.v.y, n.v.z + 1.6), [lx] = naTela(n.v.x + n.raio, n.v.y + 1, n.v.z), r = Math.abs(lx - cx);
      if (n.medir || !n.w) { n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; n.medir = false; }
      const x = Math.round(Math.max(foco.x, Math.min(foco.x + foco.w - n.w, bx - n.w / 2))), y = Math.round(by + (n.mesa ? 0 : 5) * e);
      n.el.style.transform = `translate(${x}px,${y}px)`; n.medida = {nome: n.nome, fora: !!n.fora, bola: {x: cx - r, y: cy - r, w: 2 * r, h: 2 * r}, rot: {x, y, w: n.w, h: n.h}}; });
    caixa.medida = NOS.map(n => n.medida); // para o teste
  };

  // ---------- a câmera: enquadra a empresa na área livre da caixa (o CSS diz qual, em --foco-*) ----------
  let nitidez = 1;
  const tam = () => { W = tela.clientWidth; H = tela.clientHeight; if (!W || !H) return;
    const est = getComputedStyle(caixa), e = tv.clientWidth / 1920, lido = k => parseFloat(est.getPropertyValue(k)) * e;
    foco = {x: lido('--foco-e'), y: lido('--foco-t')}; foco.w = W - foco.x - lido('--foco-d'); foco.h = H - foco.y - lido('--foco-b');
    render.setPixelRatio(Math.min(2, devicePixelRatio || 1, Math.sqrt(PIXELS / (W * H))) * nitidez); render.setSize(W, H, false);
    cam.aspect = foco.w / foco.h; cam.setViewOffset(foco.w, foco.h, -foco.x, -foco.y, W, H); cam.updateProjectionMatrix(); };
  const ELEV = parseFloat(css('--cena-elevacao')) || .68; let giro = 0;
  const camera = () => { // a distância que faz caber a largura e a altura da empresa
    const meia = Math.tan(cam.fov * Math.PI / 360), dist = Math.max(18.4 / (meia * cam.aspect), 6.9 / meia) + 4;
    cam.position.set(Math.sin(giro) * Math.cos(ELEV) * dist, Math.sin(ELEV) * dist, Math.cos(giro) * Math.cos(ELEV) * dist + .9); cam.lookAt(0, .6, .9); cam.updateMatrixWorld(); };
  new ResizeObserver(() => { tam(); camera(); NOS.forEach(n => n.medir = true); rotulosNoLugar(); }).observe(tela); tam();
  // a placa de vídeo reiniciou (a TV dormiu): a luz e a sombra são refeitas
  tela.addEventListener('webglcontextrestored', () => { estudio(); sombra = true; });

  let antes = performance.now(), textoT = -1e9, rotT = -1e9, sombraT = 0, expo = 1, lentos = 0, contados = 0, janela = 0, piorou = 0;
  const quadro = agora => {
    requestAnimationFrame(quadro);
    if (agora - antes < 1000 / QUADROS - 3) return;
    const passou = agora - antes, dt = Math.min(.1, passou / 1000); antes = agora;
    const visivel = tv.classList.contains('tela-painel'), vivo = visivel && !tv.classList.contains('semrede'), parado = semMovimento();
    if (vivo) while (fila.length && fila[0].quando <= agora) passar(fila.shift().k); else fila.length = 0;
    if (!visivel) return;
    // o navegador fraco: se um em cada três quadros atrasa, a cena fica um pouco menos nítida, nunca mais lenta;
    // depois de 10 minutos em dia, ela tenta de novo a nitidez de antes
    contados++; if (passou > 60) lentos++; if (contados >= 12 && agora - janela > 4000) { janela = agora; if (lentos > contados / 3 && nitidez > .55 && document.visibilityState === 'visible') { nitidez *= .82; piorou = agora; tam(); } else if (nitidez < 1 && lentos < contados / 30 && agora - piorou > 6e5) { nitidez = Math.min(1, nitidez / .82); piorou = agora; tam(); } contados = lentos = 0; }
    giro = parado ? .03 : Math.sin(agora / 19000) * .07; camera();
    let mexeu = false;
    for (let i = voando.length - 1; i >= 0; i--) { const p = voando[i], cv = curvas[p.k]; p.t += dt / p.dur; cv.aceso = 1;
      if (!p.parada) { const t = Math.min(1, p.t), s = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; cv.mat.uniforms.cabeca.value[p.vaga] = s; cv.c.getPoint(s, p.conta.position); }
      if (p.t >= 1) { chegou(p.k); if (!p.parada) { p.conta.visible = false; cv.mat.uniforms.cabeca.value[p.vaga] = -9; } voando.splice(i, 1); } }
    for (const k in curvas) { const cv = curvas[k]; if (!voando.some(p => p.k === k)) cv.aceso = Math.max(0, cv.aceso - dt * .8); cv.mat.uniforms.acesa.value = cv.aceso; }
    NOS.forEach(n => { const aceso = n.ate > agora || (n.fazAte === Infinity && !n.parado), alvo = raioDe(n), r0 = n.raio;
      n.raio = Math.abs(alvo - n.raio) < .002 || parado ? alvo : n.raio + (alvo - n.raio) * Math.min(1, dt * 2); if (n.raio !== r0) mexeu = true;
      n.corpo.scale.setScalar(n.raio); n.corpo.position.y = n.y0 + n.raio * (n.mesa ? .1 : 1);
      n.luz += ((aceso && vivo ? 1 : 0) - n.luz) * Math.min(1, dt * 4); n.pulso = Math.max(0, n.pulso - dt * 1.4);
      n.mat.emissiveIntensity = .1 * n.luz + .3 * n.pulso; n.mat.color.copy(n.corNo).multiplyScalar(n.fora ? 1 : .62 + .38 * n.luz); // quem espera fica mais apagado
      if (n.anel) n.anel.material.color.copy(n.corNo).multiplyScalar(.3 + .7 * n.luz), n.anel.material.emissiveIntensity = (CLARO ? .5 : .95) * n.luz;
      if (n.mexe && !parado && aceso && vivo) { n.t += dt; n.mexe(n.t); mexeu = true; }
      if (n.ondaT < 1) { n.ondaT = Math.min(1, n.ondaT + dt / 1.3); const s = 1 - (1 - n.ondaT) ** 3; n.onda.scale.setScalar(1.7 + 1.5 * s); n.onda.material.opacity = .7 * (1 - n.ondaT); n.onda.visible = n.ondaT < 1; }
      refletir(n); });
    // a luz da cena: cheia com a empresa trabalhando, baixa com a cerca desligada, e mais baixa à noite
    const alvoE = (tv.classList.contains('cerca-desligada') ? .5 : 1) * (tv.classList.contains('noite') ? .62 : 1); expo += (alvoE - expo) * (parado ? 1 : Math.min(1, dt * 1.5)); render.toneMappingExposure = expo;
    if ((mexeu || sombra) && agora - sombraT > 150) { render.shadowMap.needsUpdate = true; sombraT = agora; sombra = false; }
    render.render(mundo, cam);
    if (agora - textoT > 400) { textoT = agora; NOS.forEach(n => { const t = textoRot(n); if (t !== n.texto) { n.texto = t; n.el.innerHTML = t; n.el.classList.toggle('faz', t.includes('<span>')); n.medir = true; } }); }
    if (agora - rotT > 83) { rotT = agora; rotulosNoLugar(); }
  };
  // de noite, as cores da cena são as da noite do painel.css (quando ele as muda)
  const pintar = () => { chao.material.color.copy(cor('--cena-chao')); tampo.material.color.copy(cor('--cena-mesa')); base.color.copy(cor('--cena-base')); metal.color.copy(cor('--cena-metal')); neutro.color.copy(cor('--cena-neutro')); };
  let eraNoite = false; new MutationObserver(() => { const noite = tv.classList.contains('noite'); if (noite !== eraNoite) { eraNoite = noite; pintar(); } }).observe(tv, {attributes: true, attributeFilter: ['class']});
  eraNoite = tv.classList.contains('noite');
  requestAnimationFrame(quadro);
  caixa.info = () => ({...render.info.memory, chamadas: render.info.render.calls, triangulos: render.info.render.triangles, nitidez}); // para o teste
  return {atualizar};
};
