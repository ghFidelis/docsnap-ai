const apiKeyInput = document.getElementById('apiKey');
const toggleApiKeyBtn = document.getElementById('toggleApiKey');

apiKeyInput.value = localStorage.getItem('gemini_api_key') || '';
apiKeyInput.addEventListener('input', () => {
  localStorage.setItem('gemini_api_key', apiKeyInput.value.trim());
});

if (toggleApiKeyBtn) {
  toggleApiKeyBtn.addEventListener('click', () => {
    const oculta = apiKeyInput.type === 'password';
    apiKeyInput.type = oculta ? 'text' : 'password';
    toggleApiKeyBtn.textContent = oculta ? '🙈' : '👁️';
    toggleApiKeyBtn.setAttribute('aria-label', oculta ? 'Ocultar chave API' : 'Mostrar chave API');
  });
}

function setExemplo(texto) {
  document.getElementById('expected').value = texto;
}

// Extrai apenas código CL + 9 dígitos, nome da peça e quantidade em ST de textos copiados do ERP
function limparItensPedido(texto) {
  const linhas = texto.split(/\r?\n/);
  const itensLimpos = [];

  for (const linha of linhas) {
    const matchCodigo = linha.match(/CL\s*\d{9}/i);
    if (!matchCodigo) continue;

    const codigo = matchCodigo[0].replace(/\s+/g, '').toUpperCase();
    // Aceita quantidade decimal e unidade opcional, pois o PDF pode remover espaços.
    const matchQtd = linha.match(/(\d+(?:[.,]\d+)?)(?:\s*(?:ST|PÇ|PC|UNID|UN))?\s*$/i);
    if (!matchQtd) continue;
    const quantidade = parseFloat(matchQtd[1].replace(',', '.'));
    if (Number.isNaN(quantidade)) continue;

    const aposCodigo = linha.slice(linha.search(/CL\s*\d{9}/i) + matchCodigo[0].length);
    const nomePeca = aposCodigo.split('(')[0]
      .replace(/(\d+(?:[.,]\d+)?)(?:\s*(?:ST|PÇ|PC|UNID|UN))?\s*$/i, ' ')
      .replace(/\b\d{4}\.\d{2}\.\d{2}\b/g, ' ')
      .replace(/\b\d{8}\b/g, ' ')
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|gr)\b/gi, ' ')
      .replace(/(?:R\$|USD|EUR|€|\$)\s*\d[\d.,]*/gi, ' ')
      .replace(/[|;\t]+/g, ' ')
      .replace(/^\s*[-–—]+\s*|\s*[-–—]+\s*$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!nomePeca) continue;
    itensLimpos.push(`${codigo} - ${nomePeca} - ${quantidade} ST`);
  }

  return itensLimpos;
}

function extrairItensPedido() {
  const textarea = document.getElementById('expected');
  const texto = textarea.value.trim();
  if (!texto) return;

  const itensLimpos = limparItensPedido(texto);
  if (itensLimpos.length === 0) {
    alert('Nenhum item completo (código CLAAS, descrição e quantidade ST) encontrado no texto.');
    return;
  }
  textarea.value = itensLimpos.join('\n');
}

