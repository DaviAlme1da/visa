/* ═══════════════════════════════════════════════════════════════
   VISA LONDRINA — app.js
   Frontend que consome a API Spring Boot em http://localhost:8080
   Endpoints:
     GET    /api/processos
     POST   /api/processos              { cnpj, nomeEmpresa }
     GET    /api/processos/:id
     GET    /api/processos/:id/documentos
     POST   /api/processos/:id/documentos  multipart { tipo, arquivo }
     POST   /api/contrato-social/validar   multipart { arquivo }
═══════════════════════════════════════════════════════════════ */

const API = 'http://localhost:8080';

// ═══════════════════════════════════════════════════
//   AUTH — Basic Auth via sessionStorage
//   Sem alterar o backend: apenas injeta o header
//   Authorization em toda chamada autenticada.
// ═══════════════════════════════════════════════════

/** Retorna o token Base64 salvo na session, ou null se não logado */
function getToken() {
  return sessionStorage.getItem('visa_token') || null;
}
/** Role do usuário logado: ANALISTA | EMPRESA | ADMIN */
function getRole() {
  return sessionStorage.getItem('visa_role') || 'EMPRESA';
}
/** Nome de exibição: capitaliza o username */
function getDisplayName() {
  const u = sessionStorage.getItem('visa_user') || 'usuário';
  return u.charAt(0).toUpperCase() + u.slice(1);
}
/** Redireciona para login e limpa sessão */
function fazerLogout() {
  sessionStorage.clear();
  window.location.href = 'login.html';
}
/**
 * Guarda-rota: se não há token, manda pro login.
 * Chamado antes de qualquer renderização.
 */
function requireAuth() {
  if (!getToken()) {
    window.location.href = 'login.html';
    return false;
  }
  return true;
}
/**
 * Atualiza avatar, nome e badge de role no sidebar.
 * Esconde itens de nav que o role atual não pode acessar.
 */
function aplicarUIDoUsuario() {
  const role = getRole();
  const name = getDisplayName();

  // avatar com as iniciais
  const initials = name.slice(0, 2).toUpperCase();
  const avatar = document.getElementById('userAvatar');
  const nameEl = document.getElementById('userName');
  const roleEl = document.getElementById('userRoleLabel');

  if (avatar) avatar.textContent = initials;
  if (nameEl) nameEl.textContent = name;
  if (roleEl) {
    const badges = { ANALISTA: 'Analista Sanitário', EMPRESA: 'Empresa / Estabelecimento', ADMIN: 'Administrador' };
    roleEl.textContent = badges[role] || role;
  }

  // esconde itens de nav por role
  document.querySelectorAll('[data-roles]').forEach(el => {
    const allowed = el.dataset.roles.split(',');
    if (!allowed.includes(role)) {
      el.style.display = 'none';
    }
  });
}

// ── estado global ──
const state = {
  currentPage: 'dashboard',
  processos: [],
  loading: false,
};

// ── utilidades ──
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function fmt(v) {
  if (v == null) return '—';
  const d = new Date(v);
  if (isNaN(d)) return v;
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function fmtCnpj(c) {
  if (!c) return '—';
  return c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
}
function toastMsg(msg, tipo = 'default', dur = 4000) {
  const container = $('#toastContainer');
  const t = document.createElement('div');
  t.className = `toast ${tipo}`;
  const icons = { success: '✓', error: '✗', warning: '⚠', default: 'ℹ' };
  t.innerHTML = `<span>${icons[tipo] || 'ℹ'}</span><span class="toast-msg">${msg}</span>`;
  container.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = '.3s'; setTimeout(() => t.remove(), 300); }, dur);
}

function statusLabel(s) {
  const map = {
    AGUARDANDO_DOCUMENTOS: ['status-aguardando', 'Aguardando docs.'],
    EM_ANALISE:            ['status-em-analise', 'Em análise'],
    APROVADO:              ['status-aprovado',   'Aprovado'],
    REPROVADO:             ['status-reprovado',  'Reprovado'],
    AGUARDANDO_CORRECAO:   ['status-alertas',    'Aguard. correção'],
  };
  const [cls, txt] = map[s] || ['status-pendente', s];
  return `<span class="badge-status ${cls}">${txt}</span>`;
}
function statusDocLabel(s) {
  const map = {
    PENDENTE:    ['status-pendente',   'Pendente'],
    APROVADO:    ['status-aprovado',   'Aprovado'],
    REPROVADO:   ['status-reprovado',  'Reprovado'],
    COM_ALERTAS: ['status-alertas',    'Com alertas'],
  };
  const [cls, txt] = map[s] || ['status-pendente', s];
  return `<span class="badge-status ${cls}">${txt}</span>`;
}
function tipoDocLabel(t) {
  const map = {
    CONTRATO_SOCIAL:                    'Contrato Social',
    ALVARA_SANITARIO:                   'Alvará Sanitário',
    LICENCA_FUNCIONAMENTO:              'Licença de Funcionamento',
    CERTIFICADO_RESPONSABILIDADE_TECNICA: 'Cert. Resp. Técnica',
    MANUAL_BOAS_PRATICAS:               'Manual de Boas Práticas',
    OUTRO:                              'Outro',
  };
  return map[t] || t;
}

// ── navegação ──
function navigateTo(page, event) {
  if (event) event.preventDefault();
  state.currentPage = page;
  $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  const labels = {
    'dashboard':        'Painel Geral',
    'processos':        'Processos',
    'novo-processo':    'Novo Processo',
    'validar-contrato': 'Validar Contrato Social',
    'fila-analise':     'Fila de Análise',
    'indicadores':      'Indicadores',
  };
  $('#topbarBreadcrumb').textContent = labels[page] || page;
  renderPage(page);

  // fecha sidebar no mobile ao navegar
  if (window.innerWidth <= 900) closeSidebar();
}

