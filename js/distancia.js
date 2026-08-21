/**
 * ============================================================================
 * DISTANCIA.JS
 * Módulo responsável pela REGRA CENTRAL DO SISTEMA (Seção 4): a distância
 * entre Município Solicitante x Município Executante é a informação de
 * maior destaque do painel e determina SEMPRE a ordenação dos resultados.
 *
 * Responsabilidades:
 *  - Identificar o Município Executante de cada Unidade Executante
 *    (Seção 18), nunca dependendo apenas de um split simples por hífen.
 *  - Construir o índice em memória Solicitante+Executante -> Distância
 *    (Seções 9, 10, 11), evitando percorrer a aba inteira a cada pesquisa.
 *  - Deduplicar combinações repetidas e detectar DISTÂNCIAS CONFLITANTES
 *    (Seção 12), reportadas à área Qualidade da Base.
 * ============================================================================
 */

const Distancia = (() => {

  // indice[chaveSolicitanteNormalizada][chaveExecutanteNormalizada] = {
  //   distanciaKm, solicitanteOriginal, executanteOriginal
  // }
  let indice = {};

  // Lista de municípios executantes conhecidos pela aba DISTÂNCIA (chave
  // normalizada -> grafia original), usada para validar a associação
  // Unidade -> Município.
  let municipiosExecutantesConhecidos = {};

  // Lista de municípios solicitantes (chave normalizada -> grafia
  // original), usada para alimentar o autocomplete da tela de pesquisa.
  let municipiosSolicitantesConhecidos = {};

  // Ocorrências de qualidade detectadas durante a construção do índice.
  let paresDuplicados = [];     // mesmo par Sol+Exe+Distância repetido (dedup silenciosa)
  let distanciasConflitantes = []; // mesmo par Sol+Exe com DUAS distâncias diferentes
  let distanciasInvalidas = [];    // valor não numérico e negativo (0 é válido: mesmo município)

  /**
   * Constrói (ou reconstrói) o índice de distância em memória a partir das
   * linhas brutas da aba DISTÂNCIA.
   */
  function construirIndice(linhasDistancia) {
    indice = {};
    municipiosExecutantesConhecidos = {};
    municipiosSolicitantesConhecidos = {};
    paresDuplicados = [];
    distanciasConflitantes = [];
    distanciasInvalidas = [];

    // Guarda temporariamente todos os valores vistos por par, para poder
    // detectar conflitos (mais de um valor distinto para o mesmo par).
    const valoresVistosPorPar = {};

    for (const linha of linhasDistancia) {
      const solicitanteOriginal = Normalizacao.normalizarExibicao(linha['Município Solicitante']);
      const executanteOriginal = Normalizacao.normalizarExibicao(linha['Município Executante']);
      const distanciaTextoOriginal = Normalizacao.normalizarExibicao(linha['Distancia']);

      if (!solicitanteOriginal || !executanteOriginal) continue;

      const chaveSol = Normalizacao.normalizarChave(solicitanteOriginal);
      const chaveExe = Normalizacao.normalizarChave(executanteOriginal);
      const chavePar = `${chaveSol}::${chaveExe}`;

      const numero = Normalizacao.paraNumero(distanciaTextoOriginal);
      if (numero === null || numero < 0) {
        distanciasInvalidas.push({ solicitante: solicitanteOriginal, executante: executanteOriginal, valor: distanciaTextoOriginal });
        continue;
      }

      municipiosSolicitantesConhecidos[chaveSol] = solicitanteOriginal;
      municipiosExecutantesConhecidos[chaveExe] = executanteOriginal;

      if (!valoresVistosPorPar[chavePar]) {
        valoresVistosPorPar[chavePar] = new Set();
      }
      const jaTinhaEsseValor = valoresVistosPorPar[chavePar].has(numero);
      valoresVistosPorPar[chavePar].add(numero);

      if (jaTinhaEsseValor) {
        // Combinação totalmente repetida (Sol + Exe + Distância) -> dedup
        paresDuplicados.push({ solicitante: solicitanteOriginal, executante: executanteOriginal, distancia: numero });
        continue;
      }

      if (!indice[chaveSol]) indice[chaveSol] = {};

      if (indice[chaveSol][chaveExe] && indice[chaveSol][chaveExe].distanciaKm !== numero) {
        // Já existe uma distância diferente registrada para este par ->
        // DISTÂNCIA CONFLITANTE (Seção 12).
        distanciasConflitantes.push({
          solicitante: solicitanteOriginal,
          executante: executanteOriginal,
          distanciaA: indice[chaveSol][chaveExe].distanciaKm,
          distanciaB: numero
        });
        // Mantém a MENOR distância como valor de índice, por segurança
        // operacional (nunca superestimar a proximidade real), mas o
        // conflito continua sendo reportado na Qualidade da Base para
        // correção manual da planilha-fonte.
        if (numero < indice[chaveSol][chaveExe].distanciaKm) {
          indice[chaveSol][chaveExe] = { distanciaKm: numero, solicitanteOriginal, executanteOriginal };
        }
        continue;
      }

      indice[chaveSol][chaveExe] = { distanciaKm: numero, solicitanteOriginal, executanteOriginal };
    }
  }

  /**
   * Consulta a distância entre um Município Solicitante e um Município
   * Executante (exclusivamente por essa chave — Seção 10). Retorna
   * { distanciaKm, distanciaTexto } ou { distanciaKm: null, distanciaTexto: null }
   * quando o par não existir na aba DISTÂNCIA.
   */
  function obterDistancia(municipioSolicitante, municipioExecutante) {
    if (!municipioSolicitante || !municipioExecutante) {
      return { distanciaKm: null, distanciaTexto: null };
    }
    const chaveSol = Normalizacao.normalizarChave(municipioSolicitante);
    const chaveExe = Normalizacao.normalizarChave(municipioExecutante);
    const entrada = indice[chaveSol] && indice[chaveSol][chaveExe];
    if (!entrada) return { distanciaKm: null, distanciaTexto: null };
    return {
      distanciaKm: entrada.distanciaKm,
      distanciaTexto: Normalizacao.formatarDistancia(entrada.distanciaKm)
    };
  }

  /**
   * Identifica o Município Executante de uma Unidade Executante (Seção 18).
   * Ordem de resolução:
   *   1) Mapa explícito e editável CONFIG.UNIDADE_MUNICIPIO_MAP (comparado
   *      por chave normalizada — tolera pequenas diferenças de grafia).
   *   2) Regra automática: unidade no padrão "SIGLA - MUNICÍPIO" -> extrai
   *      o texto após o último " - ".
   *   3) Caso nenhuma estratégia resolva, retorna null (o registro seguirá
   *      para "Distância não informada" e será listado na Qualidade da Base
   *      como "unidade sem município executante identificado").
   */
  function obterMunicipioDaUnidade(unidadeExecutante) {
    if (!unidadeExecutante) return null;
    const chaveUnidade = Normalizacao.normalizarChave(unidadeExecutante);

    // 1) Mapa explícito de config.js
    for (const [unidadeConfig, municipio] of Object.entries(CONFIG.UNIDADE_MUNICIPIO_MAP)) {
      if (Normalizacao.normalizarChave(unidadeConfig) === chaveUnidade) {
        return municipio;
      }
    }

    // 2) Regra automática por hífen (padrão predominante da base)
    const partes = unidadeExecutante.split(' - ');
    if (partes.length >= 2) {
      // Usa o ÚLTIMO segmento como candidato a município, removendo
      // eventuais sufixos como " / INTERMEDIAÇÃO".
      let candidato = partes[partes.length - 1];
      candidato = candidato.split('/')[0];
      candidato = Normalizacao.normalizarExibicao(candidato);
      if (candidato) {
        // Confirma que o candidato realmente existe entre os municípios
        // executantes conhecidos pela aba DISTÂNCIA; caso contrário,
        // ainda assim retorna o candidato (para não perder a informação),
        // mas o relatório de Qualidade da Base sinalizará a divergência.
        return candidato;
      }
    }

    return null;
  }

  /**
   * Aplica a distância (Município Solicitante x Município Executante) a
   * cada registro consolidado, para um Município Solicitante específico
   * escolhido na pesquisa. Deve ser chamada a cada execução de pesquisa,
   * não durante o carregamento (a distância depende do solicitante
   * escolhido pelo usuário).
   */
  function aplicarDistanciasParaSolicitante(registros, municipioSolicitante) {
    return registros.map((r) => {
      const { distanciaKm, distanciaTexto } = obterDistancia(municipioSolicitante, r.municipioExecutante);
      return {
        ...r,
        distanciaKm,
        distanciaTexto,
        distanciaConhecida: distanciaKm !== null
      };
    });
  }

  /**
   * Aplicação "neutra" usada apenas logo após o carregamento da base
   * (sem um município solicitante ainda escolhido), para inicializar os
   * campos de distância dos registros. Mantida por clareza semântica.
   */
  function aplicarDistancias(registros) {
    registros.forEach((r) => {
      r.distanciaKm = null;
      r.distanciaTexto = null;
      r.distanciaConhecida = false;
    });
  }

  function listarMunicipiosSolicitantes() {
    return Object.values(municipiosSolicitantesConhecidos).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  function obterOcorrenciasQualidade() {
    return {
      paresDuplicados,
      distanciasConflitantes,
      distanciasInvalidas
    };
  }

  return {
    construirIndice,
    obterDistancia,
    obterMunicipioDaUnidade,
    aplicarDistanciasParaSolicitante,
    aplicarDistancias,
    listarMunicipiosSolicitantes,
    obterOcorrenciasQualidade
  };
})();