async function importarChecklistPdf(event) {
  const arquivo = event.target.files[0];
  event.target.value = '';
  if (!arquivo) return;
  if (!window.pdfjsLib) {
    alert('Não foi possível carregar o leitor de PDF. Verifique sua conexão e tente novamente.');
    return;
  }

  const botao = document.getElementById('btnImportarChecklist');
  botao.disabled = true;
  botao.textContent = 'Lendo checklist...';
  try {
    const pdf = await pdfjsLib.getDocument({ data: await arquivo.arrayBuffer() }).promise;
    const linhas = [];
    for (let numeroPagina = 1; numeroPagina <= pdf.numPages; numeroPagina += 1) {
      const pagina = await pdf.getPage(numeroPagina);
      const conteudo = await pagina.getTextContent();
      const itensPagina = [];
      for (const item of conteudo.items) {
        if (!item.str || !item.str.trim()) continue;
        itensPagina.push({ x: item.transform[4], y: item.transform[5], texto: item.str.trim() });
      }
      // O ERP pode posicionar colunas da mesma linha com pequenas diferenças de y.
      const linhasPagina = [];
      for (const item of itensPagina.sort((a, b) => b.y - a.y || a.x - b.x)) {
        let linha = linhasPagina.find((candidata) => Math.abs(candidata.y - item.y) <= 3);
        if (!linha) { linha = { y: item.y, itens: [] }; linhasPagina.push(linha); }
        linha.itens.push(item);
      }
      const linhasOrdenadas = linhasPagina.sort((a, b) => b.y - a.y)
        .map(({ itens }) => itens.sort((a, b) => a.x - b.x).map((item) => item.texto).join(''));
      linhas.push(...linhasOrdenadas);
    }

    const itensLimpos = limparItensPedido(linhas.join('\n'));
    if (itensLimpos.length === 0) {
      alert('Nenhum item completo (CL + 9 dígitos, descrição e quantidade ST) encontrado no PDF.');
      return;
    }
    document.getElementById('expected').value = itensLimpos.join('\n');
  } catch (erro) {
    alert(`Não foi possível ler o PDF: ${erro.message}`);
  } finally {
    botao.disabled = false;
    botao.textContent = '📄 Importar checklist (PDF)';
  }
}

document.getElementById('checklistPdf').addEventListener('change', importarChecklistPdf);

let selectedFile = null;

