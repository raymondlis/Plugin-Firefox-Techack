(function() {
  // Evitar injeção dupla no mesmo frame
  if (window.__techack_content_injected) return;
  window.__techack_content_injected = true;

  // 1. Injetar o script 'inject.js' síncronamente no contexto da página
  try {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('content/inject.js');
    // Força a inserção o mais cedo possível no documentElement
    (document.head || document.documentElement).appendChild(script);
    script.onload = function() {
      script.remove();
    };
  } catch (e) {
    console.error('[Techack] Erro ao injetar script de monitoramento:', e);
  }

  // 2. Escutar os eventos customizados vindos do 'inject.js'
  window.addEventListener('TechackFingerprintDetected', function(e) {
    try {
      chrome.runtime.sendMessage({
        type: 'FINGERPRINT_DETECTED',
        data: e.detail
      });
    } catch (err) {
      // Ignora erros se o canal de comunicação da extensão for encerrado
    }
  });

  // 3. Analisar dados de localStorage e sessionStorage
  function getStorageData() {
    const localData = [];
    const sessionData = [];

    // Tentar obter dados do localStorage
    try {
      if (window.localStorage) {
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          const value = window.localStorage.getItem(key);
          // Estima o tamanho ocupado em bytes (UTF-16 usa 2 bytes por caractere)
          const size = (key.length + (value ? value.length : 0)) * 2;
          localData.push({ key, size });
        }
      }
    } catch (e) {
      // Alguns sites bloqueiam o acesso ao Storage em iframes de terceiros por políticas de segurança
    }

    // Tentar obter dados do sessionStorage
    try {
      if (window.sessionStorage) {
        for (let i = 0; i < window.sessionStorage.length; i++) {
          const key = window.sessionStorage.key(i);
          const value = window.sessionStorage.getItem(key);
          const size = (key.length + (value ? value.length : 0)) * 2;
          sessionData.push({ key, size });
        }
      }
    } catch (e) {
      // Silenciar erros de restrição
    }

    return { localData, sessionData };
  }

  // Enviar os dados de armazenamento da aba ao background
  function sendStorageUpdate() {
    try {
      const data = getStorageData();
      chrome.runtime.sendMessage({
        type: 'STORAGE_UPDATE',
        data: {
          localStorage: data.localData,
          sessionStorage: data.sessionData,
          domain: window.location.hostname,
          isFrame: window !== window.top // Identifica se os dados vêm de um iframe
        }
      });
    } catch (err) {
      // Ignorar erros se a aba for recarregada ou fechada
    }
  }

  // Envia no carregamento inicial da página
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sendStorageUpdate);
  } else {
    sendStorageUpdate();
  }

  window.addEventListener('load', sendStorageUpdate);

  // Monitorar dinamicamente por meio de interações com a página (formulários, cliques)
  // que frequentemente gravam novos dados no armazenamento local
  window.addEventListener('click', function() {
    setTimeout(sendStorageUpdate, 500); // Aguarda um pequeno delay para que scripts modifiquem o storage
  });

  window.addEventListener('submit', function() {
    setTimeout(sendStorageUpdate, 500);
  });

  // Também realiza varreduras periódicas a cada 3 segundos
  setInterval(sendStorageUpdate, 3000);
})();