function openSidebar()  { $('#sidebar').classList.add('open'); }
function closeSidebar() { $('#sidebar').classList.remove('open'); }
$('#sidebarToggle').addEventListener('click', closeSidebar);

function renderPage(page) {
  const content = $('#pageContent');
  switch (page) {
    case 'dashboard':       renderDashboard(content);      break;
    case 'processos':       renderProcessos(content);      break;
    case 'novo-processo':   renderNovoProcesso(content);   break;
    case 'validar-contrato': renderValidarContrato(content); break;
    case 'fila-analise':    renderFilaAnalise(content);    break;
    case 'indicadores':     renderIndicadores(content);    break;
    default:                content.innerHTML = '<p>Página não encontrada.</p>';
  }
}

// ═══════════════════════════
//   API CALLS  (com Basic Auth automático)
// ═══════════════════════════

/** Headers base injetados em toda requisição autenticada */
function authHeaders(extra = {}) {
  const token = getToken();
  const headers = { ...extra };
  if (token) headers['Authorization'] = `Basic ${token}`;
  return headers;
}

async function apiGet(path) {
  const res = await fetch(`${API}${path}`, {
    headers: authHeaders(),
  });
  // 401 = sessão expirada / token inválido
  if (res.status === 401) { fazerLogout(); return; }
  if (!res.ok) throw new Error(`Erro ${res.status}`);
  return res.json();
}
async function apiPost(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  if (res.status === 401) { fazerLogout(); return; }
  const data = await res.json();
  if (!res.ok) throw new Error(data.mensagem || `Erro ${res.status}`);
  return data;
}
async function apiPostForm(path, formData) {
  // FormData com Basic Auth — NÃO define Content-Type (o browser seta o boundary)
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
  if (res.status === 401) { fazerLogout(); return; }
  const data = await res.json();
  if (!res.ok) throw new Error(data.mensagem || `Erro ${res.status}`);
  return data;
}

