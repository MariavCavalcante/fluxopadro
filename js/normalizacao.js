/**
 * ============================================================================
 * NORMALIZACAO.JS
 * Módulo específico de normalização de texto (Seção 17 do Prompt Mestre).
 * ============================================================================
 * Trata acentos, caixa alta/baixa, espaços extras/duplicados, hífens e
 * pequenas diferenças de grafia para fins de COMPARAÇÃO INTERNA (chaves de
 * índice, filtros, deduplicação).
 *
 * IMPORTANTE: a normalização é usada apenas como CHAVE de comparação.
 * Na interface, sempre que possível, preserva-se a grafia institucional
 * original da base (ver normalizarExibicao).
 * ============================================================================
 */

const Normalizacao = (() => {

  /**
   * Remove acentuação de uma string (á -> a, ç -> c, ã -> a, etc.).
   */
  function removerAcentos(texto) {
    if (texto === null || texto === undefined) return '';
    return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  /**
   * Colapsa múltiplos espaços (inclusive tabs/quebras de linha) em um
   * único espaço e remove espaços nas extremidades.
   */
  function colapsarEspacos(texto) {
    if (texto === null || texto === undefined) return '';
    return String(texto).replace(/\s+/g, ' ').trim();
  }

  /**
   * Gera uma CHAVE NORMALIZADA de comparação: maiúsculas, sem acentos,
   * sem espaços duplicados, sem espaços nas pontas, hífens padronizados.
   * Duas strings que representam o "mesmo" valor institucional (com
   * pequenas diferenças de grafia, espaço ou acentuação) devem gerar a
   * mesma chave.
   *
   * Esta função NUNCA deve ser usada para exibir texto ao usuário.
   */
  function normalizarChave(texto) {
    if (texto === null || texto === undefined) return '';
    let t = String(texto);
    t = colapsarEspacos(t);
    t = removerAcentos(t);
    t = t.toUpperCase();
    // Padroniza variações de hífen/traço (-, –, —) para um hífen simples
    t = t.replace(/[\u2010-\u2015]/g, '-');
    // Remove espaços ao redor de hífens para comparação (" - " -> "-")
    t = t.replace(/\s*-\s*/g, ' - ');
    t = colapsarEspacos(t);
    return t;
  }

  /**
   * Gera a versão de EXIBIÇÃO de um texto: preserva grafia, acentuação e
   * caixa originais da base, apenas removendo espaços duplicados e nas
   * extremidades (que são sempre ruído de digitação/planilha, nunca
   * informação institucional relevante).
   */
  function normalizarExibicao(texto) {
    if (texto === null || texto === undefined) return '';
    return colapsarEspacos(String(texto));
  }

  /**
   * Converte um texto de distância no formato brasileiro ("17,9") para
   * número de ponto flutuante (17.9). Retorna null se não for um número
   * válido.
   */
  function paraNumero(texto) {
    if (texto === null || texto === undefined) return null;
    const limpo = String(texto).trim().replace(/\./g, '').replace(',', '.');
    if (limpo === '') return null;
    const numero = parseFloat(limpo);
    return Number.isFinite(numero) ? numero : null;
  }

  /**
   * Formata um número de distância para exibição no padrão brasileiro,
   * com uma casa decimal (ex.: 17.9 -> "17,9").
   */
  function formatarDistancia(numero) {
    if (numero === null || numero === undefined || !Number.isFinite(numero)) {
      return null;
    }
    return numero.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  /**
   * Escapa caracteres especiais de regex em uma string (usado para
   * destacar termos pesquisados dentro de texto livre com segurança).
   */
  function escaparRegex(texto) {
    return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Retorna true se `textoCompleto` contém `termo`, ignorando acentos,
   * caixa e espaços duplicados.
   */
  function contemTermo(textoCompleto, termo) {
    if (!termo) return true;
    if (!textoCompleto) return false;
    const chaveTexto = normalizarChave(textoCompleto);
    const chaveTermo = normalizarChave(termo);
    if (chaveTermo === '') return true;
    return chaveTexto.indexOf(chaveTermo) !== -1;
  }

  /**
   * Destaca (envolve em <mark>) todas as ocorrências de `termo` dentro de
   * `textoCompleto`, preservando a grafia/HTML-safety do texto original.
   * A busca é acento/caixa-insensível; o realce é aplicado sobre o texto
   * original (não normalizado), garantindo leitura fiel do dado.
   */
  function destacarTermo(textoCompleto, termo) {
    const original = String(textoCompleto || '');
    if (!termo || termo.trim() === '') return escaparHtml(original);

    const escapado = escaparHtml(original);
    const termoNorm = normalizarChave(termo);
    if (termoNorm === '') return escapado;

    // Constrói uma regex tolerante a acento comparando caractere a
    // caractere normalizado, percorrendo o texto original.
    const chaveTexto = normalizarChave(original);
    const tamanho = termoNorm.length;
    let resultado = '';
    let ponteiroOriginal = 0;
    // Mapeia índices entre texto original (escapado apenas no final) e a
    // chave normalizada não é trivial devido à expansão de acentos; para
    // manter robustez e simplicidade, aplica-se uma regex direta e
    // acento-insensível construída a partir do termo original informado.
    const regex = construirRegexAcentoInsensivel(termo);
    return escaparHtml(original).replace(regex, (match) => `<mark>${match}</mark>`);
  }

  /**
   * Constrói uma regex que casa o termo de busca ignorando acentuação e
   * caixa, comparando contra o texto ORIGINAL (não normalizado), gerando
   * uma classe de caracteres equivalentes para cada letra acentuável.
   */
  function construirRegexAcentoInsensivel(termo) {
    const mapaEquivalencias = {
      a: 'aàáâãäA ÀÁÂÃÄ'.replace(/ /g, ''),
      e: 'eèéêëE ÈÉÊË'.replace(/ /g, ''),
      i: 'iìíîïI ÌÍÎÏ'.replace(/ /g, ''),
      o: 'oòóôõöO ÒÓÔÕÖ'.replace(/ /g, ''),
      u: 'uùúûüU ÙÚÛÜ'.replace(/ /g, ''),
      c: 'cçC Ç'.replace(/ /g, ''),
      n: 'nñN Ñ'.replace(/ /g, '')
    };
    const termoLimpo = colapsarEspacos(termo);
    let padrao = '';
    for (const char of termoLimpo) {
      const baixo = char.toLowerCase();
      if (mapaEquivalencias[baixo]) {
        padrao += `[${mapaEquivalencias[baixo]}]`;
      } else if (char === ' ') {
        padrao += '\\s+';
      } else {
        padrao += escaparRegex(char);
      }
    }
    return new RegExp(padrao, 'gi');
  }

  /**
   * Escapa HTML para exibição segura de texto vindo da planilha.
   */
  function escaparHtml(texto) {
    const div = document.createElement('div');
    div.textContent = String(texto === null || texto === undefined ? '' : texto);
    return div.innerHTML;
  }

  return {
    removerAcentos,
    colapsarEspacos,
    normalizarChave,
    normalizarExibicao,
    paraNumero,
    formatarDistancia,
    contemTermo,
    destacarTermo,
    escaparHtml
  };
})();
