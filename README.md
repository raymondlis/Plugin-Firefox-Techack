# Techack Privacy Guard — Extensão de Privacidade para Firefox

A **Techack Privacy Guard** é uma extensão para o navegador Mozilla Firefox. Ela monitora o tráfego da rede, analisa a memória do seu navegador e detecta quando um site tenta "adivinhar" quem é você usando as peças de hardware do seu computador.

---

## Como Instalar e Testar no seu Firefox

1. Abra o navegador **Mozilla Firefox**.
2. Na barra de endereços (onde você digita os sites), digite **`about:debugging`** e aperte **Enter**.
3. No menu esquerdo, clique em **"Este Firefox"** (ou *This Firefox*).
4. Procure pela seção de Extensões e clique no botão **"Carregar extensão temporária..."** (ou *Load Temporary Add-on...*).
5. Na janela de arquivos que abrir, vá até a pasta deste projeto e selecione o arquivo **`manifest.json`**.
6. Pronto! O ícone de escudo azul do **Techack Privacy Guard** vai aparecer no canto superior direito do seu navegador.
7. Acesse um site como **`g1.com`**, abra o popup da extensão e veja a nota do site.



---

##  O que a Extensão Detecta?

### 1. Conexões de Terceiros (Aba "Rede")
Quando você entra em um site (ex: `g1.com`), ele frequentemente carrega coisas de outros sites (como fontes do Google, imagens do Facebook ou scripts de propaganda). Essas são as chamadas **conexões de terceira parte**.
* **O que a extensão faz:** Lista todos esses endereços externos e avisa com uma etiqueta vermelha **`RASTREADOR`** quando o domínio pertence a uma empresa de propaganda ou rastreamento conhecida.

### 2. Cookies (Aba "Cookies")
Cookies são pequenos arquivos de texto que os sites salvam no seu navegador para lembrar de você (como manter você logado ou lembrar o que colocou no carrinho de compras).
* **De Primeira Parte:** Salvos pelo próprio site que você está visitando (seguros/comuns).
* **De Terceira Parte:** Salvos por anúncios embutidos no site para seguir você por onde navegar.
* **De Sessão:** Apagados assim que você fecha o navegador.
* **Persistentes:** Têm data de validade e continuam no seu computador mesmo se você fechar tudo.

### 3. Armazenamento Local (Aba "Cookies" -> Web Storage)
Além dos cookies, os sites modernos usam o **Web Storage** (`localStorage` e `sessionStorage`). Eles funcionam como pequenos bancos de dados dentro do seu navegador.
* **O que a extensão faz:** Mostra exatamente o nome de cada informação salva ali, o tamanho que ela ocupa em bytes e de qual site ela veio (detectando inclusive se veio de banners invisíveis dentro da página).

### 4. Fingerprinting (Aba "Identidade")
Já que os navegadores modernos permitem bloquear cookies, as empresas de rastreamento criaram uma técnica chamada **Browser Fingerprinting** (Impressão Digital do Navegador). O site tenta ler detalhes das peças físicas do seu computador (placa de vídeo, placa de som, resolução de tela) para criar um perfil único sobre você que não pode ser apagado.
* **Canvas API:** O site desenha uma imagem oculta de fundo para ver como seu computador processa pixels.
* **WebGL API:** O site pergunta os modelos exatos e fabricantes da sua placa de vídeo (GPU).
* **AudioContext:** O site emite notas sonoras imperceptíveis para analisar como sua placa de som processa áudio.
* **O que a extensão faz:** Intercepta todas essas tentativas ocultas, mostra qual API tentaram usar e o **link exato do script invasor** que fez isso.

### 5. Supercookies (Alertas especiais na Aba "Cookies")
São formas avançadas de rastreamento que não usam cookies comuns. Eles tentam esconder identificadores em recursos de cache de arquivos do navegador (chamados de **ETags**) ou usam truques com protocolos de segurança (**HSTS**) para que você continue sendo rastreado mesmo se limpar seus cookies.
* **O que a extensão faz:** Identifica se um script externo está abusando de ETags ou regras HSTS e mostra um banner de aviso vermelho.

---

## Como funciona a Nota de Privacidade (Privacy Score)?

Para facilitar a leitura, a extensão dá uma **nota de 0 a 100** para o site atual. Toda página começa com a nota **100** (máxima privacidade), e os pontos vão caindo de acordo com os riscos encontrados:

* **Conexões com sites externos:** Perde **1 ponto** para cada domínio diferente e **3 pontos** se for um rastreador conhecido de anúncios.
* **Cookies e Armazenamento:** Cookies de terceiros que duram muito tempo tiram mais pontos (**2 pontos**) do que cookies comuns ou de sessão. Cada informação salva no banco de dados local também tira pequenas frações de pontos.
* **Supercookies:** Se a extensão suspeitar que estão usando técnicas de ETags ou HSTS para contornar sua limpeza de cache, a página perde **15 pontos** na hora.
* **Fingerprinting:** Tentar ler as peças físicas do seu computador tira **15 pontos** por tentativa, com uma punição extra se o site tentar usar várias técnicas ao mesmo tempo.

### As cores da sua nota:
* 🟢 **90 a 100 (Excelente):** Site altamente seguro, sem anúncios invasivos ou rastreamento abusivo.
* 🟡 **60 a 89 (Atenção):** Site comum. Usa cookies normais e algumas conexões de terceiros para funcionar.
* 🔴 **0 a 59 (Risco):** O site usa técnicas agressivas de rastreamento de hardware (Fingerprinting), supercookies ou está entupido de conexões com servidores de anúncios.

---