// ═══════════════════════════
//  DASHBOARD
// ═══════════════════════════
async function renderDashboard(el) {
  el.innerHTML = dashboardSkeleton();
  let processos = [];
  try {
    const data = await apiGet('/api/processos');
    processos = data.processos || [];
    state.processos = processos;
  } catch (e) {
    // modo demo quando backend offline
    processos = mockProcessos();
    state.processos = processos;
  }

  const total      = processos.length;
  const aguardando = processos.filter(p => p.status === 'AGUARDANDO_DOCUMENTOS').length;
  const emAnalise  = processos.filter(p => p.status === 'EM_ANALISE').length;
  const aprovados  = processos.filter(p => p.status === 'APROVADO').length;
  const reprovados = processos.filter(p => p.status === 'REPROVADO').length;

  el.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Bem-vinda, Ana.</h1>
      <p class="page-subtitle">Vigilância Sanitária de Londrina — Painel de controle</p>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="11" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="11" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/></svg>
        </div>
        <div class="stat-label">Total de Processos</div>
        <div class="stat-value">${total}</div>
        <div class="stat-delta">todos os registros</div>
      </div>
      <div class="stat-card amber">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 3v7l4 2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/></svg>
        </div>
        <div class="stat-label">Aguardando Docs.</div>
        <div class="stat-value">${aguardando}</div>
        <div class="stat-delta">pendentes de envio</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M5 3h10a1 1 0 011 1v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z" stroke="currentColor" stroke-width="1.5"/><path d="M7 8h6M7 11h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        </div>
        <div class="stat-label">Em Análise</div>
        <div class="stat-value">${emAnalise}</div>
        <div class="stat-delta">com IA em revisão</div>
      </div>
      <div class="stat-card green">
        <div class="stat-icon">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M4 10l4 4 8-8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/></svg>
        </div>
        <div class="stat-label">Aprovados</div>
        <div class="stat-value">${aprovados}</div>
        <div class="stat-delta"><strong>${total ? Math.round(aprovados/total*100) : 0}%</strong> de aprovação</div>
      </div>
    </div>

    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <span class="card-title">Processos Recentes</span>
          <span class="card-action" onclick="navigateTo('processos')">Ver todos →</span>
        </div>
        <div class="table-wrap">
          ${processos.length === 0 ? emptyTable() : `
          <table>
            <thead><tr>
              <th>Empresa</th><th>CNPJ</th><th>Status</th><th>Data</th>
            </tr></thead>
            <tbody>
              ${processos.slice(0, 6).map(p => `
                <tr onclick="abrirProcesso(${p.id})">
                  <td class="font-semibold">${p.nomeEmpresa}</td>
                  <td class="text-gray text-sm">${fmtCnpj(p.cnpj)}</td>
                  <td>${statusLabel(p.status)}</td>
                  <td class="text-gray text-sm">${fmt(p.criadoEm)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>`}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <span class="card-title">Distribuição de Status</span>
        </div>
        <div class="bar-chart">
          ${barItem('Aguardando Documentos', aguardando, total, 'amber')}
          ${barItem('Em Análise',            emAnalise,  total, '')}
          ${barItem('Aprovados',             aprovados,  total, 'green')}
          ${barItem('Reprovados',            reprovados, total, 'red')}
        </div>

        <div class="mt-6">
          <div class="card-title mb-4">Ações Rápidas</div>
          <div class="flex gap-2" style="flex-wrap:wrap">
            <button class="btn btn-primary btn-sm" onclick="navigateTo('novo-processo')">+ Novo Processo</button>
            <button class="btn btn-ghost btn-sm" onclick="navigateTo('validar-contrato')">Validar Contrato</button>
            <button class="btn btn-secondary btn-sm" onclick="navigateTo('fila-analise')">Ver Fila</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function barItem(label, val, total, cls) {
  const pct = total > 0 ? Math.round(val / total * 100) : 0;
  return `
    <div class="bar-item">
      <div class="bar-label-row">
        <span class="bar-label-name">${label}</span>
        <span class="bar-label-value">${val} <small class="text-gray">(${pct}%)</small></span>
      </div>
      <div class="bar-track"><div class="bar-fill ${cls}" style="width:${pct}%"></div></div>
    </div>`;
}

function dashboardSkeleton() {
  return `<div class="page-header"><div class="skeleton" style="width:240px;height:32px;margin-bottom:6px"></div><div class="skeleton" style="width:320px;height:16px"></div></div>
  <div class="stats-grid">${Array(4).fill('<div class="stat-card"><div class="skeleton" style="height:80px"></div></div>').join('')}</div>`;
}

function emptyTable() {
  return `<div class="empty-state" style="padding:40px 0">
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><rect x="8" y="8" width="32" height="32" rx="4" stroke="#9CA3AF" stroke-width="2"/><path d="M16 20h16M16 28h10" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round"/></svg>
    <h3>Nenhum processo encontrado</h3>
    <p>Crie o primeiro processo para começar.</p>
  </div>`;
}

// ═══════════════════════════
//  PROCESSOS
// ═══════════════════════════
async function renderProcessos(el) {
  el.innerHTML = `<div class="page-header"><h1 class="page-title">Processos</h1><p class="page-subtitle">Todos os processos de licenciamento sanitário</p></div>
  <div class="skeleton" style="height:400px;border-radius:16px"></div>`;

  let processos = [];
  try {
    const data = await apiGet('/api/processos');
    processos = data.processos || [];
    state.processos = processos;
  } catch {
    processos = mockProcessos();
    state.processos = processos;
  }

  el.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Processos</h1>
      <p class="page-subtitle">Total de <strong>${processos.length}</strong> processos registrados</p>
    </div>

    <div class="card">
      <div class="search-row">
        <div class="search-wrap">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" stroke-width="1.4"/><path d="M10 10l3 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
          <input class="search-input" id="searchInput" placeholder="Buscar por empresa ou CNPJ..." oninput="filtrarProcessos()" />
        </div>
        <select class="filter-select" id="statusFilter" onchange="filtrarProcessos()">
          <option value="">Todos os status</option>
          <option value="AGUARDANDO_DOCUMENTOS">Aguardando docs.</option>
          <option value="EM_ANALISE">Em análise</option>
          <option value="APROVADO">Aprovado</option>
          <option value="REPROVADO">Reprovado</option>
          <option value="AGUARDANDO_CORRECAO">Aguard. correção</option>
        </select>
        <button class="btn btn-primary btn-sm" onclick="navigateTo('novo-processo')">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          Novo
        </button>
      </div>

      <div class="table-wrap">
        <table id="tabelaProcessos">
          <thead><tr>
            <th>#</th><th>Empresa</th><th>CNPJ</th><th>Docs.</th><th>Status</th><th>Criado em</th><th></th>
          </tr></thead>
          <tbody id="tbodyProcessos">
            ${renderLinhasProcessos(processos)}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderLinhasProcessos(lista) {
  if (!lista.length) return `<tr><td colspan="7">${emptyTable()}</td></tr>`;
  return lista.map(p => `
    <tr onclick="abrirProcesso(${p.id})" style="cursor:pointer">
      <td class="text-gray text-sm">#${p.id}</td>
      <td class="font-semibold">${p.nomeEmpresa}</td>
      <td class="text-gray text-sm">${fmtCnpj(p.cnpj)}</td>
      <td><span class="badge-status status-em-analise">${p.totalDocumentos} doc${p.totalDocumentos !== 1 ? 's' : ''}</span></td>
      <td>${statusLabel(p.status)}</td>
      <td class="text-gray text-sm">${fmt(p.criadoEm)}</td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); abrirProcesso(${p.id})">Abrir</button>
      </td>
    </tr>
  `).join('');
}

function filtrarProcessos() {
  const busca  = $('#searchInput').value.toLowerCase();
  const status = $('#statusFilter').value;
  const filtrado = state.processos.filter(p => {
    const textOk   = !busca  || p.nomeEmpresa.toLowerCase().includes(busca) || p.cnpj.includes(busca);
    const statusOk = !status || p.status === status;
    return textOk && statusOk;
  });
  $('#tbodyProcessos').innerHTML = renderLinhasProcessos(filtrado);
}

// ── Abre modal de processo ──
async function abrirProcesso(id) {
  const overlay = $('#modalOverlay');
  const content = $('#modalContent');
  overlay.classList.add('open');

  content.innerHTML = `<div class="modal-header"><span class="modal-title">Carregando...</span>
    <button class="modal-close" onclick="closeModal()">✕</button></div>
    <div class="modal-body"><div class="skeleton" style="height:240px;border-radius:12px"></div></div>`;

  try {
    const [processo, docs] = await Promise.all([
      apiGet(`/api/processos/${id}`).catch(() => state.processos.find(p => p.id === id) || mockProcesso(id)),
      apiGet(`/api/processos/${id}/documentos`).catch(() => mockDocs()),
    ]);

    const docReq = ['CONTRATO_SOCIAL', 'ALVARA_SANITARIO', 'LICENCA_FUNCIONAMENTO'];
    const progresso = docReq.filter(t => docs.find(d => d.tipo === t)).length;

    content.innerHTML = `
      <div class="modal-header">
        <span class="modal-title">Processo #${processo.id}</span>
        <button class="modal-close" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="processo-header">
          <div class="processo-empresa">${processo.nomeEmpresa}</div>
          <div class="processo-cnpj">CNPJ: ${fmtCnpj(processo.cnpj)}</div>
          <div class="processo-meta">
            <div class="processo-meta-item">
              <div class="processo-meta-label">Status</div>
              <div class="processo-meta-value">${processo.status.replace(/_/g, ' ')}</div>
            </div>
            <div class="processo-meta-item">
              <div class="processo-meta-label">Criado em</div>
              <div class="processo-meta-value">${fmt(processo.criadoEm)}</div>
            </div>
            <div class="processo-meta-item">
              <div class="processo-meta-label">Documentos</div>
              <div class="processo-meta-value">${progresso}/3 obrigatórios</div>
            </div>
          </div>
        </div>

        <div class="card-title mb-4">Documentos enviados (${docs.length})</div>
        ${docs.length === 0
          ? `<div class="empty-state" style="padding:30px 0"><h3>Nenhum documento enviado</h3><p>Envie os documentos obrigatórios abaixo.</p></div>`
          : `<div class="doc-list">
              ${docs.map(d => `
                <div class="doc-item">
                  <div class="doc-icon">
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 2h7l4 4v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" stroke="currentColor" stroke-width="1.4"/><path d="M11 2v4h4" stroke="currentColor" stroke-width="1.4"/></svg>
                  </div>
                  <div class="doc-info">
                    <div class="doc-name">${tipoDocLabel(d.tipo)}</div>
                    <div class="doc-meta">${d.nomeArquivo} • ${fmt(d.enviadoEm)}</div>
                    ${d.observacao ? `<div class="doc-meta" style="color:var(--amber-600)">${d.observacao}</div>` : ''}
                  </div>
                  <div>${statusDocLabel(d.status)}</div>
                </div>
              `).join('')}
            </div>`}

        <div class="mt-6">
          <div class="card-title mb-4">Enviar Documento</div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Tipo de Documento <span>*</span></label>
              <select class="form-control" id="modalTipoDoc">
                <option value="">Selecione...</option>
                <option value="CONTRATO_SOCIAL">Contrato Social</option>
                <option value="ALVARA_SANITARIO">Alvará Sanitário</option>
                <option value="LICENCA_FUNCIONAMENTO">Licença de Funcionamento</option>
                <option value="CERTIFICADO_RESPONSABILIDADE_TECNICA">Cert. Resp. Técnica</option>
                <option value="MANUAL_BOAS_PRATICAS">Manual de Boas Práticas</option>
                <option value="OUTRO">Outro</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Arquivo <span>*</span></label>
              <input type="file" class="form-control" id="modalArquivo" accept=".pdf,.png,.jpg,.jpeg" style="padding:8px 12px;height:auto" />
            </div>
          </div>
          <div class="mt-3" id="modalUploadFeedback"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal()">Fechar</button>
        <button class="btn btn-primary" onclick="enviarDocumentoModal(${processo.id})">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2v9M4 8l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Enviar Documento
        </button>
      </div>
    `;
  } catch (e) {
    content.innerHTML = `<div class="modal-header"><span class="modal-title">Erro</span>
      <button class="modal-close" onclick="closeModal()">✕</button></div>
      <div class="modal-body"><p class="text-gray">Não foi possível carregar o processo: ${e.message}</p></div>`;
  }
}

async function enviarDocumentoModal(processoId) {
  const tipo    = $('#modalTipoDoc').value;
  const arquivo = $('#modalArquivo').files[0];
  const feedback = $('#modalUploadFeedback');

  if (!tipo)    { toastMsg('Selecione o tipo de documento.', 'warning'); return; }
  if (!arquivo) { toastMsg('Selecione um arquivo.', 'warning'); return; }

  feedback.innerHTML = `<div class="result-box warning"><div class="result-header">⏳ Enviando e processando...</div></div>`;

  const fd = new FormData();
  fd.append('tipo', tipo);
  fd.append('arquivo', arquivo);

  try {
    const doc = await apiPostForm(`/api/processos/${processoId}/documentos`, fd);
    feedback.innerHTML = `
      <div class="result-box ${doc.status === 'APROVADO' ? 'success' : doc.status === 'COM_ALERTAS' ? 'warning' : 'error'}">
        <div class="result-header">
          ${doc.status === 'APROVADO' ? '✅ Documento Aprovado' : doc.status === 'COM_ALERTAS' ? '⚠️ Aprovado com Alertas' : '❌ Documento Reprovado'}
        </div>
        <div class="result-body">
          <strong>${tipoDocLabel(doc.tipo)}</strong> — ${doc.nomeArquivo}
          ${doc.observacao ? `<br><small style="color:var(--amber-600)">${doc.observacao}</small>` : ''}
        </div>
      </div>`;
    toastMsg('Documento enviado com sucesso!', 'success');
    setTimeout(() => abrirProcesso(processoId), 1200);
  } catch (e) {
    feedback.innerHTML = `<div class="result-box error"><div class="result-header">❌ Erro no envio</div><div class="result-body">${e.message}</div></div>`;
    toastMsg(e.message, 'error');
  }
}

function closeModal() {
  $('#modalOverlay').classList.remove('open');
}

// ═══════════════════════════
//  NOVO PROCESSO
// ═══════════════════════════
function renderNovoProcesso(el) {
  el.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Novo Processo</h1>
      <p class="page-subtitle">Abra um processo de licenciamento sanitário para um estabelecimento</p>
    </div>

    <div class="two-col" style="align-items:start">
      <div class="card">
        <div class="form-section">
          <div class="form-section-title">Dados do Estabelecimento</div>
          <div class="form-grid single">
            <div class="form-group">
              <label class="form-label" for="nomeEmpresa">Razão Social <span>*</span></label>
              <input class="form-control" id="nomeEmpresa" placeholder="Ex: Farmácia Vida Boa Ltda" />
              <span class="form-hint">Nome completo conforme CNPJ</span>
            </div>
            <div class="form-group">
              <label class="form-label" for="cnpj">CNPJ <span>*</span></label>
              <input class="form-control" id="cnpj" placeholder="00000000000000" maxlength="14" oninput="formatarCnpjInput(this)" />
              <span class="form-hint">Apenas números — 14 dígitos</span>
            </div>
          </div>
        </div>

        <div id="formFeedback"></div>

        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px">
          <button class="btn btn-secondary" onclick="navigateTo('processos')">Cancelar</button>
          <button class="btn btn-primary" id="btnCriar" onclick="criarProcesso()">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            Criar Processo
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card-title mb-4">Documentos Obrigatórios</div>
        <div class="doc-check-list">
          ${[
            ['Contrato Social', 'Versão consolidada e atualizada', 'pend'],
            ['Alvará Sanitário', 'Emitido pela VISA Londrina', 'pend'],
            ['Licença de Funcionamento', 'Atual e dentro da validade', 'pend'],
          ].map(([nome, obs]) => `
            <div class="doc-check-item pend">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7" stroke="#9CA3AF" stroke-width="1.5"/></svg>
              <div>
                <div class="doc-check-name">${nome}</div>
                <span class="doc-check-obs">${obs}</span>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="result-box warning mt-4" style="margin-top:14px">
          <div class="result-header" style="font-size:.85rem">ℹ Como funciona</div>
          <div class="result-body">
            Após criar o processo, você poderá enviar os documentos. A IA da VISA analisa automaticamente o <strong>Contrato Social</strong> verificando atividade, CNAE e vigência.
          </div>
        </div>
      </div>
    </div>
  `;
}

function formatarCnpjInput(el) {
  el.value = el.value.replace(/\D/g, '').slice(0, 14);
}

async function criarProcesso() {
  const nome = $('#nomeEmpresa').value.trim();
  const cnpj = $('#cnpj').value.replace(/\D/g, '');
  const feedback = $('#formFeedback');
  const btn = $('#btnCriar');

  if (!nome) { toastMsg('Informe a Razão Social.', 'warning'); return; }
  if (cnpj.length !== 14) { toastMsg('CNPJ deve ter 14 dígitos.', 'warning'); return; }

  btn.disabled = true;
  btn.textContent = 'Criando...';
  feedback.innerHTML = '';

  try {
    const p = await apiPost('/api/processos', { cnpj, nomeEmpresa: nome });
    state.processos.push(p);
    toastMsg(`Processo #${p.id} criado com sucesso!`, 'success');
    feedback.innerHTML = `
      <div class="result-box success" style="margin-bottom:12px">
        <div class="result-header">✅ Processo criado</div>
        <div class="result-body">
          <strong>${p.nomeEmpresa}</strong> — Processo #${p.id}<br>
          Agora envie os documentos para dar início à análise.
        </div>
      </div>`;
    setTimeout(() => abrirProcesso(p.id), 1500);
  } catch (e) {
    toastMsg(e.message, 'error');
    feedback.innerHTML = `<div class="result-box error" style="margin-bottom:12px"><div class="result-header">❌ Erro</div><div class="result-body">${e.message}</div></div>`;
    btn.disabled = false;
    btn.textContent = 'Criar Processo';
  }
}

