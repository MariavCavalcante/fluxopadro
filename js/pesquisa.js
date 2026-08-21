/**
 * ============================================================================
 * PESQUISA.JS
 * Execução da pesquisa (Seção 23) seguindo estritamente a Regra de Ouro do
 * Desenvolvimento (Seção 47):
 *   1) Pesquise a necessidade.
 *   2) Localize as ofertas compatíveis (BASE_ATUALIZADA + INTERMEDIAÇÃO).
 *   3) Identifique o Município Executante (já resolvido no carregamento).
 *   4) Consulte a distância Município Solicitante x Município Executante.
 *   5) Ordene obrigatoriamente do MENOR KM para o MAIOR KM (Seção 24, 25).
 *   6) Destaque a unidade MAIS PRÓXIMA (Seção 27).
 *   7) Permita consultar particularidades (Seção 7, 30).
 * ============================================================================
 */

const Pesquisa = (() => {

  /**
   * Valida os critérios obrigatórios da pesquisa (Seção 19, 23).
   * Retorna um array de mensagens de erro (vazio se tudo válido).
   */
  function validar(criterios) {
    const erros = [];
    if (!criterios.municipioSolicitante || criterios.municipioSolicitante.trim() === '') {
      erros.push('Selecione o Município Solicitante.');
    }
    if (!criterios.especialidade || criterios.especialidade.trim() === '') {
      erros.push('Selecione a Especialidade.');
    }
    return erros;
  }

  /**
   * Executa a pesquisa completa e retorna o array de resultados já
   * ordenado (menor distância primeiro; sem distância, por último) e com
   * o selo "MAIS PRÓXIMA" atribuído ao primeiro resultado válido.
   *
   * criterios: {
   *   municipioSolicitante, especialidade,
   *   tipoLeito, macrorregiao, complexidade,   // opcionais
   *   textoParticularidades                    // opcional
   * }
   */
  function executar(criterios) {
    const erros = validar(criterios);
    if (erros.length > 0) {
      return { ok: false, erros, resultados: [] };
    }

    // 1) Localiza ofertas compatíveis por especialidade (índice em memória)
    let candidatos = Filtros.registrosPorEspecialidade(criterios.especialidade);

    // 2) Aplica filtros opcionais quando informados (Seção 23)
    if (criterios.tipoLeito) {
      candidatos = candidatos.filter((r) => Filtros.registroCompativel(r, 'tipoLeito', criterios.tipoLeito));
    }
    if (criterios.macrorregiao) {
      candidatos = candidatos.filter((r) => Filtros.registroCompativel(r, 'macrorregiao', criterios.macrorregiao));
    }
    if (criterios.complexidade) {
      candidatos = candidatos.filter((r) => Filtros.registroCompativel(r, 'complexidade', criterios.complexidade));
    }
    if (criterios.textoParticularidades && criterios.textoParticularidades.trim() !== '') {
      const termo = criterios.textoParticularidades.trim();
      candidatos = candidatos.filter((r) => Normalizacao.contemTermo(r.particularidades, termo));
    }

    // 3) Município Executante já foi identificado no carregamento da base
    //    (Distancia.obterMunicipioDaUnidade), então cada candidato já
    //    possui `municipioExecutante` preenchido (ou null).

    // 4) Consulta a distância Município Solicitante x Município Executante
    //    exclusivamente por essa chave (Seção 10).
    let resultados = Distancia.aplicarDistanciasParaSolicitante(candidatos, criterios.municipioSolicitante);

    // 5) Ordenação obrigatória: MENOR -> MAIOR distância; sem distância
    //    conhecida sempre por último (Seção 24, 25). Nunca ordenar por
    //    macrorregião, fluxo regulatório ou ordem original da planilha
    //    antes da distância.
    resultados.sort((a, b) => {
      if (a.distanciaConhecida && b.distanciaConhecida) return a.distanciaKm - b.distanciaKm;
      if (a.distanciaConhecida && !b.distanciaConhecida) return -1;
      if (!a.distanciaConhecida && b.distanciaConhecida) return 1;
      // Ambos sem distância: mantém ordem estável por unidade executante
      return a.unidadeExecutante.localeCompare(b.unidadeExecutante, 'pt-BR');
    });

    // 6) Selo "MAIS PRÓXIMA": primeiro resultado válido (com distância
    //    conhecida). Nunca atribuído a registros sem distância (Seção 27).
    let jaAtribuiuMaisProxima = false;
    resultados = resultados.map((r, indice) => {
      let maisProxima = false;
      if (!jaAtribuiuMaisProxima && r.distanciaConhecida) {
        maisProxima = true;
        jaAtribuiuMaisProxima = true;
      }
      return { ...r, ordem: indice + 1, maisProxima };
    });

    return {
      ok: true,
      erros: [],
      resultados,
      menorDistancia: resultados.find((r) => r.distanciaConhecida) || null,
      totalEncontrados: resultados.length
    };
  }

  return {
    validar,
    executar
  };
})();
