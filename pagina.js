{
const $ = id => document.getElementById(id);
const fmt = (v, d = 0) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo', 'segunda'];
const dia = i => Math.floor((i * DT + 6) / 24);
const hm = h => { h %= 24; const m = Math.round(h % 1 * 60); return Math.floor(h) + 'h' + (m ? String(m).padStart(2, '0') : ''); };
const quando = i => DIAS[dia(i)] + ', ' + hm(horaDe(i));
const EST = { sem: ['Sem bateria', 'compra tudo da rede', '--sem'], ref: ['Referência', 'bateria com horário fixo', '--ref'], prop: ['Proposta', 'decide por regras a cada 15 minutos', '--prop'] };
const CTL = {
  cap: ['Capacidade da bateria', 'kWh', 60, 720, 20, 'Quanta energia ela guarda.'], pot: ['Potência da bateria', 'kW', 20, 200, 5, 'Quão rápido ela carrega e fornece.'],
  contingencia: ['Reserva para emergências', '%', 20, 80, 5, 'Abaixo dela, a proposta para de usar a bateria enquanto há rede.'], normal: ['Reserva normal', '%', 20, 80, 5, 'Só tem efeito se for maior que a reserva para emergências.'],
  limite: ['Limite de compra', 'kW', 60, 180, 5, 'Acima dele, a proposta usa a bateria.'], ponta: ['Preço no horário caro', 'R$/kWh', 0.82, 2.5, 0.02, 'A proposta só trata como caro a partir de R$ 1,20.'],
  fixa: ['Preço da energia', 'R$/kWh', 0.3, 1.5, 0.05, 'Igual o dia todo.'], inicial: ['Carga no início da semana', '%', 20, 90, 1, 'Bateria na segunda às 6h.'],
  falha: ['Duração da falha', 'h', 0.5, 8, 0.5, 'Começa na quinta às 17h30.'], solar: ['Quantidade de painéis', '% do original', 0, 200, 10, '200% é o dobro.'],
  pico: ['Tamanho do pico', 'kW a mais', 0, 200, 10, 'Consumo extra na quarta, das 14h às 16h.'], disp: ['Aparelhos conectados', 'aparelhos', 100, 5000, 100, 'Sensores e medidores da rede IoE.']
};
const MET = {
  custo: ['Custo da semana', 'R$', 0], ponta: ['Energia comprada no horário caro', 'kWh', 0], pico: ['Maior compra da rede', 'kW', 0], dispCrit: ['Carga crítica atendida durante a falha', '%', 0],
  fCrit: ['Carga crítica não atendida', 'kWh', 1], fNao: ['Carga não crítica cortada', 'kWh', 1], fvUso: ['Energia solar aproveitada', '%', 1], soc7: ['Carga da bateria às 7h de segunda', '%', 0],
  socMin: ['Menor carga da bateria (SoC mínimo)', '%', 1], socFim: ['Carga da bateria no fim da semana', '%', 1], ciclos: ['Ciclos da bateria', '', 2], p95: ['Tempo de resposta (95% das decisões ficam abaixo)', 'ms', 0], infra: ['Energia gasta pelos equipamentos', 'kWh', 0]
};
const tem = c => ['custo', ...(c > 'C02' ? ['ponta'] : []), 'pico', ...(c === 'C05' ? ['dispCrit', 'fCrit', 'fNao'] : []), ...(c === 'C06' ? ['fvUso'] : []), ...(c === 'C07' ? ['soc7'] : []), ...(c !== 'C01' ? ['socMin', 'socFim', 'ciclos'] : []), ...(c === 'C08' ? ['p95', 'infra'] : [])];
const un = (k, v, d = MET[k][2]) => v === null ? 'sem bateria' : MET[k][1] === 'R$' ? 'R$\u00a0' + fmt(v, d) : fmt(v, d) + (MET[k][1] === '%' ? '%' : MET[k][1] ? '\u00a0' + MET[k][1] : '');
const cv = (k, v) => { const [, u, , , s] = CTL[k]; return u === 'R$/kWh' ? 'R$ ' + fmt(v, 2) : fmt(v, s % 1 ? 1 : 0) + (u[0] === '%' ? '' : ' ') + u; };
const sim = (c, p) => { const s = perfil(c, p), r = {}, m = {}; for (const q of PAR[c]) { r[q] = simular(s, q, p); m[q] = metricas(r[q], s, p, q); m[q].soc7 = r[q][3].soc; if (q === 'sem') m[q].socMin = m[q].socFim = m[q].ciclos = null; } return { c, p, s, r, m }; };

const st = { c: 'C05', v: 'entender', k: 0, p: padrao('C05'), u: 'falha', i: 341, z: 'dia' };
let O, T, timer = null, anim = null;
const H = () => HIST[st.c];

function cena(S, q, i) {
  const x = S.r[q][i], s = S.s[i], cor = `var(${EST[q][2]})`, W = v => 2 + Math.min(16, v / 10);
  const fx = (d, v, c) => v >= .05 ? `<path class="fl" d="${d}" stroke="${c}" stroke-width="${W(v)}"/>` : `<path d="${d}" fill="none" stroke="var(--line)" stroke-width="1.5"/>`;
  const caixa = (Y, n, v, t) => { const f = v / t; return `<rect x="268" y="${Y}" width="128" height="84" fill="var(--zone)" stroke="var(--line)"/><rect x="268" y="${Y + 76}" width="${128 * f}" height="8" fill="${cor}"/><text x="278" y="${Y + 23}" font-size="15" font-weight="600">${n}</text><text x="278" y="${Y + 44}" font-size="15">${fmt(v)} de ${fmt(t)} kW</text><text x="278" y="${Y + 65}" font-size="14" style="fill:var(--soft)">${f > .995 ? 'atendidas' : f < .005 ? 'desligadas' : fmt(f * 100) + '% atendidas'}</text>`; };
  const sc = x.crit - x.fCrit, sn = x.nao - x.fNao, fv = S.c === 'C06', b = x.carga > .05 ? 1 : x.desc > .05 ? -1 : 0, y = x.soc / 100;
  return `<svg viewBox="0 0 400 258" role="img" aria-label="${EST[q][0]}: rede ${fmt(x.rede)} kW${q === 'sem' ? '' : ', bateria ' + fmt(x.soc) + '%'}">` + fx('M92 52H190', x.rede, 'var(--soft)') + (fv ? fx('M92 134H190', x.fv, 'var(--sun)') : '') + (q === 'sem' ? '' : fx(b > 0 ? 'M190 214H92' : 'M92 214H190', x.carga + x.desc, cor)) + fx('M202 62H268', sc, cor) + fx('M202 200H268', sn, cor) +
    `<rect x="190" y="20" width="12" height="222" fill="var(--ink)"/><g stroke="${s.rede ? 'var(--ink)' : 'var(--soft)'}" stroke-width="2.5" fill="none" stroke-linejoin="round" stroke-linecap="round" ${s.rede ? '' : 'opacity=".55"'}><path d="M30 84L44 22H52L66 84M24 36H72M28 50H68M39 45L61 62M57 45L35 62M35 62L64 80M61 62L32 80"/></g>${s.rede ? '' : '<circle cx="70" cy="76" r="12" fill="var(--off)" stroke="var(--bg)" stroke-width="3"/><path d="M65.5 71.5L74.5 80.5M74.5 71.5L65.5 80.5" stroke="var(--on)" stroke-width="2.5" stroke-linecap="round"/>'}<text x="98" y="36" font-size="15" font-weight="600">Rede</text><text x="98" y="76" font-size="15">${s.rede ? fmt(x.rede) + ' kW' : 'sem energia'}</text>` +
    (fv ? `<path d="M18 156L30 116H80L68 156Z" fill="var(--sun)"/><path d="M24 136H74M46 116L34 156M63 116L51 156" stroke="var(--bg)" stroke-width="2"/><text x="98" y="119" font-size="15" font-weight="600">Solar</text><text x="98" y="159" font-size="15">${fmt(x.fv)} de ${fmt(s.fv)}</text>` : '') +
    (q === 'sem' ? '' : `<rect x="38" y="174" width="20" height="7" fill="var(--ink)"/><rect x="20" y="181" width="56" height="70" rx="4" fill="var(--bg)" stroke="var(--ink)" stroke-width="2.5"/><rect x="24" y="${247 - 62 * y}" width="48" height="${62 * y}" fill="${cor}"/><text x="98" y="194" font-size="15" font-weight="600">Bateria ${fmt(x.soc)}%</text><text x="96" y="244" font-size="13.5">${b > 0 ? 'guarda ' + fmt(x.carga) + ' kW' : b < 0 ? 'usa ' + fmt(x.desc) + ' kW' : 'parada'}</text>`) + caixa(20, 'Críticas', sc, x.crit) + caixa(158, 'Não críticas', sn, x.nao) + '</svg>';
}
function caminho(q, n) {
  const t = p95(q, n), cor = `var(${EST[q][2]})`, no = (x, a, on) => `<circle cx="${x}" cy="60" r="${on ? 22 : 14}" fill="${on ? cor : 'var(--bg)'}" stroke="${on ? cor : 'var(--line)'}" stroke-width="2"/><text x="${x}" y="106" text-anchor="middle" font-size="15" ${on ? 'font-weight="600"' : 'style="fill:var(--soft)"'}>${a}</text>`, fim = q === 'prop' ? 196 : 346;
  return `<svg viewBox="0 0 400 196" role="img" aria-label="${EST[q][0]}: até ${fmt(t)} ms"><path d="M50 60H346" stroke="var(--line)" stroke-width="2"/><path class="fl" d="M50 60H${fim - 22}" stroke="${cor}" stroke-width="8"/>${no(50, 'Aparelhos', true)}${no(196, q === 'prop' ? 'Fog decide' : 'Fog', q === 'prop')}${no(346, q === 'prop' ? 'Nuvem' : 'Nuvem decide', q === 'ref')}<rect x="28" y="134" width="${344 * t / 660}" height="14" fill="${cor}"/><text x="28" y="180" font-size="19" font-weight="600">até ${fmt(t)} ms</text></svg>`;
}
function barras(el, S, base) {
  const k = H().ind, qs = PAR[S.c], v = qs.map(q => S.m[q][k]), max = MET[k][1] === '%' ? 100 : Math.max(...v, 1e-9);
  el.innerHTML = `<h3>${MET[k][0]}</h3>` + qs.map((q, j) => `<div class="bar"><span>${EST[q][0]}</span><div><i style="--c:var(${EST[q][2]});width:${Math.max(0, v[j] / max) * 68}%"></i><b>${un(k, v[j])}</b></div></div>`).join('') + (base ? `<small>Com os valores originais: ${qs.map(q => EST[q][0].toLowerCase() + ' ' + un(k, base.m[q][k])).join(', ')}.</small>` : '');
}
const chave = (c, t) => PAR[c].map(q => `<span style="--c:var(${EST[q][2]})"><i></i>${EST[q][0]}</span>`).join('') + (t === 'rede' && c > 'C02' ? '<span style="--c:var(--soft)"><i style="border-top-style:dotted"></i>Consumo</span>' : '') + (t === 'rede' && c === 'C06' ? '<span style="--c:var(--sun)"><i style="border-top-style:dashed"></i>Solar disponível</span>' : '');

const ML = 40, MR = 12, jan = (i, z) => { if (z === 'semana') return [0, N]; const d = dia(i); return [Math.max(0, d * 96 - 24), Math.min(N, d * 96 + 72)]; };
function graf(el, S, tipo, i, z, marcas = []) {
  const [a, b] = jan(i, z), w = el.clientWidth || 600, h = +el.getAttribute('height'), soc = tipo === 'soc', c = S.c, qs = PAR[c].filter(q => !soc || q !== 'sem');
  let max = 100, pas = 25;
  if (!soc) { let t = 0; for (let j = a; j < b; j++) { for (const q of qs) t = Math.max(t, S.r[q][j].rede, S.r[q][j].ped); if (c === 'C06') t = Math.max(t, S.s[j].fv); } pas = t > 240 ? 100 : 50; max = Math.ceil(t / pas) * pas; }
  const X = j => ML + (j - a) / (b - a) * (w - ML - MR), Y = v => h - 26 - v / max * (h - 46);
  let o = '', ini = 0, tp = null;
  for (let j = a; j <= b; j++) { const s = S.s[j], t = j < b ? !s.rede ? 'falha' : c === 'C04' && j >= 224 && j < 232 ? 'pico' : s.ponta && c > 'C02' ? 'caro' : null : null;
    if (t !== tp) { if (tp) { const l = X(j) - X(ini); o += `<rect x="${X(ini)}" y="20" width="${l}" height="${h - 46}" fill="var(${tp === 'caro' ? '--sun' : '--ref'})" opacity=".15"/>`; if (z !== 'semana' && l > 30 && !marcas.length) o += `<text x="${X(ini) + l / 2}" y="13" text-anchor="middle" font-size="13">${tp}</text>`; } ini = j; tp = t; } }
  for (let v = 0; v <= max; v += pas) o += `<path d="M${ML} ${Y(v)}H${w - MR}" stroke="var(--line)"/><text x="${ML - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="13" style="fill:var(--soft)">${v}</text>`;
  if (z !== 'semana') { for (let j = a; j <= b; j++) { const g = 6 + j * DT - 24 * dia(a); if (g % (w < 420 ? 6 : 3) === 0) o += `<text x="${X(j)}" y="${h - 6}" text-anchor="${j === b ? 'end' : 'middle'}" font-size="13" style="fill:var(--soft)">${g}h</text>`; } }
  else for (let d = 0; d < 7; d++) o += `<text x="${X(d * 96 + 28)}" y="${h - 6}" text-anchor="middle" font-size="13" style="fill:var(--soft)">${DIAS[d].slice(0, 3)}</text><path d="M${X(d * 96 + 72)} 20V${h - 26}" stroke="var(--line)"/>`;
  const deg = f => { let d = 'M' + X(a) + ' ' + Y(f(a)); for (let j = a; j < b; j++) d += 'V' + Y(f(j)).toFixed(1) + 'H' + X(j + 1).toFixed(1); return d; };
  const lin = q => { let d = `M${X(a)} ${Y(S.r[q][a].soc0)}`; for (let j = a; j < b; j++) d += `L${X(j + 1).toFixed(1)} ${Y(S.r[q][j].soc).toFixed(1)}`; return d; };
  o += '<g fill="none" stroke-width="2">' + (!soc && c > 'C02' ? `<path d="${deg(j => S.r.ref[j].ped)}" stroke="var(--soft)" stroke-dasharray="2 3"/>` : '') + (!soc && c === 'C06' ? `<path d="${deg(j => S.s[j].fv)}" stroke="var(--sun)" stroke-dasharray="6 4"/>` : '') + qs.map(q => `<path d="${soc ? lin(q) : deg(j => S.r[q][j].rede)}" stroke="var(${EST[q][2]})"/>`).join('') + '</g>';
  if (soc) for (const [v, t] of [[20, 'mínimo'], ...(S.r.prop ? [[S.p.contingencia, 'reserva']] : [])]) if (v === 20 && t === 'mínimo' || v > 28) o += `<path d="M${ML} ${Y(v)}H${w - MR}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".55"/><text x="${ML + 5}" y="${Y(v) - 4}" font-size="13" style="paint-order:stroke;stroke:var(--bg);stroke-width:4px">${t} ${v}%</text>`;
  if (i !== null && z) o += `<path d="M${X(i + .5)} 20V${h - 26}" stroke="var(--ink)" stroke-width="1.5"/>`;
  let ult = -99; marcas.forEach((j, k) => { const x = Math.max(X(j + .5), ult + 22), on = k === st.k; ult = x; o += `<circle cx="${x}" cy="10" r="10" fill="${on ? 'var(--ink)' : 'var(--bg)'}" stroke="var(--ink)"/><text x="${x}" y="14.5" text-anchor="middle" font-size="13" font-weight="600" style="fill:${on ? 'var(--bg)' : 'var(--ink)'}">${k + 1}</text>`; });
  el.innerHTML = o;
}
function curva(el, c, p, k, m) {
  const [n, u, a, b, s] = CTL[k], tot = Math.round((b - a) / s), sal = Math.max(1, Math.ceil(tot / 36)), qs = PAR[c], pts = [];
  for (let j = 0; j <= tot; j = j < tot ? Math.min(tot, j + sal) : tot + 1) { const v = +(a + j * s).toFixed(4); if (m === 'p95') pts.push([v, ...qs.map(q => p95(q, v))]); else { const r = sim(c, { ...p, [k]: v }).m; pts.push([v, ...qs.map(q => r[q][m])]); } }
  const at = m === 'p95' ? qs.map(q => p95(q, p[k])) : (r => qs.map(q => r[q][m]))(sim(c, p).m), ys = pts.flatMap(x => x.slice(1)).concat(at), w = el.clientWidth || 600, h = +el.getAttribute('height');
  let lo = Math.min(...ys), hi = Math.max(...ys); if (MET[m][1] === '%') { lo = 0; hi = 100; } if (m !== 'custo') lo = 0; if (hi - lo < 1e-6) hi = lo + 1;
  const br = (hi - lo) / 4, e = 10 ** Math.floor(Math.log10(br)), ps = MET[m][1] === '%' ? 25 : [1, 2, 5, 10].map(x => x * e).find(x => x >= br * .999); lo = Math.floor(lo / ps + 1e-9) * ps; hi = Math.ceil(hi / ps - 1e-9) * ps;
  const L = 58, X = v => L + (v - a) / (b - a) * (w - L - 16), Y = v => h - 48 - (v - lo) / (hi - lo) * (h - 78); let o = `<text x="0" y="13" font-size="14">${MET[m][1]}</text>`;
  for (let v = lo; v <= hi + ps / 9; v += ps) o += `<path d="M${L} ${Y(v)}H${w - 16}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="13" style="fill:var(--soft)">${fmt(v, ps < 1 ? 1 : 0)}</text>`;
  for (let j = 0; j <= 4; j++) { const v = a + (b - a) * j / 4; o += `<text x="${X(v)}" y="${h - 26}" text-anchor="${j === 4 ? 'end' : 'middle'}" font-size="13" style="fill:var(--soft)">${fmt(v, u === 'R$/kWh' ? 2 : (b - a) / 4 % 1 ? 1 : 0)}</text>`; }
  const x0 = X(p[k]), dir = x0 > w * .7; o += `<text x="${w - 16}" y="${h - 5}" text-anchor="end" font-size="14">${n} (${u})</text><path d="M${x0} 24V${h - 48}" stroke="var(--ink)" stroke-dasharray="4 4"/><text x="${x0 + (dir ? -6 : 6)}" y="22" text-anchor="${dir ? 'end' : 'start'}" font-size="13">agora</text>`;
  qs.forEach((q, j) => { o += `<path d="M${pts.map(x => X(x[0]).toFixed(1) + ' ' + Y(x[j + 1]).toFixed(1)).join('L')}" fill="none" stroke="var(${EST[q][2]})" stroke-width="2"/><circle cx="${x0}" cy="${Y(at[j])}" r="5" fill="var(${EST[q][2]})" stroke="var(--bg)" stroke-width="2"/>`; });
  el.innerHTML = o; return pts;
}
const dif = (k, a, b) => a === null || b === null ? '' : Math.abs(b - a) < 1e-6 ? 'igual' : (b > a ? '+' : '−') + (MET[k][1] === '%' ? fmt(Math.abs(b - a), 1) + ' p.p.' : a > 1e-6 ? fmt(Math.abs(b / a - 1) * 100, Math.abs(b / a - 1) < .01 ? 2 : 1) + '%' : un(k, Math.abs(b - a)));
const indic = S => { const qs = PAR[S.c]; return `<thead><tr><th>Indicador</th>${qs.map(q => `<th>${EST[q][0]}</th>`).join('')}${qs[1] ? '<th>Diferença</th>' : ''}</tr></thead><tbody>` + tem(S.c).map(k => `<tr><td>${MET[k][0]}</td>${qs.map(q => `<td>${un(k, S.m[q][k])}</td>`).join('')}${qs[1] ? `<td>${dif(k, S.m[qs[0]][k], S.m[qs[1]][k])}</td>` : ''}</tr>`).join('') + '</tbody>'; };

const titG = { rede: 'Compra da rede naquele dia (kW)', soc: 'Carga da bateria naquele dia (%)', lat: 'Tempo de resposta conforme crescem os aparelhos' };
function quadro(i) {
  const h = H(), s = h.s[st.k], lat = h.g === 'lat', n = s[3]?.disp;
  $('ep').className = 'par' + (PAR[st.c][1] ? '' : ' um');
  $('ep').innerHTML = PAR[st.c].map(q => `<figure style="--c:var(${EST[q][2]})"><figcaption><b>${EST[q][0]}</b><span>${lat ? q === 'prop' ? 'decide perto dos aparelhos' : 'decide na nuvem' : EST[q][1]}</span></figcaption>${lat ? caminho(q, n) : cena(O, q, i)}</figure>`).join('');
  if (lat) curva($('eg'), 'C08', { ...O.p, disp: n }, 'disp', 'p95'); else graf($('eg'), O, h.g, i, 'dia', h.s.map(x => x[0]));
}
function entender() {
  const h = H(), s = h.s[st.k], lat = h.g === 'lat';
  $('q').textContent = h.q; $('a').textContent = h.a; barras($('eb'), O);
  $('pt').textContent = `${st.k + 1} de ${h.s.length}. ${s[1]}`; $('px').textContent = s[2];
  $('ant').disabled = st.k === 0; $('prox').disabled = st.k === h.s.length - 1;
  $('en').textContent = lat ? 'Fog é um computador local, entre os aparelhos e a nuvem.' : `Momento: ${quando(s[0])}. Cargas críticas não podem parar. As não críticas podem esperar.`;
  $('egt').textContent = titG[h.g]; $('ek').innerHTML = chave(st.c, h.g); $('li').textContent = h.l;
  const cs = Object.keys(HIST), pr = cs[(cs.indexOf(st.c) + 1) % 8]; $('seg').textContent = 'Próxima situação: ' + HIST[pr].n; $('seg').dataset.c = pr;
  quadro(s[0]);
}
function passo(k) {
  const de = H().s[st.k][0], ate = H().s[k][0], ir = k > st.k && ate > de && !matchMedia('(prefers-reduced-motion:reduce)').matches; clearInterval(anim); st.k = k;
  if (!ir) return entender(); entender(); let i = de; const p = Math.max(1, Math.ceil((ate - de) / 22)); quadro(i);
  anim = setInterval(() => { i = Math.min(ate, i + p); quadro(i); if (i >= ate) clearInterval(anim); }, 60);
}

function controles() {
  const h = H(), bl = k => { const [n, , a, b, s, t] = CTL[k]; return `<div><label for="p-${k}">${n}<output id="o-${k}"></output></label><input type="range" id="p-${k}" data-k="${k}" min="${a}" max="${b}" step="${s}"><small>${t}</small></div>`; };
  $('perg').innerHTML = h.t.map((t, j) => `<button data-j="${j}">${t[0]}</button>`).join(''); $('sl').innerHTML = h.ctl.map(bl).join(''); $('sl2').innerHTML = h.mais.map(bl).join(''); $('mais').hidden = !h.mais.length;
}
function testar() {
  const h = H(), pd = padrao(st.c), m = h.ind, qs = PAR[st.c], q = qs[qs.length - 1], mu = [...h.ctl, ...h.mais].filter(k => st.p[k] !== pd[k]);
  T = sim(st.c, st.p); if (!CTL[st.u] || ![...h.ctl, ...h.mais].includes(st.u)) st.u = h.ctl[0];
  [...h.ctl, ...h.mais].forEach(k => { $('p-' + k).value = st.p[k]; $('o-' + k).textContent = cv(k, st.p[k]); });
  $('volta').disabled = !mu.length; barras($('tb'), T, mu.length ? O : null);
  const a = O.m[q], b = T.m[q], igual = tem(st.c).every(k => a[k] === b[k] || Math.abs(a[k] - b[k]) < 1e-6);
  $('tx').textContent = !mu.length ? 'Estes são os valores do TCC. Mude algo para comparar.' : igual ? `Nada mudou para a ${EST[q][0].toLowerCase()}. Nesta situação, esse valor não chega a influenciar nenhuma decisão.` : Math.abs(a[m] - b[m]) < 1e-6 ? `Este indicador não mudou para a ${EST[q][0].toLowerCase()}. ${m === 'custo' ? '' : `O custo da semana foi de ${un('custo', a.custo)} para ${un('custo', b.custo)}.`}` : `Para ${q === 'sem' ? 'quem não tem bateria' : 'a ' + EST[q][0].toLowerCase()}, o valor foi de ${un(m, a[m])} para ${un(m, b[m])}.` + (m !== 'custo' && m !== 'p95' ? ` O custo da semana foi de ${un('custo', a.custo)} para ${un('custo', b.custo)}.` : '');
  $('tdia').hidden = h.g === 'lat'; if (h.g !== 'lat') { $('tgt').textContent = titG[h.g]; $('tk').innerHTML = chave(st.c, h.g); graf($('tg'), T, h.g, h.s[1][0], ''); }
  $('tst').textContent = 'Se mudar só: ' + CTL[st.u][0].toLowerCase();
  const pts = curva($('ts'), st.c, st.p, st.u, m), j = qs.length, p0 = pts[0], p1 = pts[pts.length - 1], ys = pts.map(x => x[j]);
  $('tsx').textContent = `${MET[m][0].replace(' (95% das decisões ficam abaixo)', '')}, ${EST[q][0].toLowerCase()}: ` + (Math.max(...ys) - Math.min(...ys) < 1e-6 ? 'não muda em nenhum ponto da faixa.' : `${un(m, p0[j])} com ${cv(st.u, p0[0])} e ${un(m, p1[j])} com ${cv(st.u, p1[0])}.`);
  $('tt').innerHTML = indic(T);
}

function regras(x, s) {
  const p = O.p, alta = s.tar >= TARIFA_ALTA;
  return [['A rede caiu?', s.rede ? 'A rede está disponível.' : `Corta as não críticas. A bateria fornece ${fmt(x.desc)} kW às críticas.`], ['Sobra energia solar?', x.sobra > 0 ? `Sobram ${fmt(x.sobra)} kW. ` + (x.regra === 1 ? `Guarda ${fmt(x.carga)} kW.` : 'Mas a bateria já está cheia.') : 'Não há sobra.'],
    [`Bateria abaixo da reserva de ${p.contingencia}%?`, `Carga antes da decisão: ${fmt(x.soc0, 1)}%.` + (x.regra === 2 ? alta ? ' Preço alto, então só preserva.' : ` Recarrega com ${fmt(x.carga)} kW.` : '')], ['Preço alto ou consumo acima do limite?', `Preço R$ ${fmt(s.tar, 2)}. Consumo líquido ${fmt(x.resid)} kW, limite ${p.limite} kW.` + (x.regra === 3 ? ` A bateria fornece ${fmt(x.desc)} kW.` : '')],
    ['Preço baixo e bateria abaixo de 85%?', x.regra === 4 ? `Carrega com ${fmt(x.carga)} kW.` : `Baixo é até R$ 0,60. Agora: R$ ${fmt(s.tar, 2)}.`], ['Ainda acima do limite?', x.regra === 5 ? `Adia ${fmt(x.fNao)} kW não críticos.` : 'Consumo dentro do limite.'], ['Nenhuma das anteriores', 'Mantém a bateria como está.']];
}
const falaRef = x => x.regra === 'falha' ? 'sem rede, usa a bateria para tudo, sem prioridade' : x.regra === 'carga' ? `carrega com ${fmt(x.carga)} kW, pela programação de 0h a 5h` : x.regra === 'descarga' ? `fornece ${fmt(x.desc)} kW, pela programação de 18h a 21h` : 'fora do horário programado, a bateria fica parada';
function detalhes() {
  const i = st.i, s = O.s[i], pr = O.r.prop?.[i], rf = O.r.ref?.[i];
  $('dt').textContent = `${st.c}: ${H().n}`; $('tempo').value = i; $('tempo').setAttribute('aria-valuetext', quando(i)); $('dh').textContent = quando(i) + `, R$ ${fmt(s.tar, 2)}/kWh` + (s.rede ? '' : ', sem rede');
  $('dref').textContent = rf ? 'Referência: ' + falaRef(rf) + '.' : `Sem bateria: compra ${fmt(O.r.sem[i].rede)} kW da rede.`;
  $('dregras').hidden = !pr; if (pr) $('regras').innerHTML = regras(pr, s).map((g, k) => `<li class="${k === pr.regra ? 'agiu' : k > pr.regra ? 'fora' : ''}"><b>${g[0]}</b><em>${k === pr.regra ? 'agiu' : k < pr.regra ? 'não agiu' : 'não avaliada'}</em>${k <= pr.regra ? `<small>${g[1]}</small>` : ''}</li>`).join('');
  $('dk').innerHTML = chave(st.c, 'rede'); $('vd').setAttribute('aria-pressed', st.z === 'dia'); $('vs').setAttribute('aria-pressed', st.z === 'semana');
  graf($('g1'), O, 'rede', i, st.z); $('dsoc').hidden = st.c === 'C01'; if (st.c !== 'C01') graf($('g2'), O, 'soc', i, st.z);
  if ($('det').open) tabela();
}
function tabela() {
  const [a, b] = jan(st.i, 'dia'), qs = PAR[st.c], qb = qs.filter(q => q !== 'sem'); let o = '';
  for (let j = a; j < b; j++) o += `<tr><td>${hm(O.s[j].h)}</td>${qs.map(q => `<td>${fmt(O.r[q][j].rede, 1)}</td>`).join('')}${qb.map(q => `<td>${fmt(O.r[q][j].soc, 1)}</td>`).join('')}</tr>`;
  $('tab').innerHTML = `<thead><tr><th>Hora</th>${qs.map(q => `<th>${EST[q][0]}: rede, kW</th>`).join('')}${qb.map(q => `<th>${EST[q][0]}: bateria, %</th>`).join('')}</tr></thead><tbody>${o}</tbody>`;
}
const para = () => { clearInterval(timer); timer = null; $('play').textContent = 'Rodar'; };
const vai = i => { st.i = Math.max(0, Math.min(N - 1, i)); detalhes(); };

const VER = ['entender', 'testar', 'detalhes'];
const desenha = () => ({ entender, testar, detalhes })[st.v]();
function tela() {
  O = sim(st.c, padrao(st.c));
  document.querySelectorAll('#cens button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === st.c)); VER.forEach(v => { $(v).hidden = v !== st.v; $('v-' + v).setAttribute('aria-pressed', v === st.v); });
  controles(); $('res').innerHTML = indic(O); desenha();
}
const troca = c => { clearInterval(anim); para(); st.c = c; st.k = 0; st.p = padrao(c); st.u = HIST[c].ctl[0]; st.i = HIST[c].s[1][0]; };
const rota = () => { const m = location.hash.toLowerCase().match(/^#(c0[1-8])-(entender|testar|detalhes)$/); if (!m) return false; const c = m[1].toUpperCase(); if (c === st.c && m[2] === st.v) return false; if (c !== st.c) troca(c); st.v = m[2]; return true; };
const abre = (c, v) => { clearInterval(anim); para(); if (c !== st.c) troca(c); st.v = v; tela(); try { location.hash = c.toLowerCase() + '-' + v; } catch { } };

$('cens').innerHTML = Object.keys(HIST).map(c => `<button data-c="${c}">${HIST[c].n}</button>`).join('');
$('cens').addEventListener('click', e => { const b = e.target.closest('button'); if (b) abre(b.dataset.c, st.v); });
VER.forEach(v => $('v-' + v).addEventListener('click', () => abre(st.c, v)));
$('ant').addEventListener('click', () => passo(st.k - 1)); $('prox').addEventListener('click', () => passo(st.k + 1));
$('irteste').addEventListener('click', () => { abre(st.c, 'testar'); $('v-testar').scrollIntoView(); });
$('seg').addEventListener('click', e => { abre(e.currentTarget.dataset.c, 'entender'); $('v-entender').scrollIntoView(); });
$('testar').addEventListener('input', e => { const k = e.target.dataset.k; if (k) { st.p[k] = +e.target.value; st.u = k; testar(); } });
$('perg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const p = H().t[b.dataset.j][1]; st.p = { ...padrao(st.c), ...p }; st.u = Object.keys(p)[0]; testar(); });
$('volta').addEventListener('click', () => { st.p = padrao(st.c); testar(); });
$('tempo').addEventListener('input', e => { para(); vai(+e.target.value); }); $('menos').addEventListener('click', () => { para(); vai(st.i - 1); }); $('mais15').addEventListener('click', () => { para(); vai(st.i + 1); });
$('play').addEventListener('click', () => { if (timer) return para(); if (st.i >= N - 1) st.i = 0; $('play').textContent = 'Pausar'; timer = setInterval(() => st.i >= N - 1 ? para() : vai(st.i + 1), 220); });
$('vd').addEventListener('click', () => { st.z = 'dia'; detalhes(); }); $('vs').addEventListener('click', () => { st.z = 'semana'; detalhes(); }); $('det').addEventListener('toggle', tabela);
const noG = e => { const g = $('g1').getBoundingClientRect(), [a, b] = jan(st.i, st.z), f = (e.clientX - g.left - ML) / (g.width - ML - MR); return f < 0 || f > 1 ? null : Math.min(b - 1, a + Math.floor(f * (b - a))); };
$('graf').addEventListener('pointermove', e => { const j = noG(e), d = $('dica'); d.hidden = j === null; if (j === null) return;
  d.innerHTML = `${quando(j)}<br>` + PAR[st.c].map(q => `${EST[q][0]}: ${fmt(O.r[q][j].rede)} kW${q === 'sem' ? '' : `, bateria ${fmt(O.r[q][j].soc)}%`}`).join('<br>');
  const g = $('graf').getBoundingClientRect(), x = e.clientX - g.left; d.style.left = Math.max(0, Math.min(g.width - d.offsetWidth, x > g.width / 2 ? x - d.offsetWidth - 14 : x + 14)) + 'px'; });
$('graf').addEventListener('pointerleave', () => { $('dica').hidden = true; }); $('graf').addEventListener('click', e => { const j = noG(e); if (j !== null) { para(); vai(j); } });
addEventListener('hashchange', () => { if (rota()) tela(); });

$('conf').innerHTML = '<thead><tr><th>Cenário e indicador</th><th>Aqui</th><th>Gravado</th><th>Média de 30</th></tr></thead><tbody>' + Object.keys(HIST).map(c => { const k = { C05: 'fCrit', C07: 'socMin' }[c] || HIST[c].ind, q = PAR[c][PAR[c].length - 1], g = GRAVADO[c][q][k]; return `<tr><td>${c}, ${EST[q][0].toLowerCase()}: ${MET[k][0].toLowerCase().replace('soc', 'SoC').replace(' (95% das decisões ficam abaixo)', '')}</td><td>${un(k, sim(c, padrao(c)).m[q][k], 2)}</td><td>${un(k, g[0], 2)}</td><td>${un(k, g[1], 2)}</td></tr>`; }).join('') + '</tbody>';
const inicia = d => { if (d?.c && HIST[d.c] && d.p) Object.assign(st, d, { p: { ...padrao(d.c), ...d.p } }); rota(); tela(); let w = 0; const ro = new ResizeObserver(() => { const n = document.body.clientWidth; if (n !== w) { w = n; desenha(); } }); ro.observe(document.body); };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ ...st }));
if (hot?.ready) hot.ready(inicia); else inicia(hot?.data);
}