// ═══════════════════════════
//  VALIDAR CONTRATO
// ═══════════════════════════
function renderValidarContrato(el) {
  el.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Validar Contrato Social</h1>
      <p class="page-subtitle">Envie um PDF para análise automática por IA — OCR + NLP + Motor de Regras</p>
    </div>

    <div class="two-col" style="align-items:start">
      <div class="card">
        <div class="form-section-title">Upload do Contrato Social</div>

        <div class="upload-zone" id="uploadZone" onclick="$('#contratoFile').click()">
          <div class="upload-icon">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><rect x="8" y="8" width="32" height="32" rx="6" stroke="currentColor" stroke-width="2"/><path d="M24 16v16M18 22l6-6 6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </div>
          <div class="upload-title">Arraste o PDF aqui ou <strong>clique para selecionar</strong></div>
          <div class="upload-hint">Apenas arquivos .PDF</div>
          <div class="upload-constraints">Tamanho máximo: 20 MB</div>
        </div>
        <input type="file" id="contratoFile" accept=".pdf" style="display:none" onchange="onContratoFileChange(this)" />

        <div id="contratoPreview" style="display:none" class="doc-item mt-3">
          <div class="doc-icon"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 2h7l4 4v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" stroke="currentColor" stroke-width="1.4"/></svg></div>
          <div class="doc-info">
            <div class="doc-name" id="contratoFileName">—</div>
            <div class="doc-meta" id="contratoFileSize">—</div>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="limparContrato()">Remover</button>
        </div>

        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px">
          <button class="btn btn-primary" id="btnValidar" onclick="validarContrato()">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8l4 4 6-6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            Analisar com IA
          </button>
        </div>

        <div id="contratoResultado"></div>
      </div>

      <div class="card">
        <div class="card-title mb-4">O que a IA verifica</div>
        <div class="doc-check-list">
          ${[
            ['Atividade farmacêutica', 'Identifica termos de farmácia de manipulação no objeto social'],
            ['CNAE compatível', 'Verifica se o código CNAE corresponde ao segmento'],
            ['Versão atualizada', 'Detecta a data de última alteração e avalia se está vigente'],
            ['Termos incompatíveis', 'Sinaliza atividades conflitantes com o licenciamento sanitário'],
            ['Integridade do PDF', 'Garante que o arquivo não está corrompido ou ilegível'],
          ].map(([nome, obs]) => `
            <div class="doc-check-item ok">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M6 9l2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <div><div class="doc-check-name">${nome}</div><span class="doc-check-obs">${obs}</span></div>
            </div>
          `).join('')}
        </div>

        <div class="result-box warning" style="margin-top:18px">
          <div class="result-header" style="font-size:.85rem">🔒 LGPD</div>
          <div class="result-body">O documento é processado em memória temporária e removido imediatamente após a análise. Nenhum dado é armazenado.</div>
        </div>
      </div>
    </div>
  `;

  // drag & drop
  const zone = $('#uploadZone');
  zone.addEventListener('dragover',  e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault(); zone.classList.remove('drag-over');
    const f = e.dataTransfer.files[0];
    if (f) { const inp = $('#contratoFile'); inp.files = e.dataTransfer.files; onContratoFileChange(inp); }
  });
}

function onContratoFileChange(input) {
  const f = input.files[0];
  if (!f) return;
  $('#contratoFileName').textContent = f.name;
  $('#contratoFileSize').textContent  = (f.size / 1024 / 1024).toFixed(2) + ' MB';
  $('#contratoPreview').style.display = 'flex';
}
function limparContrato() {
  $('#contratoFile').value = '';
  $('#contratoPreview').style.display = 'none';
  $('#contratoResultado').innerHTML = '';
}

async function validarContrato() {
  const file = $('#contratoFile').files[0];
  if (!file) { toastMsg('Selecione um PDF para validar.', 'warning'); return; }

  const btn = $('#btnValidar');
  btn.disabled = true;
  btn.textContent = '⏳ Analisando...';

  const resultado = $('#contratoResultado');
  resultado.innerHTML = `<div class="result-box warning" style="margin-top:18px">
    <div class="result-header">⏳ Processando documento...</div>
    <div class="result-body">OCR em execução, aguarde a análise semântica...</div>
  </div>`;

  const fd = new FormData();
  fd.append('arquivo', file);

  try {
    const r = await apiPostForm('/api/contrato-social/validar', fd);
    resultado.innerHTML = renderResultadoContrato(r);
    toastMsg(r.valido ? 'Contrato validado com sucesso!' : 'Contrato apresenta não conformidades.', r.valido ? 'success' : 'error');
  } catch (e) {
    resultado.innerHTML = `<div class="result-box error" style="margin-top:18px">
      <div class="result-header">❌ Erro na análise</div>
      <div class="result-body">${e.message}<br><small>Verifique se o backend está rodando em <strong>localhost:8080</strong></small></div>
    </div>`;
    toastMsg('Erro ao validar: ' + e.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8l4 4 6-6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg> Analisar com IA`;
  }
}

