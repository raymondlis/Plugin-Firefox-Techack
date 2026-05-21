// Estado central das abas em execução
const tabsData = {};

// Expressões regulares para rastreadores e servidores de anúncios conhecidos
const TRACKER_REGEXES = [
  /analytics/i, /tracker/i, /telemetry/i, /pixel/i, /adsystem/i, /doubleclick/i,
  /google-analytics\.com/i, /googletagmanager\.com/i, /facebook\.net/i, /connect\.facebook/i,
  /adnxs\.com/i, /scorecardresearch\.com/i, /criteo\.com/i, /hotjar\.com/i, /mixpanel\.com/i,
  /ads-twitter\.com/i, /amplitude\.com/i, /segment\.io/i, /disqus\.com/i, /outbrain\.com/i,
  /taboola\.com/i, /rubiconproject\.com/i, /pubmatic\.com/i, /casalemedia\.com/i,
  /smartadserver\.com/i, /krxd\.net/i, /omtrdc\.net/i, /chartbeat\.com/i
];

// Identifica se um domínio é um rastreador conhecido
function isKnownTracker(domain) {
  return TRACKER_REGEXES.some(regex => regex.test(domain));
}

// Analisa o eTLD+1 de um hostname (lógica simplificada e robusta para TLDs comuns)
function getETLDplus1(hostname) {
  if (!hostname) return '';
  hostname = hostname.toLowerCase();
  
  // IPs de loopback ou locais
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(':') || hostname === 'localhost') {
    return hostname;
  }
  
  const parts = hostname.split('.');
  if (parts.length <= 2) {
    return hostname;
  }
  
  // Lista de TLDs duplos comuns na internet e no Brasil
  const tld2 = parts.slice(-2).join('.');
  const commonDoubleTlds = [
    'com.br', 'net.br', 'org.br', 'gov.br', 'edu.br', 'arq.br', 'adm.br',
    'co.uk', 'org.uk', 'me.uk', 'ltd.uk',
    'com.au', 'net.au', 'org.au',
    'co.jp', 'ne.jp',
    'co.nz', 'org.nz',
    'com.tr', 'co.in', 'net.in', 'org.in'
  ];
  
  if (commonDoubleTlds.includes(tld2)) {
    return parts.slice(-3).join('.');
  }
  
  return parts.slice(-2).join('.');
}

// Inicializa a estrutura de dados de uma aba
function initTabData(tabId) {
  if (!tabsData[tabId]) {
    tabsData[tabId] = {
      url: '',
      domain: '',
      connections: [],
      cookies: [],
      storage: {},
      fingerprintCalls: [],
      supercookies: {
        hsts: [],
        etags: []
      },
      privacyScore: 100,
      scoreBreakdown: {
        connections: 0,
        cookies: 0,
        storage: 0,
        fingerprint: 0,
        supercookies: 0
      }
    };
  }
}

// Calcula e atualiza o Privacy Score de uma aba
function updatePrivacyScore(tabId) {
  const tabData = tabsData[tabId];
  if (!tabData) return;

  // 1. Penalidade de Conexões de Terceiros
  const unique3rdPartyDomains = new Set();
  let trackerCount = 0;
  
  tabData.connections.forEach(conn => {
    unique3rdPartyDomains.add(conn.domain);
    if (conn.isTracker) {
      trackerCount++;
    }
  });

  const deductConnections = Math.min(20, unique3rdPartyDomains.size * 1) + Math.min(30, trackerCount * 3);

  // 2. Penalidade de Cookies
  let deductCookies = 0;
  tabData.cookies.forEach(cookie => {
    if (cookie.isThirdParty) {
      if (cookie.isPersistent) {
        deductCookies += 2.0;
      } else {
        deductCookies += 1.0;
      }
    } else {
      if (cookie.isPersistent) {
        deductCookies += 0.5;
      }
    }
  });
  deductCookies = Math.min(25, deductCookies);

  // 3. Penalidade de Armazenamento Local
  let deductLocalStorage = 0;
  let deductSessionStorage = 0;
  
  Object.keys(tabData.storage).forEach(domain => {
    const store = tabData.storage[domain];
    if (store.localStorage) {
      deductLocalStorage += store.localStorage.length * 0.5;
    }
    if (store.sessionStorage) {
      deductSessionStorage += store.sessionStorage.length * 0.2;
    }
  });

  const deductStorage = Math.min(10, deductLocalStorage) + Math.min(5, deductSessionStorage);

  // 4. Penalidade de Fingerprinting
  let hasCanvas = false;
  let hasWebGL = false;
  let hasAudio = false;

  tabData.fingerprintCalls.forEach(call => {
    if (call.api === 'Canvas') hasCanvas = true;
    if (call.api === 'WebGL') hasWebGL = true;
    if (call.api === 'AudioContext') hasAudio = true;
  });

  let deductFingerprint = 0;
  let apiCount = 0;
  if (hasCanvas) { deductFingerprint += 15; apiCount++; }
  if (hasWebGL) { deductFingerprint += 15; apiCount++; }
  if (hasAudio) { deductFingerprint += 15; apiCount++; }
  if (apiCount >= 2) { deductFingerprint += 25; } // Penalidade extra se usar múltiplos vetores
  deductFingerprint = Math.min(40, deductFingerprint);

  // 5. Penalidade de Supercookies (HSTS e ETag)
  const supercookieDomainsCount = tabData.supercookies.hsts.length + tabData.supercookies.etags.length;
  const deductSupercookies = Math.min(20, supercookieDomainsCount * 15);

  // Consolidação
  const totalDeductions = deductConnections + deductCookies + deductStorage + deductFingerprint + deductSupercookies;
  tabData.privacyScore = Math.max(0, Math.round(100 - totalDeductions));
  
  tabData.scoreBreakdown = {
    connections: Math.round(deductConnections),
    cookies: Math.round(deductCookies),
    storage: Math.round(deductStorage),
    fingerprint: Math.round(deductFingerprint),
    supercookies: Math.round(deductSupercookies)
  };
}

