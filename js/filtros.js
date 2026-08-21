/**
 * ============================================================================
 * FILTROS.JS
 * Extração DINÂMICA dos valores de filtro a partir da base carregada
 * (nunca listas fixas no JavaScript — Seção 6) e aplicação da regra de
 * FILTROS INTERDEPENDENTES (Seção 22): ao escolher um valor em um filtro,
 * os demais filtros passam a exibir somente combinações que realmente
 * existem na base para a seleção atual.
 * ============================================================================
 */

const Filtros = (() => {

  let todosRegistros = [];

  // Índice Especialidade -> Ofertas (Seção 42), usado para acelerar a
  // pesquisa principal sem percorrer a base inteira a cada busca.
  let indiceEspecialidade = {};

  function construirIndices(registros) {
    todosRegistros = registros;
    indiceEspecialidade = {};
    for (const r of registros) {
      const chave = Normalizacao.normalizarChave(r.especialidade);
      if (!chave) continue;
      if (!indiceEspecialidade[chave]) indiceEspecialidade[chave] = [];
      indiceEspecialidade[chave].push(r);
    }
  }

  /**
   * Retorna um array de valores de exibição únicos (preservando a
   * primeira grafia institucional encontrada) para o campo informado,
   * dentro do conjunto de registros fornecido.
   */
  function valoresUnicosOrdenados(registros, campo) {
    const vistos = new Map(); // chaveNormalizada -> exibicao
    for (const r of registros) {
      const valor = r[campo];
      if (!valor) continue;
      const chave = Normalizacao.normalizarChave(valor);
      if (!vistos.has(chave)) vistos.set(chave, valor);
    }
    return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  /**
   * Verifica se um registro é compatível com o valor selecionado para um
   * determinado campo (comparação por chave normalizada). Um valor
   * selecionado vazio/nulo sempre é compatível (filtro não aplicado).
   */
  function registroCompativel(registro, campo, valorSelecionado) {
    if (!valorSelecionado) return true;
    return Normalizacao.normalizarChave(registro[campo]) === Normalizacao.normalizarChave(valorSelecionado);
  }

  /**
   * Dada a seleção atual do usuário na tela de pesquisa, calcula quais
   * valores devem aparecer em CADA filtro, considerando apenas os DEMAIS
   * filtros já escolhidos (Seção 22). Isso garante que nenhuma combinação
   * inexistente na base seja oferecida ao usuário.
   *
   * selecaoAtual: { especialidade, tipoLeito, macrorregiao, complexidade }
   */
  function opcoesDisponiveis(selecaoAtual) {
    const campos = ['especialidade', 'tipoLeito', 'macrorregiao', 'complexidade'];
    const resultado = {};

    for (const campoAlvo of campos) {
      // Filtra a base por todos os critérios selecionados, EXCETO o
      // próprio campo alvo, para descobrir quais valores dele ainda são
      // possíveis dentro da seleção atual dos demais filtros.
      const subconjunto = todosRegistros.filter((r) => {
        return campos.every((campo) => {
          if (campo === campoAlvo) return true;
          return registroCompativel(r, campo, selecaoAtual[campo]);
        });
      });
      resultado[campoAlvo] = valoresUnicosOrdenados(subconjunto, campoAlvo);
    }

    return resultado;
  }

  /**
   * Retorna os registros cuja especialidade corresponde à informada,
   * usando o índice em memória Especialidade -> Ofertas.
   */
  function registrosPorEspecialidade(especialidade) {
    const chave = Normalizacao.normalizarChave(especialidade);
    return indiceEspecialidade[chave] || [];
  }

  return {
    construirIndices,
    opcoesDisponiveis,
    registrosPorEspecialidade,
    valoresUnicosOrdenados,
    registroCompativel
  };
})();
