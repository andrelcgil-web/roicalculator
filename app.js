/* ---------------------------------------------------------------
   Netlify Identity — portão de login
   Cada usuário convidado (André, Sergio, ou um cliente futuro) tem
   sua própria conta. Não há necessidade de mexer aqui para adicionar
   gente nova: isso é feito em Site settings > Identity > Invite users,
   direto no painel do Netlify.
------------------------------------------------------------------ */
const gateEl = document.getElementById('gate');
const appEl = document.getElementById('app');
const userEmailEl = document.getElementById('user-email');

function showApp(user) {
  gateEl.classList.add('hidden');
  appEl.classList.remove('hidden');
  userEmailEl.textContent = user && user.email ? user.email : '';
}
function showGate() {
  appEl.classList.add('hidden');
  gateEl.classList.remove('hidden');
}

if (window.netlifyIdentity) {
  netlifyIdentity.on('init', user => { if (user) { showApp(user); carregarListaSalvos(); } else { showGate(); } });
  netlifyIdentity.on('login', user => { showApp(user); netlifyIdentity.close(); carregarListaSalvos(); });
  netlifyIdentity.on('logout', () => showGate());
  netlifyIdentity.init();
} else {
  // Ambiente local sem o widget carregado (ex: abrindo o arquivo direto no navegador)
  showApp({ email: 'modo local — sem login' });
  document.getElementById('lista-salvos').innerHTML =
    '<p class="lista-vazia">Cálculos salvos só funcionam no site publicado (precisam do login).</p>';
}

document.getElementById('btn-login').addEventListener('click', () => {
  if (window.netlifyIdentity) netlifyIdentity.open('login');
});
document.getElementById('btn-logout').addEventListener('click', () => {
  if (window.netlifyIdentity) netlifyIdentity.logout();
});

/* ---------------------------------------------------------------
   Configurações avançadas (colapsável)
------------------------------------------------------------------ */
document.getElementById('btn-adv').addEventListener('click', () => {
  document.getElementById('adv-panel').classList.toggle('hidden');
});

/* ---------------------------------------------------------------
   Motor de cálculo
   Reproduz a lógica da planilha de análise de custo (adesivo x
   componente mecânico), generalizada para qualquer aplicação:
   custo de material = (insumo consumível + componente fixo) x produção
   desperdício incide só sobre o insumo consumível
   payback = capex / (economia do primeiro ano / 12)
   TIR e VPL a partir do fluxo de caixa anual
------------------------------------------------------------------ */

function readRawScenario(scenario) {
  const col = document.querySelector(`.compare-col[data-scenario="${scenario}"]`);
  const val = sel => col.querySelector(sel).value;
  return {
    insumoNome: val('.in-insumo-nome'),
    embalagemCusto: val('.in-embalagem-custo'),
    embalagemQtd: val('.in-embalagem-qtd'),
    usoPeca: val('.in-uso-peca'),
    desperdicio: val('.in-desperdicio'),
    componenteNome: val('.in-componente-nome'),
    componenteCusto: val('.in-componente-custo'),
    maoObra: val('.in-mao-obra'),
    qualidade: val('.in-qualidade'),
    equipamento: val('.in-equipamento')
  };
}

function applyRawScenario(scenario, data) {
  if (!data) return;
  const col = document.querySelector(`.compare-col[data-scenario="${scenario}"]`);
  const set = (sel, v) => { if (v !== undefined && v !== null) col.querySelector(sel).value = v; };
  set('.in-insumo-nome', data.insumoNome);
  set('.in-embalagem-custo', data.embalagemCusto);
  set('.in-embalagem-qtd', data.embalagemQtd);
  set('.in-uso-peca', data.usoPeca);
  set('.in-desperdicio', data.desperdicio);
  set('.in-componente-nome', data.componenteNome);
  set('.in-componente-custo', data.componenteCusto);
  set('.in-mao-obra', data.maoObra);
  set('.in-qualidade', data.qualidade);
  set('.in-equipamento', data.equipamento);
}