// Busca cookies associados ao domínio principal e aos domínios de terceiros contactados
function fetchCookiesForTab(tabId) {
  const tabData = tabsData[tabId];
  if (!tabData || !tabData.url) return;

  const domainsToQuery = [tabData.domain];
  tabData.connections.forEach(conn => {
    if (!domainsToQuery.includes(conn.domain)) {
      domainsToQuery.push(conn.domain);
    }
  });

  let processedCount = 0;
  const allCookiesFound = [];

  domainsToQuery.forEach(domain => {
    browser.cookies.getAll({ domain: domain }, function(cookies) {
      if (chrome.runtime.lastError) {
        // Silencia erros caso permissões falhem para algum domínio específico
      }

      if (cookies) {
        cookies.forEach(cookie => {
          const exists = allCookiesFound.some(c => c.name === cookie.name && c.domain === cookie.domain);
          if (!exists) {
            const isThirdParty = getETLDplus1(cookie.domain) !== getETLDplus1(tabData.domain);
            allCookiesFound.push({
              name: cookie.name,
              domain: cookie.domain,
              path: cookie.path,
              isThirdParty: isThirdParty,
              isPersistent: !cookie.session,
              valueLength: cookie.value ? cookie.value.length : 0,
              expirationDate: cookie.expirationDate
            });
          }
        });
      }

      processedCount++;
      if (processedCount === domainsToQuery.length) {
        tabData.cookies = allCookiesFound;
        updatePrivacyScore(tabId);
      }
    });
  });
}

// Throttle para busca de cookies
let cookieFetchTimeout = null;
function triggerCookieFetch(tabId) {
  if (cookieFetchTimeout) clearTimeout(cookieFetchTimeout);
  cookieFetchTimeout = setTimeout(() => {
    fetchCookiesForTab(tabId);
  }, 1200);
}

// INTERCEPTADORES DE REDE
// 1. Identificar Conexões de Terceiros e Recursos
browser.webRequest.onBeforeRequest.addListener(
  function(details) {
    if (details.tabId < 0) return;
    const tabId = details.tabId;
    initTabData(tabId);
    
    const tabData = tabsData[tabId];
    if (!tabData.url) {
      browser.tabs.get(tabId, function(tab) {
        if (tab && tab.url) {
          tabData.url = tab.url;
          tabData.domain = new URL(tab.url).hostname;
        }
      });
    }

    try {
      const requestUrl = new URL(details.url);
      const requestDomain = requestUrl.hostname;
      const resourceType = details.type;
      
      const tabDomain = tabData.domain;
      if (tabDomain) {
        const tabETLD = getETLDplus1(tabDomain);
        const reqETLD = getETLDplus1(requestDomain);
        
        if (tabETLD && reqETLD && tabETLD !== reqETLD) {
          const isTracker = isKnownTracker(requestDomain);
          const exists = tabData.connections.some(c => c.domain === requestDomain && c.type === resourceType);
          
          if (!exists) {
            tabData.connections.push({
              domain: requestDomain,
              type: resourceType,
              isTracker: isTracker,
              timestamp: Date.now()
            });
            updatePrivacyScore(tabId);
            triggerCookieFetch(tabId); // Reavalia cookies se novas conexões aparecem
          }
        }
      }
    } catch (e) {
      // Ignora URLs inválidas ou protocolos internos do chrome/firefox
    }
  },
  { urls: ["<all_urls>"] }
);