function renderResultadoContrato(r) {
  const tipo = r.valido ? 'success' : (r.alertas?.length && !r.erros?.length ? 'warning' : 'error');
  const titulo = r.valido ? '✅ Contrato Conforme' : (tipo === 'warning' ? '⚠️ Aprovado com Alertas' : '❌ Contrato Inconforme');

  return `
    <div class="result-box ${tipo}" style="margin-top:18px">
      <div class="result-header">${titulo}</div>
      <div class="result-detail-grid">
        <div class="result-detail">
          <div class="result-detail-label">Atividade Compatível</div>
          <div class="result-detail-value">${r.atividadeCompativel ? '✓ Sim' : '✗ Não'}</div>
        </div>
        <div class="result-detail">
          <div class="result-detail-label">Última Versão</div>
          <div class="result-detail-value">${r.isUltimaVersao ? '✓ Confirmado' : '⚠ Não confirmado'}</div>
        </div>
        <div class="result-detail">
          <div class="result-detail-label">Data de Alteração</div>
          <div class="result-detail-value">${r.dataUltimaAlteracao || '—'}</div>
        </div>
        <div class="result-detail">
          <div class="result-detail-label">CNAE</div>
          <div class="result-detail-value">${r.cnaeEncontrado || '—'}</div>
        </div>
        ${r.metadados ? `
        <div class="result-detail">
          <div class="result-detail-label">Páginas</div>
          <div class="result-detail-value">${r.metadados.numeroPaginas}</div>
        </div>` : ''}
      </div>

      ${r.atividadeEncontrada ? `
      <div style="margin-top:12px;padding:10px 12px;background:rgba(255,255,255,.6);border-radius:8px;font-size:.82rem">
        <strong>Atividade encontrada:</strong> ${r.atividadeEncontrada}
      </div>` : ''}

      ${r.termosFarmaEncontrados?.length ? `
      <div style="margin-top:10px;font-size:.82rem"><strong>Termos farmacêuticos detectados:</strong> ${r.termosFarmaEncontrados.join(', ')}</div>` : ''}

      ${r.alertas?.length ? `
        <div style="margin-top:14px"><strong style="font-size:.82rem">Alertas (${r.alertas.length}):</strong>
        <ul class="result-list">${r.alertas.map(a => `<li>⚠️ ${a}</li>`).join('')}</ul></div>` : ''}

      ${r.erros?.length ? `
        <div style="margin-top:14px"><strong style="font-size:.82rem;color:var(--red-600)">Erros (${r.erros.length}):</strong>
        <ul class="result-list">${r.erros.map(e2 => `<li>❌ ${e2}</li>`).join('')}</ul></div>` : ''}
    </div>`;
}