function readTopFields() {
  return {
    cliente: document.getElementById('in-cliente').value,
    aplicacao: document.getElementById('in-aplicacao').value,
    producaoAnual: document.getElementById('in-producao').value,
    anos: document.getElementById('in-anos').value,
    taxa: document.getElementById('in-taxa').value,
    reajuste: document.getElementById('in-reajuste').value
  };
}

function applyTopFields(data) {
  if (!data) return;
  const set = (id, v) => { if (v !== undefined && v !== null) document.getElementById(id).value = v; };
  set('in-cliente', data.cliente);
  set('in-aplicacao', data.aplicacao);
  set('in-producao', data.producaoAnual);
  set('in-anos', data.anos);
  set('in-taxa', data.taxa);
  set('in-reajuste', data.reajuste);
}

function readScenario(scenario) {
  const raw = readRawScenario(scenario);
  const embalagemCusto = parseFloat(raw.embalagemCusto) || 0;
  const embalagemQtd = parseFloat(raw.embalagemQtd) || 0;
  const usoPeca = parseFloat(raw.usoPeca) || 0;
  const desperdicioPct = (parseFloat(raw.desperdicio) || 0) / 100;
  const componenteCusto = parseFloat(raw.componenteCusto) || 0;
  const maoObra = parseFloat(raw.maoObra) || 0;
  const qualidade = parseFloat(raw.qualidade) || 0;
  const equipamento = parseFloat(raw.equipamento) || 0;

  const custoUnitInsumo = embalagemQtd > 0 ? embalagemCusto / embalagemQtd : 0;
  const custoInsumoPorPeca = custoUnitInsumo * usoPeca;

  return {
    custoInsumoPorPeca,
    componenteCusto,
    maoObra,
    qualidade,
    equipamento,
    desperdicioPct
  };
}

function scenarioAnnualCosts(s, producaoAnual) {
  const material = (s.custoInsumoPorPeca + s.componenteCusto) * producaoAnual;
  const desperdicio = s.custoInsumoPorPeca * producaoAnual * s.desperdicioPct;
  return {
    material,
    maoObra: s.maoObra,
    qualidade: s.qualidade,
    desperdicio,
    total: material + s.maoObra + s.qualidade + desperdicio
  };
}

function buildCashFlows(atual, proposta, producaoAnual, anos, reajustePct) {
  // Ano 0: diferença de investimento em equipamento (proposta - atual)
  const capexDiff = proposta.equipamento - atual.equipamento;
  const flows = [-capexDiff];

  for (let ano = 1; ano <= anos; ano++) {
    const fator = Math.pow(1 + reajustePct, ano - 1);
    const custoAtual = scenarioAnnualCosts(atual, producaoAnual);
    const custoProposta = scenarioAnnualCosts(proposta, producaoAnual);
    // mão de obra reajusta ano a ano; material/qualidade/desperdício assumidos estáveis
    const totalAtual = custoAtual.material + custoAtual.qualidade + custoAtual.desperdicio + custoAtual.maoObra * fator;
    const totalProposta = custoProposta.material + custoProposta.qualidade + custoProposta.desperdicio + custoProposta.maoObra * fator;
    flows.push(totalAtual - totalProposta);
  }
  return flows;
}

function npv(rate, flows) {
  return flows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + rate, t), 0);
}

function irr(flows) {
  // Bisseção — robusta o suficiente para um fluxo com 1 investimento inicial
  // seguido de economias positivas, que é o caso de uso desta calculadora.
  let lo = -0.9999, hi = 10;
  let fLo = npv(lo, flows), fHi = npv(hi, flows);
  if (fLo === 0) return lo;
  if (fHi === 0) return hi;
  if ((fLo > 0) === (fHi > 0)) return null; // sem raiz no intervalo => não aplicável
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid, flows);
    if (Math.abs(fMid) < 1e-9) return mid;
    if ((fMid > 0) === (fLo > 0)) { lo = mid; fLo = fMid; } else { hi = mid; }
  }
  return (lo + hi) / 2;
}

