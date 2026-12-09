# DocSnap AI

**Acesse o aplicativo:** [https://ghfidelis.github.io/docsnap-ai/](https://ghfidelis.github.io/docsnap-ai/)

Aplicativo web **mobile-first** de conferência logística para peças agrícolas **CLAAS**, utilizando visão computacional via API do Google Gemini diretamente no navegador (100% client-side).

---

## Objetivo

Agilizar e padronizar a conferência de recebimento de peças técnicas CLAAS diretamente no celular do conferente. A partir de uma foto da etiqueta da peça e do pedido esperado, o sistema:

- Extrai e valida o código no padrão **CLAAS** (`CL` seguido de exatamente 9 dígitos numéricos, ex.: `CL000123456`).
- Interpreta quantidades no padrão alemão **`ST`** (*Stück* = peças), ex.: `2 ST (2 peças)`.
- Traduz a descrição técnica do inglês para o português (`EN → PT`).
- Compara a etiqueta lida com o pedido esperado e, em caso de divergência (`aprovado: false`), gera um texto formal curto de **ocorrência** pronto para cópia.

---

## Como Funciona

O projeto é **100% Vanilla** (HTML5, CSS3 e JavaScript ES6+), sem frameworks, bundlers ou backend:

1. **Captura / Upload:** O usuário informa o pedido esperado (ou seleciona um chip de exemplo) e tira uma foto pela câmera traseira (`capture="environment"`) ou envia uma imagem da etiqueta.
2. **Conversão Local:** A imagem é convertida para Base64 no próprio navegador via `FileReader`.
3. **Análise Multimodal (Gemini):** Uma requisição `POST` via `fetch` é enviada diretamente ao endpoint `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent` com `generationConfig: { response_mime_type: "application/json" }`.
4. **Validação Determinística:** Além da resposta probabilística da IA, todo código extraído passa obrigatoriamente pela função `validarCodigoClaas` com Regex `/^CL\d{9}$/` (após remoção de espaços e conversão para maiúsculas), garantindo conformidade estrita com o padrão CLAAS.
5. **Resultado e Ocorrência:** O card de resultado exibe o status (`status-ok` ou `status-erro`), os campos estruturados e, se houver reprovação, uma caixa copiável com o texto da ocorrência.

### Histórico do Turno

O aplicativo mantém um **Histórico do Turno** local no navegador para que o conferente possa acompanhar rapidamente as conferências já realizadas (código CLAAS, status de aprovação e resumo), facilitando a revisão de itens durante o expediente sem depender de servidor.

### Suporte a PWA Instalável

O **DocSnap AI** possui suporte a **PWA (Progressive Web App)** instalável, permitindo adicionar o aplicativo diretamente à tela inicial do smartphone (Android/iOS) a partir do navegador em HTTPS, oferecendo experiência em tela cheia e acesso rápido no dia a dia da operação.

### Estrutura de Arquivos

- `index.html` — Interface mobile-first (`max-width: 480px`), campo da chave API, pedido esperado com chips de exemplo, upload/câmera e card de resultado.
- `style.css` — Tema escuro (`#0b1120`), layout responsivo e estilos de status/ocorrência.
- `app.js` — Persistência da chave no `localStorage`, conversão Base64, chamada REST à API Gemini, validação Regex e renderização.

---

## Configuração da Chave de API

Por segurança, **nenhuma chave de API é armazenada no código-fonte**.

1. Gere uma chave de API no [Google AI Studio](https://aistudio.google.com/).
2. Ao abrir o **DocSnap AI**, informe sua chave no campo correspondente na interface.
3. A chave é salva exclusivamente no navegador do usuário via `localStorage` (`gemini_api_key`).

---

## Publicação Estática (GitHub Pages)

Como o aplicativo utiliza apenas arquivos estáticos e caminhos relativos (`style.css`, `app.js`), ele pode ser hospedado gratuitamente no **GitHub Pages** com suporte nativo a **HTTPS** (necessário para acesso à câmera em dispositivos móveis):

1. No repositório do GitHub, acesse **Settings → Pages**.
2. Em **Source**, selecione **Deploy from a branch**.
3. Escolha a branch `main` e a pasta `/ (root)`, depois clique em **Save**.
4. Após alguns instantes, o aplicativo estará disponível na URL HTTPS gerada pelo GitHub Pages (`https://<usuario>.github.io/<repositorio>/`).