function previewImage(event) {
  const file = event.target.files[0];
  if (!file) return;
  selectedFile = file;
  const img = document.getElementById('preview');
  img.src = URL.createObjectURL(file);
  img.style.display = 'block';
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Regra de negócio determinística: valida se o código segue o padrão CL + 9 dígitos
function validarCodigoClaas(codigo) {
  if (!codigo) return false;
  const limpo = codigo.replace(/\s+/g, '').toUpperCase();
  return /^CL\d{9}$/.test(limpo);
}

async function analisarImagem() {
  const apiKey = apiKeyInput.value.trim();
  const expected = document.getElementById('expected').value.trim();
  const file = selectedFile;
  const btn = document.getElementById('btnAnalisar');

  if (!apiKey) return alert('Cole sua chave API do Gemini primeiro!');
  if (!file) return alert('Selecione ou tire uma foto da etiqueta!');

  btn.disabled = true;
  btn.textContent = 'Analisando com IA...';

  try {
    const base64Data = await fileToBase64(file);

    const promptClaas = `Você é um conferente especialista em peças agrícolas CLAAS.
Analise a etiqueta da imagem e compare com o pedido esperado: "${expected || 'Extrair código, descrição em inglês/português e quantidade ST'}".
Regras importantes:
- O código da peça CLAAS começa com "CL" seguido de 9 dígitos numéricos (ex: CL000123456). Remova espaços extras ao formatar o código.
- A quantidade vem no padrão alemão "ST" (Stück = peças), ex: "2 ST" significa 2 peças.
- Traduza o nome da peça do inglês para o português técnico.

Responda EXATAMENTE neste JSON puro:
{
  "aprovado": true ou false,
  "campo1_label": "Código CLAAS",
  "campo1_valor": "código no formato CLxxxxxxxxx ou Não identificado",
  "campo2_label": "Peça (EN → PT)",
  "campo2_valor": "Nome em Inglês → Tradução em Português",
  "campo3_label": "Quantidade",
  "campo3_valor": "ex: 2 ST (2 peças)",
  "resumo": "parecer objetivo em 2 linhas sobre a conferência",
  "ocorrencia": "se aprovado for false, escreva mensagem formal curta para o supervisor relatando a divergência. Se true, deixe vazio."
}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: promptClaas },
              { inline_data: { mime_type: file.type, data: base64Data } }
            ]
          }],
          generationConfig: { response_mime_type: "application/json" }
        })
      }
    );

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);

    const result = JSON.parse(data.candidates[0].content.parts[0].text);
    exibirResultado(result);

  } catch (err) {
    alert('Erro ao analisar: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Analisar Etiqueta com IA';
  }
}

function exibirResultado(result) {
  const card = document.getElementById('resultadoCard');
  const badge = document.getElementById('statusBadge');
  const regexTag = document.getElementById('regexTag');
  const dadosGrid = document.getElementById('dadosExtraidos');
  const parecer = document.getElementById('parecerTexto');
  const ocorrenciaBox = document.getElementById('ocorrenciaBox');
  const ocorrenciaTexto = document.getElementById('ocorrenciaTexto');

  // Validação determinística do código CLAAS via Regex (CL + 9 dígitos)
  const valido = validarCodigoClaas(result.campo1_valor);
  const aprovadoFinal = Boolean(result.aprovado) && valido;
  const ocorrenciaFinal = (result.ocorrencia || '').trim() || (!valido
    ? `Divergência detectada na conferência da etiqueta CLAAS: o código extraído ("${result.campo1_valor || 'não identificado'}") não atende ao padrão obrigatório CL + 9 dígitos.`
    : '');

  card.style.display = 'block';
  card.className = 'card ' + (aprovadoFinal ? 'status-ok' : 'status-erro');
  badge.className = 'badge ' + (aprovadoFinal ? 'badge-ok' : 'badge-erro');
  badge.textContent = aprovadoFinal ? '✅ CONFERÊNCIA APROVADA' : '⚠️ DIVERGÊNCIA DETECTADA';

  regexTag.style.display = 'inline-block';
  regexTag.textContent = valido ? '✔ Padrão CL+9 dígitos OK' : '⚠ Formato CL inválido';

  dadosGrid.innerHTML = `
    <strong>${result.campo1_label}:</strong> ${result.campo1_valor}<br>
    <strong>${result.campo2_label}:</strong> ${result.campo2_valor}<br>
    <strong>${result.campo3_label}:</strong> ${result.campo3_valor}
  `;

  parecer.textContent = result.resumo;

  if (!aprovadoFinal && ocorrenciaFinal) {
    ocorrenciaBox.style.display = 'block';
    ocorrenciaTexto.textContent = ocorrenciaFinal;
  } else {
    ocorrenciaBox.style.display = 'none';
  }

  salvarNoHistorico({
    horario: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    aprovado: aprovadoFinal,
    codigo: result.campo1_valor || 'Não identificado',
    descricao: result.campo2_valor || '-',
    quantidade: result.campo3_valor || '-'
  });
}

function copiarOcorrencia() {
  const texto = document.getElementById('ocorrenciaTexto').textContent;
  navigator.clipboard.writeText(texto);
  alert('Texto de ocorrência copiado! Pronto para colar no WhatsApp ou e-mail.');
}

const HISTORICO_KEY = 'docsnap_historico';
const MAX_HISTORICO = 10;

function carregarHistorico() {
  try {
    const bruto = localStorage.getItem(HISTORICO_KEY);
    return bruto ? JSON.parse(bruto) : [];
  } catch {
    return [];
  }
}

function salvarNoHistorico(registro) {
  const lista = carregarHistorico();
  lista.unshift(registro);
  localStorage.setItem(HISTORICO_KEY, JSON.stringify(lista.slice(0, MAX_HISTORICO)));
  renderizarHistorico();
}

function renderizarHistorico() {
  const ul = document.getElementById('historicoLista');
  if (!ul) return;

  const lista = carregarHistorico();
  if (lista.length === 0) {
    ul.innerHTML = '<li class="historico-vazio">Nenhuma conferência registrada neste turno.</li>';
    return;
  }

  ul.innerHTML = lista.map((item) => `
    <li class="historico-item ${item.aprovado ? 'ok' : 'erro'}">
      <div class="historico-topo">
        <span>${item.aprovado ? '✅ Aprovado' : '⚠️ Divergência'}</span>
        <span>${item.horario}</span>
      </div>
      <strong>${item.codigo}</strong> — ${item.quantidade}<br>
      <span>${item.descricao}</span>
    </li>
  `).join('');
}

function limparHistorico() {
  localStorage.removeItem(HISTORICO_KEY);
  renderizarHistorico();
}

renderizarHistorico();