// 2. Identificar Supercookies ETag e HSTS na Resposta
browser.webRequest.onHeadersReceived.addListener(
  function(details) {
    if (details.tabId < 0) return;
    const tabId = details.tabId;
    initTabData(tabId);

    try {
      const requestUrl = new URL(details.url);
      const requestDomain = requestUrl.hostname;
      const tabData = tabsData[tabId];
      const tabDomain = tabData.domain;
      if (!tabDomain) return;

      const tabETLD = getETLDplus1(tabDomain);
      const reqETLD = getETLDplus1(requestDomain);

      // Apenas analisa conexões de terceiros para supercookies
      if (tabETLD && reqETLD && tabETLD !== reqETLD) {
        const responseHeaders = details.responseHeaders || [];
        let scoreChanged = false;

        for (let header of responseHeaders) {
          const headerName = header.name.toLowerCase();
          const headerValue = header.value || '';

          // Detecção de ETag suspeito (valor longo, indicando identificador)
          if (headerName === 'etag') {
            const cleanVal = headerValue.replace(/^W\//, '').replace(/"/g, '');
            if (cleanVal.length > 8 && !tabData.supercookies.etags.includes(requestDomain)) {
              tabData.supercookies.etags.push(requestDomain);
              scoreChanged = true;
            }
          }

          // Detecção de HSTS de terceira parte suspeito (para rastreamento de subdomínios)
          if (headerName === 'strict-transport-security') {
            if (headerValue.includes('max-age') && !tabData.supercookies.hsts.includes(requestDomain)) {
              tabData.supercookies.hsts.push(requestDomain);
              scoreChanged = true;
            }
          }
        }

        if (scoreChanged) {
          updatePrivacyScore(tabId);
        }
      }
    } catch (e) {
      // Ignora erros
    }
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"]
);

// 3. Identificar ETag enviado de volta pelo browser (If-None-Match)
browser.webRequest.onBeforeSendHeaders.addListener(
  function(details) {
    if (details.tabId < 0) return;
    const tabId = details.tabId;
    initTabData(tabId);

    try {
      const requestUrl = new URL(details.url);
      const requestDomain = requestUrl.hostname;
      const tabData = tabsData[tabId];
      const tabDomain = tabData.domain;
      if (!tabDomain) return;

      const tabETLD = getETLDplus1(tabDomain);
      const reqETLD = getETLDplus1(requestDomain);

      if (tabETLD && reqETLD && tabETLD !== reqETLD) {
        const requestHeaders = details.requestHeaders || [];
        for (let header of requestHeaders) {
          const headerName = header.name.toLowerCase();
          if (headerName === 'if-none-match') {
            if (!tabData.supercookies.etags.includes(requestDomain)) {
              tabData.supercookies.etags.push(requestDomain);
              updatePrivacyScore(tabId);
            }
          }
        }
      }
    } catch (e) {
      // Ignora erros
    }
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders"]
);

// COMUNICAÇÃO DE RUNTIME (Content Script & Popup)
browser.runtime.onMessage.addListener(function(message, sender, sendResponse) {
  // Chamada do Popup
  if (message.type === 'GET_TAB_DATA') {
    const activeTabId = message.tabId;
    if (activeTabId && tabsData[activeTabId]) {
      sendResponse(tabsData[activeTabId]);
    } else {
      sendResponse(null);
    }
    return true; // Mantém o canal de resposta assíncrono ativo
  }

  // Mensagens enviadas pelos Content Scripts das abas
  if (!sender.tab || sender.tab.id < 0) return;
  const tabId = sender.tab.id;
  initTabData(tabId);
  const tabData = tabsData[tabId];

  if (message.type === 'FINGERPRINT_DETECTED') {
    const fEvent = message.data;
    
    // Evita acumular logs idênticos em menos de 2 segundos para o mesmo script/API
    const isDuplicate = tabData.fingerprintCalls.some(f => 
      f.api === fEvent.api && 
      f.method === fEvent.method && 
      f.caller === fEvent.caller &&
      (fEvent.timestamp - f.timestamp < 2000)
    );

    if (!isDuplicate) {
      tabData.fingerprintCalls.push(fEvent);
      updatePrivacyScore(tabId);
    }
  } 
  
  else if (message.type === 'STORAGE_UPDATE') {
    const storageData = message.data;
    const domain = storageData.domain;

    tabData.storage[domain] = {
      localStorage: storageData.localStorage,
      sessionStorage: storageData.sessionStorage,
      isFrame: storageData.isFrame
    };

    updatePrivacyScore(tabId);
  }
});

// MONITORAMENTO DE ABAS (Gerenciamento de Ciclo de Vida)
browser.tabs.onUpdated.addListener(function(tabId, changeInfo, tab) {
  // Quando a página inicia o carregamento de uma nova navegação, resetamos o estado
  if (changeInfo.status === 'loading') {
    if (changeInfo.url || (tab.url && (!tabsData[tabId] || tabsData[tabId].url !== tab.url))) {
      tabsData[tabId] = {
        url: tab.url,
        domain: tab.url ? new URL(tab.url).hostname : '',
        connections: [],
        cookies: [],
        storage: {},
        fingerprintCalls: [],
        supercookies: {
          hsts: [],
          etags: []
        },
        privacyScore: 100,
        scoreBreakdown: {
          connections: 0,
          cookies: 0,
          storage: 0,
          fingerprint: 0,
          supercookies: 0
        }
      };
    }
  } 
  // Quando o carregamento é concluído, garantimos a leitura final de cookies
  else if (changeInfo.status === 'complete') {
    initTabData(tabId);
    if (tab.url) {
      tabsData[tabId].url = tab.url;
      tabsData[tabId].domain = new URL(tab.url).hostname;
    }
    triggerCookieFetch(tabId);
  }
});

// Remove os dados do mapa em memória quando a aba é fechada
browser.tabs.onRemoved.addListener(function(tabId) {
  delete tabsData[tabId];
});
