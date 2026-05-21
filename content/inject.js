(function() {
  // Evitar injeção duplicada
  if (window.__techack_priv_injected) return;
  window.__techack_priv_injected = true;

  // Função para identificar qual script de terceiros ou da página fez a chamada
  function getCallerScript() {
    try {
      const err = new Error();
      const stack = err.stack || '';
      const lines = stack.split('\n');
      
      for (let line of lines) {
        if (!line) continue;
        if (line.includes('inject.js') || line.includes('getCallerScript')) continue;
        
        // Extrai URLs do formato do Firefox (ex: functionName@https://url.com/path.js:12:34 ou apenas a URL)
        const match = line.match(/(https?:\/\/[^\s\)]+)/) || line.match(/@([^\s\)]+)/);
        if (match && !match[1].includes('inject.js')) {
          // Remove possíveis colchetes, parênteses ou números de linha no fim
          let url = match[1].split('?')[0].split('#')[0];
          // Limpa caracteres extras comuns em stacks do Firefox
          url = url.replace(/:\d+:\d+$/, '').replace(/:\d+$/, '');
          return url;
        }
      }
    } catch (e) {
      // Ignora falhas na análise de stack para evitar quebra do site legítimo
    }
    return 'Script Inline / Desconhecido';
  }

  // Dispara o evento de detecção para o content script interceptar
  function reportDetection(api, method, details = {}) {
    const caller = getCallerScript();
    const event = new CustomEvent('TechackFingerprintDetected', {
      detail: {
        api: api,
        method: method,
        caller: caller,
        timestamp: Date.now(),
        details: details
      }
    });
    window.dispatchEvent(event);
  }

  // --- Monitorar Canvas API ---
  try {
    if (window.HTMLCanvasElement && HTMLCanvasElement.prototype.toDataURL) {
      const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function(...args) {
        reportDetection('Canvas', 'toDataURL', {
          width: this.width,
          height: this.height
        });
        return originalToDataURL.apply(this, args);
      };
    }
  } catch (e) {
    console.error('[Techack] Falha ao envelopar Canvas.toDataURL:', e);
  }

  try {
    if (window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype.getImageData) {
      const originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData = function(...args) {
        reportDetection('Canvas', 'getImageData', {
          x: args[0],
          y: args[1],
          width: args[2],
          height: args[3]
        });
        return originalGetImageData.apply(this, args);
      };
    }
  } catch (e) {
    console.error('[Techack] Falha ao envelopar Canvas.getImageData:', e);
  }

  // --- Monitorar WebGL API (Leitura de informações de hardware) ---
  function wrapWebGL(protoName, proto) {
    if (!proto || !proto.getParameter) return;
    try {
      const originalGetParameter = proto.getParameter;
      proto.getParameter = function(parameter) {
        // Constantes comuns para identificar a GPU e fornecedor (usado em fingerprinting)
        // 37445 = UNMASKED_RENDERER_VENDOR_SG
        // 37446 = UNMASKED_RENDERER_SG
        // 7936 = VENDOR
        // 7937 = RENDERER
        // 7938 = VERSION
        const isSuspiciousParam = (
          parameter === 37445 || 
          parameter === 37446 || 
          parameter === 7936 || 
          parameter === 7937 || 
          parameter === 7938
        );

        if (isSuspiciousParam) {
          let paramName = 'Outro Parâmetro';
          if (parameter === 37445) paramName = 'UNMASKED_RENDERER_VENDOR_SG';
          else if (parameter === 37446) paramName = 'UNMASKED_RENDERER_SG';
          else if (parameter === 7936) paramName = 'VENDOR';
          else if (parameter === 7937) paramName = 'RENDERER';
          else if (parameter === 7938) paramName = 'VERSION';

          reportDetection('WebGL', 'getParameter', {
            parameter: paramName,
            parameterId: parameter
          });
        }
        return originalGetParameter.apply(this, arguments);
      };
    } catch (e) {
      console.error('[Techack] Falha ao envelopar WebGL.getParameter em ' + protoName + ':', e);
    }
  }

  if (window.WebGLRenderingContext) {
    wrapWebGL('WebGLRenderingContext', WebGLRenderingContext.prototype);
  }
  if (window.WebGL2RenderingContext) {
    wrapWebGL('WebGL2RenderingContext', WebGL2RenderingContext.prototype);
  }

  // --- Monitorar AudioContext API ---
  function wrapAudioContext(contextName, proto) {
    if (!proto) return;
    
    if (proto.createOscillator) {
      try {
        const originalCreateOscillator = proto.createOscillator;
        proto.createOscillator = function(...args) {
          reportDetection('AudioContext', 'createOscillator');
          return originalCreateOscillator.apply(this, args);
        };
      } catch (e) {
        console.error('[Techack] Falha ao envelopar createOscillator em ' + contextName + ':', e);
      }
    }

    if (proto.createDynamicsCompressor) {
      try {
        const originalCreateDynamicsCompressor = proto.createDynamicsCompressor;
        proto.createDynamicsCompressor = function(...args) {
          reportDetection('AudioContext', 'createDynamicsCompressor');
          return originalCreateDynamicsCompressor.apply(this, args);
        };
      } catch (e) {
        console.error('[Techack] Falha ao envelopar createDynamicsCompressor em ' + contextName + ':', e);
      }
    }
  }

  if (window.AudioContext) {
    wrapAudioContext('AudioContext', AudioContext.prototype);
  }
  if (window.webkitAudioContext) {
    wrapAudioContext('webkitAudioContext', webkitAudioContext.prototype);
  }
})();
