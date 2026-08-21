/**
 * ============================================================================
 * UTILITARIOS.JS
 * Funções genéricas reutilizadas pelos demais módulos do painel.
 * ============================================================================
 */

const Utilitarios = (() => {

  /**
   * Acrescenta um parâmetro temporal a uma URL para evitar cache do
   * navegador/CDN do Google Sheets a cada atualização (Seção 16).
   */
  function evitarCache(url) {
    const separador = url.includes('?') ? '&' : '?';
    return `${url}${separador}_=${Date.now()}`;
  }

  /**
   * Debounce simples: adia a execução de `fn` até que `atraso` ms tenham
   * se passado sem novas chamadas. Usado no autocomplete/pesquisa textual.
   */
  function debounce(fn, atraso = 250) {
    let temporizador = null;
    return function (...args) {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => fn.apply(this, args), atraso);
    };
  }

  /**
   * Formata um objeto Date no padrão institucional DD/MM/AAAA HH:MM.
   */
  function formatarDataHora(data) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(data.getDate())}/${pad(data.getMonth() + 1)}/${data.getFullYear()} ` +
      `${pad(data.getHours())}:${pad(data.getMinutes())}`;
  }

  /**
   * Gera e dispara o download de um arquivo texto (CSV) no navegador.
   */
  function baixarArquivoTexto(nomeArquivo, conteudo, tipoMime = 'text/csv;charset=utf-8;') {
    const blob = new Blob(['\uFEFF' + conteudo], { type: tipoMime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * Converte um array de objetos (mesmas chaves) em uma string CSV,
   * respeitando a ordem de colunas informada.
   */
  function paraCsv(linhas, colunas) {
    const escapar = (valor) => {
      const texto = valor === null || valor === undefined ? '' : String(valor);
      if (/[",\n;]/.test(texto)) {
        return `"${texto.replace(/"/g, '""')}"`;
      }
      return texto;
    };
    const cabecalho = colunas.map(escapar).join(';');
    const corpo = linhas.map((linha) => colunas.map((coluna) => escapar(linha[coluna])).join(';'));
    return [cabecalho, ...corpo].join('\r\n');
  }

  /**
   * Cria (ou reutiliza) uma instância de bootstrap.Modal a partir de um
   * seletor de elemento.
   */
  function obterModal(elementoOuSeletor) {
    const el = typeof elementoOuSeletor === 'string'
      ? document.querySelector(elementoOuSeletor)
      : elementoOuSeletor;
    if (!el) return null;
    return bootstrap.Modal.getOrCreateInstance(el);
  }

  /**
   * Exibe uma mensagem amigável e temporária (toast simples) sem
   * inutilizar a aplicação em caso de erro.
   */
  function exibirAlerta(mensagem, tipo = 'warning') {
    const container = document.getElementById('area-alertas');
    if (!container) {
      console.warn(mensagem);
      return;
    }
    const id = `alerta-${Date.now()}`;
    const div = document.createElement('div');
    div.id = id;
    div.className = `alert alert-${tipo} alert-dismissible fade show shadow-sm`;
    div.role = 'alert';
    div.innerHTML = `
      <span>${Normalizacao.escaparHtml(mensagem)}</span>
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fechar"></button>
    `;
    container.appendChild(div);
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) bootstrap.Alert.getOrCreateInstance(el).close();
    }, 8000);
  }

  return {
    evitarCache,
    debounce,
    formatarDataHora,
    baixarArquivoTexto,
    paraCsv,
    obterModal,
    exibirAlerta
  };
})();