function fmtBRL(v) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}
function fmtPct(v) {
  return (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
}

function renderTable(atual, proposta, producaoAnual) {
  const ca = scenarioAnnualCosts(atual, producaoAnual);
  const cp = scenarioAnnualCosts(proposta, producaoAnual);
  const rows = [
    ['Material (insumo + componente)', ca.material, cp.material],
    ['Mão de obra', ca.maoObra, cp.maoObra],
    ['Qualidade / falhas', ca.qualidade, cp.qualidade],
    ['Desperdício', ca.desperdicio, cp.desperdicio],
    ['Total anual', ca.total, cp.total]
  ];
  const tbody = document.querySelector('#tbl-comparativo tbody');
  tbody.innerHTML = '';
  rows.forEach(([label, a, p]) => {
    const diff = a - p;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${label}</td><td>${fmtBRL(a)}</td><td>${fmtBRL(p)}</td>
      <td class="${diff >= 0 ? 'diff-positive' : 'diff-negative'}">${fmtBRL(diff)}</td>`;
    tbody.appendChild(tr);
  });
}

function renderChart(flows) {
  const chart = document.getElementById('chart');
  chart.innerHTML = '';
  let acumulado = 0;
  const acumulados = flows.map(f => (acumulado += f));
  const maxAbs = Math.max(...acumulados.map(Math.abs), 1);
  acumulados.forEach((v, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'chart-bar-wrap';
    const bar = document.createElement('div');
    bar.className = 'chart-bar' + (v < 0 ? ' negative' : '');
    const heightPct = Math.max((Math.abs(v) / maxAbs) * 100, 3);
    bar.style.height = heightPct + '%';
    const label = document.createElement('span');
    label.className = 'chart-label';
    label.textContent = i === 0 ? 'Ano 0' : 'Ano ' + i;
    wrap.appendChild(bar);
    wrap.appendChild(label);
    chart.appendChild(wrap);
  });
}

let ultimoResultado = null; // preenchido a cada clique em "Calcular economia", usado ao salvar

document.getElementById('btn-calc').addEventListener('click', () => {
  const producaoAnual = parseFloat(document.getElementById('in-producao').value) || 0;
  const anos = parseInt(document.getElementById('in-anos').value) || 5;
  const taxa = (parseFloat(document.getElementById('in-taxa').value) || 0) / 100;
  const reajuste = (parseFloat(document.getElementById('in-reajuste').value) || 0) / 100;

  const atual = readScenario('atual');
  const proposta = readScenario('proposta');

  const flows = buildCashFlows(atual, proposta, producaoAnual, anos, reajuste);
  const capexDiff = proposta.equipamento - atual.equipamento;
  const economiaAno1 = flows[1] || 0;

  const paybackMeses = capexDiff > 0 && economiaAno1 > 0 ? capexDiff / (economiaAno1 / 12) : null;
  const taxaRetorno = irr(flows);
  const valorPresente = npv(taxa, flows);

  document.getElementById('out-economia').textContent = fmtBRL(economiaAno1);
  document.getElementById('out-payback').textContent = paybackMeses ? paybackMeses.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' meses' : '—';
  document.getElementById('out-tir').textContent = taxaRetorno === null ? 'não aplicável' : fmtPct(taxaRetorno);
  document.getElementById('out-vpl').textContent = fmtBRL(valorPresente);

  ultimoResultado = { economiaAno1, paybackMeses, tir: taxaRetorno, vpl: valorPresente };

  renderTable(atual, proposta, producaoAnual);
  renderChart(flows);

  const resultadoEl = document.getElementById('resultado');
  resultadoEl.classList.remove('hidden');
  if (resultadoEl.scrollIntoView) resultadoEl.scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('btn-print').addEventListener('click', () => window.print());

/* ---------------------------------------------------------------
   Salvar / listar / carregar / apagar cálculos
   Cada usuário logado só vê os próprios cálculos — o isolamento é
   feito no servidor (netlify/functions), não aqui no navegador.
------------------------------------------------------------------ */

async function getJwt() {
  if (!window.netlifyIdentity) throw new Error('login indisponível neste ambiente');
  const user = netlifyIdentity.currentUser();
  if (!user) throw new Error('não autenticado');
  return await user.jwt();
}

function setSalvarStatus(msg, isError) {
  const el = document.getElementById('salvar-status');
  el.textContent = msg;
  el.classList.remove('hidden');
  el.classList.toggle('erro', !!isError);
}

document.getElementById('btn-salvar').addEventListener('click', async () => {
  if (!ultimoResultado) {
    setSalvarStatus('Calcule a economia antes de salvar.', true);
    return;
  }
  const payload = {
    cliente: document.getElementById('in-cliente').value,
    aplicacao: document.getElementById('in-aplicacao').value,
    inputs: {
      top: readTopFields(),
      atual: readRawScenario('atual'),
      proposta: readRawScenario('proposta')
    },
    resultado: ultimoResultado
  };
  setSalvarStatus('Salvando…', false);
  try {
    const jwt = await getJwt();
    const resp = await fetch('/.netlify/functions/save-calculo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'falha ao salvar');
    setSalvarStatus('Cálculo salvo.', false);
    carregarListaSalvos();
  } catch (err) {
    setSalvarStatus('Não foi possível salvar: ' + err.message, true);
  }
});

async function carregarListaSalvos() {
  const container = document.getElementById('lista-salvos');
  if (!window.netlifyIdentity || !netlifyIdentity.currentUser()) {
    container.innerHTML = '<p class="lista-vazia">Entre para ver seus cálculos salvos.</p>';
    return;
  }
  container.innerHTML = '<p class="lista-vazia">Carregando…</p>';
  try {
    const jwt = await getJwt();
    const resp = await fetch('/.netlify/functions/listar-calculos', {
      headers: { Authorization: `Bearer ${jwt}` }
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'falha ao carregar');
    renderListaSalvos(data.registros || []);
  } catch (err) {
    container.innerHTML = `<p class="lista-vazia">Não foi possível carregar: ${err.message}</p>`;
  }
}

function renderListaSalvos(registros) {
  const container = document.getElementById('lista-salvos');
  if (!registros.length) {
    container.innerHTML = '<p class="lista-vazia">Nenhum cálculo salvo ainda.</p>';
    return;
  }
  container.innerHTML = '';
  registros.forEach(reg => {
    const row = document.createElement('div');
    row.className = 'salvo-row';
    const data = reg.criadoEm ? new Date(reg.criadoEm).toLocaleDateString('pt-BR') : '';
    const temEconomia = reg.resultado && typeof reg.resultado.economiaAno1 === 'number';
    const economia = temEconomia ? fmtBRL(reg.resultado.economiaAno1) + '/ano' : 'sem resultado';
    row.innerHTML = `
      <div class="salvo-info">
        <strong>${escapeHtml(reg.cliente || 'Sem nome')}</strong>
        <span>${escapeHtml(reg.aplicacao || '')}</span>
        <span class="salvo-meta">${data} · economia ${economia}</span>
      </div>
      <div class="salvo-actions">
        <button class="btn btn-ghost btn-sm" data-action="carregar" data-id="${reg.id}">Carregar</button>
        <button class="btn btn-ghost btn-sm" data-action="apagar" data-id="${reg.id}">Apagar</button>
      </div>`;
    container.appendChild(row);
  });

  container.querySelectorAll('[data-action="carregar"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const reg = registros.find(r => r.id === btn.dataset.id);
      if (reg) carregarRegistroNoFormulario(reg);
    });
  });
  container.querySelectorAll('[data-action="apagar"]').forEach(btn => {
    btn.addEventListener('click', () => apagarRegistro(btn.dataset.id));
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function carregarRegistroNoFormulario(reg) {
  if (reg.inputs) {
    applyTopFields(reg.inputs.top);
    applyRawScenario('atual', reg.inputs.atual);
    applyRawScenario('proposta', reg.inputs.proposta);
  }
  document.getElementById('btn-calc').click();
}

async function apagarRegistro(id) {
  if (!confirm('Apagar este cálculo salvo?')) return;
  try {
    const jwt = await getJwt();
    const resp = await fetch('/.netlify/functions/apagar-calculo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ id })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'falha ao apagar');
    carregarListaSalvos();
  } catch (err) {
    alert('Não foi possível apagar: ' + err.message);
  }
}
