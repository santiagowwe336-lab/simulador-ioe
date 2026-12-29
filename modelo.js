// Porte de simulate() e compute_metrics() (simulador_ioe.py) para o navegador.
// A ordem das regras e os valores padrão são os mesmos do código do TCC.
const PADRAO = { cap: 240, pot: 90, contingencia: 40, normal: 30, limite: 135, ponta: 1.38, falha: 3, solar: 100, inicial: 60, fixa: 0.75, pico: 90, disp: 250 };
const padrao = c => ({ ...PADRAO, inicial: c === 'C07' ? 22 : 60, disp: c === 'C08' ? 2500 : 250 });
// Estratégias comparadas em cada cenário, como no TCC.
const PAR = { C01: ['sem'], C02: ['sem', 'ref'], C03: ['ref', 'prop'], C04: ['ref', 'prop'], C05: ['ref', 'prop'], C06: ['ref', 'prop'], C07: ['ref', 'prop'], C08: ['ref', 'prop'] };
const N = 672, DT = 0.25, SOC_MIN = 0.2, SOC_MAX = 0.9, EFIC = 0.95, TARIFA_ALTA = 1.2, LIM_CARGA = 110;
// Consumo da infraestrutura (kW) e latência (ms): coeficientes hipotéticos do TCC, não medições.
const infraKw = (q, n) => n * 0.0015 + Math.ceil(n / 125) * 0.035 + (q === 'prop' ? 1.1 + n * 0.00035 : 0.75 + n * 0.00055);
const p95 = (q, n) => q === 'prop' ? 42 + 0.028 * n + 1.645 * (7 + 0.0025 * n) : 165 + 0.085 * n + 1.645 * (18 + 0.004 * n);
const horaDe = i => (6 + i * DT) % 24;

function perfil(cen, p) {
  const ini = 334, fim = ini + Math.round(p.falha / DT), out = [];
  for (let i = 0; i < N; i++) {
    const h = horaDe(i), extra = cen === 'C04' && i >= 224 && i < 232 ? p.pico : 0, d = BASE.demanda[i] + extra;
    const ant = out.slice(-4).map(s => s.d);
    const ponta = h >= 17.5 && h < 20.5;
    out.push({
      h, ponta, d,
      crit: BASE.demanda[i] * (h >= 18 || h < 6 ? 0.46 : 0.4) + extra * 0.2,
      prev: ant.length ? ant.reduce((a, b) => a + b, 0) / ant.length : d,
      fv: cen === 'C06' ? BASE.solar[i] * p.solar / 100 : 0,
      tar: cen < 'C03' ? p.fixa : ponta ? p.ponta : h >= 22 || h < 6 ? 0.55 : 0.82,
      rede: !(cen === 'C05' && i >= ini && i < fim)
    });
  }
  return out;
}

function simular(serie, quem, p) {
  const prop = quem === 'prop', infra = infraKw(quem, p.disp), cont = p.contingencia / 100, norm = p.normal / 100;
  let E = p.inicial / 100 * p.cap;
  return serie.map(s => {
    const crit = s.crit + infra, nao = s.d - s.crit, ped = crit + nao, soc0 = E / p.cap;
    const maxDesc = Math.max(0, Math.min(p.pot, (E - SOC_MIN * p.cap) * EFIC / DT));
    const maxCarga = Math.max(0, Math.min(p.pot, (SOC_MAX * p.cap - E) / (EFIC * DT)));
    let corte = 0;
    if (prop) corte = !s.rede ? nao : Math.min(Math.max(0, Math.max(0, ped - s.fv) - maxDesc - p.limite), 0.25 * nao);
    const carga = ped - corte, fvCarga = Math.min(s.fv, carga), resid = carga - fvCarga, sobra = Math.max(0, s.fv - fvCarga);
    let qc = 0, qd = 0, daRede = false, regra;
    if (quem === 'sem') regra = 'sem';
    else if (!prop) {
      if (!s.rede) { qd = resid; regra = 'falha'; }
      else if (s.h < 5 && soc0 < 0.85) { qc = 35; daRede = true; regra = 'carga'; }
      else if (s.h >= 18 && s.h < 21 && soc0 > SOC_MIN) { qd = Math.min(35, resid); regra = 'descarga'; }
      else regra = 'nada';
    } else if (!s.rede) { qd = resid; regra = 0; }
    else if (sobra > 0 && soc0 < SOC_MAX) { qc = Math.min(p.pot, sobra); regra = 1; }
    else if (soc0 < cont) {
      if (s.tar < TARIFA_ALTA) { qc = Math.min(60, Math.max(0, LIM_CARGA - resid)); daRede = true; }
      regra = 2;
    } else if ((s.tar >= TARIFA_ALTA || resid > p.limite || s.prev + infra > p.limite) && soc0 > norm) {
      qd = s.tar >= TARIFA_ALTA ? Math.min(p.pot, resid) : Math.min(p.pot, Math.max(0, resid - p.limite));
      regra = 3;
    } else if (s.tar <= 0.6 && soc0 < 0.85) { qc = 55; daRede = true; regra = 4; }
    else regra = corte > 0 ? 5 : 6;

    let c = Math.min(qc, maxCarga), redeBat = 0;
    const desc = Math.min(qd, maxDesc, resid);
    let fvBat = 0;
    if (c > 0) {
      fvBat = prop ? Math.min(sobra, c) : 0;
      if (s.rede && daRede) redeBat = Math.min(c - fvBat, Math.max(0, LIM_CARGA - Math.max(0, resid - desc)));
      c = fvBat + redeBat;
    }
    E = Math.min(SOC_MAX * p.cap, Math.max(SOC_MIN * p.cap, E + EFIC * c * DT - desc * DT / EFIC));
    const falta = s.rede ? 0 : Math.max(0, resid - desc);
    const fCrit = s.rede ? 0 : prop ? Math.min(falta, crit) : falta * crit / ped;
    const fNao = s.rede ? corte : prop ? corte + Math.max(0, falta - crit) : falta - fCrit;
    return { ped, crit, nao, prev: s.prev + infra, soc0: soc0 * 100, soc: E / p.cap * 100, regra, resid, sobra,
      rede: (s.rede ? Math.max(0, resid - desc) : 0) + redeBat, carga: c, desc, fv: fvCarga + fvBat, fvPerdida: s.fv - fvCarga - fvBat, fCrit, fNao };
  });
}

function metricas(r, serie, p, quem) {
  const soma = f => r.reduce((a, x, i) => a + f(x, serie[i]), 0) * DT;
  const critFalha = soma((x, s) => s.rede ? 0 : x.crit), fCrit = soma(x => x.fCrit), disp = soma((x, s) => s.fv);
  return {
    custo: soma((x, s) => x.rede * s.tar), ponta: soma((x, s) => s.ponta ? x.rede : 0), pico: Math.max(...r.map(x => x.rede)),
    energia: soma(x => x.rede), socMin: Math.min(p.inicial, ...r.map(x => x.soc)), socFim: r[N - 1].soc,
    fCrit, dispCrit: critFalha ? 100 * (1 - fCrit / critFalha) : 100, fNao: soma(x => x.fNao),
    fvUso: disp ? 100 * soma(x => x.fv) / disp : 0, ciclos: soma(x => x.desc) / p.cap, p95: p95(quem, p.disp), infra: 168 * infraKw(quem, p.disp)
  };
}