// ═══════════════════════════
//  FILA DE ANÁLISE
// ═══════════════════════════
async function renderFilaAnalise(el) {
  el.innerHTML = `<div class="page-header"><h1 class="page-title">Fila de Análise</h1></div>
  <div class="skeleton" style="height:300px;border-radius:16px"></div>`;

  let processos = [];
  try {
    const data = await apiGet('/api/processos');
    processos = (data.processos || []).filter(p => p.status === 'EM_ANALISE');
    if (!processos.length) processos = mockProcessos().filter(p => p.status === 'EM_ANALISE');
  } catch {
    processos = mockProcessos().filter(p => p.status === 'EM_ANALISE');
  }

  el.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Fila de Análise</h1>
      <p class="page-subtitle">${processos.length} processo${processos.length !== 1 ? 's' : ''} aguardando revisão do analista</p>
    </div>

    ${processos.length === 0
      ? `<div class="card"><div class="empty-state"><svg width="48" height="48" viewBox="0 0 48 48" fill="none"><path d="M12 24l8 8 16-16" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="24" r="20" stroke="#9CA3AF" stroke-width="2"/></svg><h3>Fila vazia — excelente!</h3><p>Nenhum processo aguarda análise no momento.</p></div></div>`
      : processos.map((p, i) => `
        <div class="analise-card">
          <div class="analise-card-header" onclick="toggleAnalise('analise-${i}', this)">
            <div style="flex:1">
              <div class="analise-card-company">${p.nomeEmpresa}</div>
              <div class="analise-card-meta">CNPJ ${fmtCnpj(p.cnpj)} · Processo #${p.id} · ${fmt(p.criadoEm)}</div>
            </div>
            ${statusLabel(p.status)}
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" class="toggle-icon"><path d="M5 7l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          </div>
          <div class="analise-card-body" id="analise-${i}">
            <div class="card-title mb-4">Documentos Analisados pela IA</div>
            <div class="doc-check-list">
              ${mockDocsAnalise().map(d => `
                <div class="doc-check-item ${d.cls}">
                  ${d.icon}
                  <div>
                    <div class="doc-check-name">${d.nome}</div>
                    <span class="doc-check-obs">${d.obs}</span>
                  </div>
                  <div style="margin-left:auto">${statusDocLabel(d.status)}</div>
                </div>
              `).join('')}
            </div>
            <div style="display:flex;gap:10px;margin-top:16px">
              <button class="btn btn-success btn-sm" onclick="decisaoAnalista(${p.id}, 'APROVADO')">✓ Aprovar Processo</button>
              <button class="btn btn-danger btn-sm" onclick="decisaoAnalista(${p.id}, 'REPROVADO')">✗ Reprovar</button>
              <button class="btn btn-secondary btn-sm" onclick="abrirProcesso(${p.id})">Ver Detalhes</button>
            </div>
          </div>
        </div>
      `).join('')}
  `;
}

function toggleAnalise(id, header) {
  const body = document.getElementById(id);
  const isOpen = body.classList.toggle('open');
  header.classList.toggle('expanded', isOpen);
}

function decisaoAnalista(id, decisao) {
  toastMsg(`Processo #${id} marcado como ${decisao === 'APROVADO' ? 'Aprovado ✅' : 'Reprovado ❌'}`, decisao === 'APROVADO' ? 'success' : 'error');
  setTimeout(() => navigateTo('fila-analise'), 800);
}

