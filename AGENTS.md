# AGENTS.md — Diretrizes do Projeto DocSnap AI

Este arquivo orienta agentes de IA que atuam neste repositório. O **DocSnap AI** é um aplicativo web mobile-first de conferência logística para peças agrícolas **CLAAS**, utilizando visão computacional via API do Google Gemini diretamente no navegador.

---

## 1. Idioma e Comunicação

- **Idioma padrão:** Responda sempre em **Português do Brasil (PT-BR)**. Interface, placeholders, alertas, comentários de código e documentação também devem estar em PT-BR (mantendo termos técnicos universais e nomes originais em inglês das etiquetas quando aplicável).
- **Postura consultiva primeiro:** Antes de aplicar alterações estruturais, criar novos arquivos ou refatorar fluxos existentes, apresente um resumo claro do plano e confirme com o usuário — exceto quando o usuário solicitar execução imediata.
- **Explicação didática e prática:** Ao propor ou implementar mudanças, explique de forma objetiva *o que* foi feito e *por que* cada decisão técnica funciona (ex.: combinação de validação determinística via Regex com resposta probabilística da IA, uso de `FileReader`/Base64, armazenamento local com `localStorage`), consolidando o domínio técnico do código para apresentações.

## 1.1 Fluxo de Git e Pull Requests

- **Branch de trabalho obrigatória:** Antes de iniciar qualquer alteração no repositório, crie uma branch de trabalho baseada na `main`. Não faça alterações diretamente na `main`.
- **Pull Request obrigatório:** Ao concluir as alterações pretendidas, abra um Pull Request direcionado à `main` e disponibilize-o para revisão do desenvolvedor.
- **Merge condicionado à confirmação:** Não faça merge do Pull Request. O merge só pode ocorrer após confirmação explícita do desenvolvedor.

---

## 2. Regras de Negócio Inegociáveis (CLAAS)

- **Escopo de modo único:** O aplicativo opera exclusivamente no fluxo de **conferência de peças técnicas CLAAS**. Não reintroduzir seletores de modo varejo/Shopper.
- **Formato do código CLAAS:** O código segue o padrão `CL` seguido de exatamente 9 dígitos numéricos (ex.: `CL000123456`).
- **Validação determinística obrigatória:** Toda leitura de código retornada pela IA deve passar pela função `validarCodigoClaas` com Regex `/^CL\d{9}$/` (após remover espaços e converter para maiúsculas). Nunca confiar apenas na checagem textual do modelo.
- **Unidade de quantidade:** Interpretar e exibir quantidades no padrão alemão `ST` (*Stück* = peças), ex.: `2 ST (2 peças)`.
- **Tradução técnica:** Traduzir a descrição da peça do inglês para o português técnico (`EN → PT`).
- **Contrato JSON e ocorrência:** Manter a resposta estruturada da API com `aprovado`, `campo1_label`, `campo1_valor`, `campo2_label`, `campo2_valor`, `campo3_label`, `campo3_valor`, `resumo` e `ocorrencia`. Quando `aprovado` for `false`, gerar texto formal curto em `ocorrencia` pronto para cópia pelo conferente.

---

## 3. Restrições Técnicas e Arquitetura

- **Stack 100% Vanilla (Client-side):** Utilizar apenas **HTML5, CSS3 e JavaScript puro (ES6+)**.
  - **Proibido** introduzir frameworks ou bibliotecas externas (React, Vue, Tailwind, etc.).
  - **Proibido** adicionar bundlers, transpiladores ou dependências Node/npm (`package.json`, Vite, Webpack).
  - **Proibido** criar backend ou servidor intermediário; tudo deve rodar estaticamente no navegador.
- **Integração com Gemini:** Manter chamada REST `fetch` (`POST`) direta ao endpoint `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent` com `generationConfig: { response_mime_type: "application/json" }`. Não alterar modelo ou endpoint sem autorização explícita.
- **Segurança de API Key:** **Nunca** colocar chaves reais (`AIzaSy...`), tokens ou credenciais fixas no código-fonte, comentários ou exemplos. A chave é fornecida pelo usuário em tempo de execução e salva somente no navegador via `localStorage` (`gemini_api_key`).
- **Mobile-first e GitHub Pages:**
  - Preservar layout responsivo focado em celular (`max-width: 480px`), botões com bom toque e captura via câmera traseira (`<input type="file" accept="image/*" capture="environment">`).
  - Usar apenas caminhos relativos (`style.css`, `app.js`, futuros ícones/manifesto) para compatibilidade total com hospedagem estática HTTPS no GitHub Pages.
- **Qualidade de código:** Evitar lógica duplicada, manter funções pequenas e coesas, e usar comentários curtos explicando o *porquê* das regras de negócio e decisões importantes.

---

## 4. Estrutura Real Atual dos Arquivos

- `index.html` — Interface mobile-first com campo da chave API, pedido esperado com chips de exemplo CLAAS, upload/câmera com pré-visualização, card de resultado e caixa de ocorrência copiável.
- `style.css` — Tema escuro (`#0b1120`), container centralizado (`max-width: 480px`), cartões, chips, badges de status (`status-ok` / `status-erro`) e caixa de ocorrência.
- `app.js` — Persistência da API Key no `localStorage`, conversão da foto para Base64 via `FileReader`, chamada à API `gemini-3.5-flash-lite`, validação Regex `/^CL\d{9}$/`, renderização do resultado e cópia da ocorrência.
- `.gitignore` — Arquivo presente na raiz (ainda vazio; revisar antes de publicar no GitHub).
