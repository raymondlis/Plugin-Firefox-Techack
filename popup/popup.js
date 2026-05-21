document.addEventListener('DOMContentLoaded', function() {
  // Controle de Navegação das Abas
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(`pane-${targetTab}`).classList.add('active');
    });
  });

  // Estado Local das Conexões para Filtros e Busca
  let currentConnections = [];
  let connectionFilter = 'all';
  let connectionSearchQuery = '';

  // Elementos do DOM
  const scoreNum = document.getElementById('score-num');
  const scoreCircleFill = document.getElementById('score-circle-fill');
  const scoreTitle = document.getElementById('score-title');
  const scoreDesc = document.getElementById('score-desc');

  // Métricas Overview
  const threatConnCount = document.getElementById('threat-conn-count');
  const threatCookieCount = document.getElementById('threat-cookie-count');
  const threatStorageCount = document.getElementById('threat-storage-count');
  const threatFpCount = document.getElementById('threat-fp-count');

  // Barras de Dedução
  const deductConn = document.getElementById('deduct-conn');
  const deductCookies = document.getElementById('deduct-cookies');
  const deductStorage = document.getElementById('deduct-storage');
  const deductSuper = document.getElementById('deduct-super');
  const deductFp = document.getElementById('deduct-fp');

  const barConn = document.getElementById('bar-conn');
  const barCookies = document.getElementById('bar-cookies');
  const barStorage = document.getElementById('bar-storage');
  const barSuper = document.getElementById('bar-super');
  const barFp = document.getElementById('bar-fp');

  // Cookies Estatísticas
  const cookie1stParty = document.getElementById('cookie-1st-party');
  const cookie3rdParty = document.getElementById('cookie-3rd-party');
  const cookiePersistent = document.getElementById('cookie-persistent');
  const cookieSession = document.getElementById('cookie-session');
  
  // Supercookies Banners
  const supercookieAlerts = document.getElementById('supercookie-alerts');

  // Local Storage List
  const storageListDiv = document.getElementById('storage-list-div');

  // Fingerprint Logs
  const fpAlertBanner = document.getElementById('fp-alert-banner');
  const fpLogsUl = document.getElementById('fp-logs-ul');

  // Busca e Filtros de Conexões
  const connSearchInput = document.getElementById('conn-search');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const connectionsListUl = document.getElementById('connections-list-ul');

  // Inicialização e consulta de dados no background
  chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
    if (!tabs || tabs.length === 0) return;
    const activeTab = tabs[0];
    
    // Evita rodar em abas internas do navegador
    if (!activeTab.url || activeTab.url.startsWith('about:') || activeTab.url.startsWith('chrome:') || activeTab.url.startsWith('view-source:')) {
      renderProtectedPageState();
      return;
    }

    chrome.runtime.sendMessage({ type: 'GET_TAB_DATA', tabId: activeTab.id }, function(data) {
      if (!data) {
        renderProtectedPageState();
        return;
      }
      renderTabData(data);
    });
  });

  // Apresenta tela protegida/segura para páginas do sistema ou sem rastreamento
  function renderProtectedPageState() {
    scoreNum.textContent = '100';
    scoreCircleFill.style.strokeDashoffset = 0;
    scoreCircleFill.style.stroke = '#10B981';
    scoreTitle.textContent = 'Página Segura';
    scoreDesc.textContent = 'Esta é uma página de sistema ou interna do navegador protegida por padrão.';
    
    // Reseta todas as tabelas e valores
    threatConnCount.textContent = '0';
    threatCookieCount.textContent = '0';
    threatStorageCount.textContent = '0';
    threatFpCount.textContent = '0';
  }

  // Preenche todo o popup com dados da aba ativa
  function renderTabData(data) {
    // 1. Atualizar o Anel de Pontuação
    const score = data.privacyScore;
    scoreNum.textContent = score;
    
    // Perímetro do círculo: 2 * PI * r (r=42) = 263.89
    const perimeter = 263.89;
    const offset = perimeter - (perimeter * score / 100);
    scoreCircleFill.style.strokeDashoffset = offset;

    // Define cor simples baseado na nota (Verde, Laranja, Vermelho)
    if (score >= 90) {
      scoreCircleFill.style.stroke = '#10B981'; // Verde
      scoreTitle.textContent = 'Privacidade Excelente';
      scoreTitle.className = 'text-green';
      scoreDesc.textContent = 'Pouquíssimos rastreadores e cookies persistentes detectados nesta página.';
    } else if (score >= 60) {
      scoreCircleFill.style.stroke = '#F97316'; // Laranja
      scoreTitle.textContent = 'Privacidade Razoável';
      scoreTitle.className = 'text-orange';
      scoreDesc.textContent = 'Esta página contacta recursos externos e armazena cookies no dispositivo.';
    } else {
      scoreCircleFill.style.stroke = '#EF4444'; // Vermelho
      scoreTitle.textContent = 'Risco de Privacidade';
      scoreTitle.className = 'text-red';
      scoreDesc.textContent = 'Alto tráfego de trackers ou tentativa ativa de obter identidade do hardware!';
    }

    // 2. Atualizar Métricas Overview
    const uniqueDomains = new Set(data.connections.map(c => c.domain));
    threatConnCount.textContent = uniqueDomains.size;
    threatCookieCount.textContent = data.cookies.length;
    
    let storageKeysCount = 0;
    Object.keys(data.storage).forEach(domain => {
      const s = data.storage[domain];
      if (s.localStorage) storageKeysCount += s.localStorage.length;
      if (s.sessionStorage) storageKeysCount += s.sessionStorage.length;
    });
    threatStorageCount.textContent = storageKeysCount;
    threatFpCount.textContent = data.fingerprintCalls.length;

    // 3. Atualizar Barras de Dedução (com escala de 100% de acordo com peso de cada item)
    // Conexões: peso max de 50 pontos
    const weightConn = data.scoreBreakdown.connections;
    deductConn.textContent = `-${weightConn} pts`;
    barConn.style.width = `${Math.min(100, (weightConn / 50) * 100)}%`;

    // Cookies: peso max de 25 pontos
    const weightCookies = data.scoreBreakdown.cookies;
    deductCookies.textContent = `-${weightCookies} pts`;
    barCookies.style.width = `${Math.min(100, (weightCookies / 25) * 100)}%`;

    // Storage: peso max de 15 pontos
    const weightStorage = data.scoreBreakdown.storage;
    deductStorage.textContent = `-${weightStorage} pts`;
    barStorage.style.width = `${Math.min(100, (weightStorage / 15) * 100)}%`;

    // Supercookies: peso max de 20 pontos
    const weightSuper = data.scoreBreakdown.supercookies;
    deductSuper.textContent = `-${weightSuper} pts`;
    barSuper.style.width = `${Math.min(100, (weightSuper / 20) * 100)}%`;

    // Fingerprint: peso max de 40 pontos
    const weightFp = data.scoreBreakdown.fingerprint;
    deductFp.textContent = `-${weightFp} pts`;
    barFp.style.width = `${Math.min(100, (weightFp / 40) * 100)}%`;

    // 4. Preencher a Aba de Conexões
    currentConnections = data.connections;
    renderConnectionsList();

    // 5. Preencher a Aba de Cookies & Storage
    // Estatísticas de Cookies
    let count1st = 0, count3rd = 0, countPersist = 0, countSession = 0;
    data.cookies.forEach(cookie => {
      if (cookie.isThirdParty) count3rd++; else count1st++;
      if (cookie.isPersistent) countPersist++; else countSession++;
    });
    cookie1stParty.textContent = count1st;
    cookie3rdParty.textContent = count3rd;
    cookiePersistent.textContent = countPersist;
    cookieSession.textContent = countSession;

    // Supercookies Banners
    supercookieAlerts.innerHTML = '';
    const uniqueHstsDomains = data.supercookies.hsts;
    const uniqueEtagDomains = data.supercookies.etags;

    if (uniqueHstsDomains.length > 0 || uniqueEtagDomains.length > 0) {
      const banner = document.createElement('div');
      banner.className = 'supercookie-banner';
      banner.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
          <line x1="12" y1="9" x2="12" y2="13"></line>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
        <div>
          <h5>Supercookies Detectados!</h5>
          <p>
            ${uniqueEtagDomains.length > 0 ? `<strong>ETags de rastreamento:</strong> ${uniqueEtagDomains.slice(0, 2).join(', ')}${uniqueEtagDomains.length > 2 ? '...' : ''}.<br>` : ''}
            ${uniqueHstsDomains.length > 0 ? `<strong>HSTS de terceiros persistente:</strong> ${uniqueHstsDomains.slice(0, 2).join(', ')}${uniqueHstsDomains.length > 2 ? '...' : ''}.` : ''}
          </p>
        </div>
      `;
      supercookieAlerts.appendChild(banner);
    }

    // Listagem do Web Storage
    storageListDiv.innerHTML = '';
    const storageDomains = Object.keys(data.storage);
    
    if (storageDomains.length === 0) {
      storageListDiv.innerHTML = '<p class="list-empty">Nenhum dado local de armazenamento detectado.</p>';
    } else {
      storageDomains.forEach(domain => {
        const store = data.storage[domain];
        const localKeys = store.localStorage || [];
        const sessionKeys = store.sessionStorage || [];
        
        if (localKeys.length === 0 && sessionKeys.length === 0) return;

        const group = document.createElement('div');
        group.className = 'domain-storage-group';

        let keysHtml = '';
        
        // Renderiza localStorage keys
        localKeys.forEach(k => {
          keysHtml += `
            <div class="storage-key-item">
              <span class="storage-key-name" title="localStorage: ${escapeHtml(k.key)}">
                <span class="text-orange" style="font-weight: 700; font-size: 8px;">LS</span> | ${escapeHtml(k.key)}
              </span>
              <span class="storage-key-size">${formatBytes(k.size)}</span>
            </div>
          `;
        });

        // Renderiza sessionStorage keys
        sessionKeys.forEach(k => {
          keysHtml += `
            <div class="storage-key-item">
              <span class="storage-key-name" title="sessionStorage: ${escapeHtml(k.key)}">
                <span class="text-blue" style="font-weight: 700; font-size: 8px;">SS</span> | ${escapeHtml(k.key)}
              </span>
              <span class="storage-key-size">${formatBytes(k.size)}</span>
            </div>
          `;
        });

        group.innerHTML = `
          <div class="storage-domain-header">
            <span>${escapeHtml(domain)}</span>
            ${store.isFrame ? '<span class="storage-iframe-badge">IFRAME</span>' : ''}
          </div>
          ${keysHtml}
        `;
        storageListDiv.appendChild(group);
      });

      if (storageListDiv.innerHTML === '') {
        storageListDiv.innerHTML = '<p class="list-empty">Nenhum dado local de armazenamento detectado.</p>';
      }
    }

    // 6. Preencher a Aba de Fingerprinting
    fpLogsUl.innerHTML = '';
    if (data.fingerprintCalls.length === 0) {
      fpAlertBanner.className = 'fp-warning-banner';
      fpAlertBanner.querySelector('h5').textContent = 'Nenhum abuso de fingerprinting detectado';
      fpAlertBanner.querySelector('p').textContent = 'O site atual não acessou APIs críticas de hardware para identificação única.';
      fpLogsUl.innerHTML = '<li class="list-empty">Nenhum acesso de API registrado para fingerprinting.</li>';
    } else {
      fpAlertBanner.className = 'fp-warning-banner threat-detected';
      fpAlertBanner.querySelector('h5').textContent = 'Risco de Identificação Única!';
      fpAlertBanner.querySelector('p').textContent = 'Foram detectados scripts tentando obter detalhes de hardware (GPU, Áudio, Canvas) para identificação.';

      // Ordenar por timestamp descendente
      const sortedCalls = [...data.fingerprintCalls].sort((a, b) => b.timestamp - a.timestamp);

      sortedCalls.forEach(call => {
        const timeStr = new Date(call.timestamp).toTimeString().split(' ')[0];
        const li = document.createElement('li');
        li.className = 'fp-log-item';
        
        let detailsStr = '';
        if (call.api === 'Canvas') {
          detailsStr = call.details.width ? `Medidas: ${call.details.width}x${call.details.height}` : 'Análise de renderização pixelar';
        } else if (call.api === 'WebGL') {
          detailsStr = `Parâmetro de GPU solicitado: <code>${escapeHtml(call.details.parameter)}</code>`;
        } else {
          detailsStr = 'Oscilador analógico criado para testar placa de som';
        }

        li.innerHTML = `
          <div class="fp-log-title">
            <span class="fp-log-name">${call.api} API</span>
            <span class="fp-log-time">${timeStr}</span>
          </div>
          <div class="fp-log-method">Chamou <code>${call.method}</code> (${detailsStr})</div>
          <div class="fp-log-caller" title="${escapeHtml(call.caller)}">
            Origem: <strong>${escapeHtml(truncateUrl(call.caller))}</strong>
          </div>
        `;
        fpLogsUl.appendChild(li);
      });
    }
  }

  // --- FUNÇÕES COMPLEMENTARES DE REDE ---
  
  // Realiza a filtragem e renderização da lista de conexões
  function renderConnectionsList() {
    connectionsListUl.innerHTML = '';
    
    const filtered = currentConnections.filter(conn => {
      // Filtro de Busca por Domínio
      const matchesSearch = conn.domain.toLowerCase().includes(connectionSearchQuery.toLowerCase());
      
      // Filtro de Categoria
      const matchesType = (connectionFilter === 'all') || (connectionFilter === 'tracker' && conn.isTracker);
      
      return matchesSearch && matchesType;
    });

    if (filtered.length === 0) {
      connectionsListUl.innerHTML = `<li class="list-empty">${connectionSearchQuery ? 'Nenhum resultado para a busca.' : 'Nenhum domínio externo detectado sob os filtros.'}</li>`;
      return;
    }

    // Ordenação (rastreadores primeiro)
    const sorted = [...filtered].sort((a, b) => (b.isTracker ? 1 : 0) - (a.isTracker ? 1 : 0));

    sorted.forEach(conn => {
      const li = document.createElement('li');
      li.className = 'connection-item';
      li.innerHTML = `
        <div class="conn-domain-info">
          <span class="conn-domain" title="${escapeHtml(conn.domain)}">${escapeHtml(conn.domain)}</span>
          <div class="conn-meta">
            <span class="conn-type">${escapeHtml(conn.type)}</span>
          </div>
        </div>
        <div>
          ${conn.isTracker 
            ? '<span class="conn-tracker-badge">RASTREADOR</span>' 
            : '<span class="conn-normal-badge">EXTERNO</span>'
          }
        </div>
      `;
      connectionsListUl.appendChild(li);
    });
  }

  // Escuta inputs de busca de conexões
  connSearchInput.addEventListener('input', function(e) {
    connectionSearchQuery = e.target.value;
    renderConnectionsList();
  });

  // Escuta botões de filtros de conexões
  filterBtns.forEach(btn => {
    btn.addEventListener('click', function() {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      connectionFilter = btn.getAttribute('data-filter');
      renderConnectionsList();
    });
  });

  // --- UTILS ---
  function escapeHtml(str) {
    if (!str) return '';
    return str.toString()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function truncateUrl(url) {
    if (!url) return '';
    if (url.startsWith('data:')) return 'data:inline...';
    try {
      const parsed = new URL(url);
      const filename = parsed.pathname.substring(parsed.pathname.lastIndexOf('/') + 1);
      return parsed.hostname + (filename ? '/' + filename : '');
    } catch (e) {
      if (url.length > 40) {
        return url.substring(0, 20) + '...' + url.substring(url.length - 17);
      }
      return url;
    }
  }
});