// ═══════════════════════════
//  INDICADORES
// ═══════════════════════════
function renderIndicadores(el) {
  el.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Indicadores</h1>
      <p class="page-subtitle">Painel estratégico para gestores da VISA Londrina</p>
    </div>

    <div class="kpi-row">
      ${[
        ['87%', 'Taxa de Aprovação'],
        ['2,4 dias', 'Tempo médio de análise'],
        ['63%', 'Redução de retrabalho'],
        ['312', 'Processos este ano'],
      ].map(([v, l]) => `<div class="kpi-box"><div class="kpi-val">${v}</div><div class="kpi-lbl">${l}</div></div>`).join('')}
    </div>

    <div class="two-col">
      <div class="card">
        <div class="card-title mb-4">Principais Motivos de Pendência</div>
        <div class="bar-chart">
          ${[
            ['Contrato Social desatualizado', 42, 'red'],
            ['CNAE incompatível',            28, 'amber'],
            ['Alvará vencido',               19, 'amber'],
            ['Documento ilegível (OCR)',      7, ''],
            ['Outros',                        4, ''],
          ].map(([l, v, c]) => barItem(l, v, 100, c)).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-title mb-4">Volume por Tipo de Estabelecimento</div>
        <div class="bar-chart">
          ${[
            ['Farmácias de Manipulação', 88, 'green'],
            ['Clínicas de Estética',     64, ''],
            ['Estabelecimentos Alimentícios', 55, ''],
            ['Clínicas Médicas',         47, ''],
            ['Outros',                   58, ''],
          ].map(([l, v, c]) => barItem(l, v, 312, c)).join('')}
        </div>
      </div>
    </div>

    <div class="card mt-6" style="margin-top:20px">
      <div class="card-title mb-4">Tendência Mensal — Processos Criados × Aprovados</div>
      <div style="display:flex;gap:32px;flex-wrap:wrap">
        ${[
          ['Jan', 24, 20], ['Fev', 18, 16], ['Mar', 31, 28], ['Abr', 27, 23],
          ['Mai', 35, 30], ['Jun', 29, 26], ['Jul', 38, 34], ['Ago', 42, 38],
          ['Set', 36, 33], ['Out', 44, 40], ['Nov', 39, 35], ['Dez', 28, 26],
        ].map(([m, criados, aprovados]) => `
          <div style="text-align:center;flex:1;min-width:40px">
            <div style="display:flex;gap:3px;align-items:flex-end;justify-content:center;height:70px">
              <div style="width:12px;background:var(--blue-100);border-radius:3px 3px 0 0;height:${criados/44*100}%" title="${criados} criados"></div>
              <div style="width:12px;background:var(--green-600);border-radius:3px 3px 0 0;height:${aprovados/44*100}%" title="${aprovados} aprovados"></div>
            </div>
            <div style="font-size:.7rem;color:var(--gray-500);margin-top:4px">${m}</div>
          </div>
        `).join('')}
      </div>
      <div style="display:flex;gap:16px;margin-top:12px;font-size:.78rem">
        <span style="display:flex;align-items:center;gap:6px"><span style="width:12px;height:12px;background:var(--blue-100);border-radius:2px;display:inline-block"></span>Criados</span>
        <span style="display:flex;align-items:center;gap:6px"><span style="width:12px;height:12px;background:var(--green-600);border-radius:2px;display:inline-block"></span>Aprovados</span>
      </div>
    </div>
  `;
}

// ═══════════════════════════
//  NOTIFICAÇÕES
// ═══════════════════════════
function showNotificacoes() {
  $('#notifBadge').style.display = 'none';
  const overlay = $('#modalOverlay');
  const content = $('#modalContent');
  overlay.classList.add('open');
  content.innerHTML = `
    <div class="modal-header">
      <span class="modal-title">Notificações</span>
      <button class="modal-close" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      ${[
        ['🔴', 'Processo #14 — Contrato Social reprovado', 'Farmácia Central Ltda — CNAE incompatível detectado', 'há 5 min'],
        ['🟡', 'Processo #12 — Alertas detectados', 'Clínica Estética Bella — data de alteração antiga', 'há 23 min'],
        ['🟢', 'Processo #11 — Aprovado automaticamente', 'DrugStore Manipulação — todos os docs. conformes', 'há 1h'],
      ].map(([ico, titulo, desc, tempo]) => `
        <div style="padding:14px 0;border-bottom:1px solid var(--gray-100)">
          <div style="display:flex;gap:10px;align-items:flex-start">
            <span style="font-size:1.1rem">${ico}</span>
            <div style="flex:1">
              <div style="font-weight:600;font-size:.9rem">${titulo}</div>
              <div style="font-size:.82rem;color:var(--gray-500);margin-top:2px">${desc}</div>
            </div>
            <div style="font-size:.72rem;color:var(--gray-400);white-space:nowrap">${tempo}</div>
          </div>
        </div>
      `).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Fechar</button>
    </div>`;
}

// ═══════════════════════════
//  MOCK DATA (demo offline)
// ═══════════════════════════
function mockProcessos() {
  return [
    { id: 1, cnpj: '12345678000195', nomeEmpresa: 'Farmácia Vita Manipulação Ltda', status: 'EM_ANALISE',            criadoEm: '2025-06-10T09:15:00', totalDocumentos: 3 },
    { id: 2, cnpj: '98765432000111', nomeEmpresa: 'Clínica Estética Bella',          status: 'AGUARDANDO_DOCUMENTOS', criadoEm: '2025-06-09T14:30:00', totalDocumentos: 1 },
    { id: 3, cnpj: '11223344000188', nomeEmpresa: 'DrugStore Manipulação',           status: 'APROVADO',             criadoEm: '2025-06-05T11:00:00', totalDocumentos: 3 },
    { id: 4, cnpj: '55667788000122', nomeEmpresa: 'Alimentação Saudável SA',         status: 'REPROVADO',            criadoEm: '2025-06-04T16:45:00', totalDocumentos: 2 },
    { id: 5, cnpj: '33445566000177', nomeEmpresa: 'Centro Médico Paraná',            status: 'EM_ANALISE',           criadoEm: '2025-06-11T10:00:00', totalDocumentos: 3 },
    { id: 6, cnpj: '77889900000144', nomeEmpresa: 'Lab Análises Clínicas',           status: 'AGUARDANDO_DOCUMENTOS', criadoEm: '2025-06-12T08:20:00', totalDocumentos: 0 },
  ];
}
function mockProcesso(id) {
  return mockProcessos().find(p => p.id === id) || { id, cnpj: '00000000000000', nomeEmpresa: 'Empresa Exemplo', status: 'AGUARDANDO_DOCUMENTOS', criadoEm: new Date().toISOString(), totalDocumentos: 0 };
}
function mockDocs() {
  return [
    { id: 1, tipo: 'CONTRATO_SOCIAL', nomeArquivo: 'contrato_social.pdf', status: 'APROVADO', observacao: null, enviadoEm: '2025-06-10T09:20:00' },
    { id: 2, tipo: 'ALVARA_SANITARIO', nomeArquivo: 'alvara_sanitario.pdf', status: 'COM_ALERTAS', observacao: 'Verificar validade — data próxima do vencimento.', enviadoEm: '2025-06-10T09:22:00' },
    { id: 3, tipo: 'LICENCA_FUNCIONAMENTO', nomeArquivo: 'licenca.pdf', status: 'PENDENTE', observacao: null, enviadoEm: '2025-06-10T09:25:00' },
  ];
}
function mockDocsAnalise() {
  return [
    { nome: 'Contrato Social', obs: 'Atividade farmacêutica detectada. CNAE 4771-7/01 compatível.', status: 'APROVADO', cls: 'ok', icon: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7" stroke="#15803D" stroke-width="1.5"/><path d="M6 9l2 2 4-4" stroke="#15803D" stroke-width="1.5" stroke-linecap="round"/></svg>' },
    { nome: 'Alvará Sanitário', obs: 'Documento próximo do vencimento — verificar data.', status: 'COM_ALERTAS', cls: 'alerta', icon: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7" stroke="#D97706" stroke-width="1.5"/><path d="M9 6v4M9 12v.5" stroke="#D97706" stroke-width="1.5" stroke-linecap="round"/></svg>' },
    { nome: 'Licença de Funcionamento', obs: 'Documento válido e dentro do prazo.', status: 'APROVADO', cls: 'ok', icon: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7" stroke="#15803D" stroke-width="1.5"/><path d="M6 9l2 2 4-4" stroke="#15803D" stroke-width="1.5" stroke-linecap="round"/></svg>' },
  ];
}

// ── inicialização ──
document.addEventListener('DOMContentLoaded', () => {
  // guarda-rota: redireciona para login.html se não autenticado
  if (!requireAuth()) return;

  // aplica avatar, nome e controle de menu por role
  aplicarUIDoUsuario();

  // renderiza a página inicial
  renderPage('dashboard');
});