# Painel Inteligente do Fluxo Padrão da Regulação Estadual

**Secretaria de Estado da Saúde de Goiás (SES-GO)**
Superintendência de Regulação, Controle e Avaliação (SUREG)
Gerência de Regulação e Ações de Urgência

Ferramenta de apoio à decisão da Regulação Estadual: permite pesquisar uma
necessidade assistencial e identificar rapidamente **quais unidades
executantes possuem a oferta, em qual município, com quais particularidades
de atendimento e a qual distância** do Município Solicitante — sempre
ordenando a **unidade mais próxima primeiro**.

> Este painel constitui ferramenta de apoio à Regulação Estadual. As
> informações apresentadas não substituem a análise técnica e a decisão do
> profissional regulador.

---

## 1. Regra central do sistema

Entre as ofertas compatíveis com a pesquisa, **a MENOR distância (KM) vem
sempre primeiro**. O primeiro resultado válido recebe o selo **"MAIS
PRÓXIMA"**. Resultados sem distância cadastrada aparecem por último, com o
aviso "Distância não informada" — nunca são excluídos da lista.

Fluxo obrigatório da interface: **PESQUISAR → LOCALIZAR OFERTAS → COMPARAR
DISTÂNCIAS → VER A MAIS PRÓXIMA → CONSULTAR PARTICULARIDADES**.

---

## 2. Estrutura do projeto

```
painel/
├── index.html                  # Página principal (estrutura da interface)
├── config.js                   # ÚNICA fonte de configuração (URLs, mapa Unidade→Município, etc.)
├── css/
│   └── style.css                # Identidade visual institucional (cores de Goiás, responsividade)
├── js/
│   ├── normalizacao.js          # Tratamento de acentos, espaços, grafia
│   ├── utilitarios.js           # Funções genéricas (datas, CSV, cache-busting, alertas)
│   ├── distancia.js             # Índice de distância + identificação Unidade→Município
│   ├── filtros.js               # Extração dinâmica dos filtros + interdependência
│   ├── dados.js                 # Carregamento/consolidação das 3 abas (online + contingência)
│   ├── pesquisa.js              # Execução da pesquisa e ordenação por menor KM
│   ├── resultados.js            # Renderização da tabela, modal "Ver Detalhes" e exportações
│   ├── qualidadeDados.js        # Área administrativa "Qualidade da Base"
│   └── app.js                   # Orquestração da interface (eventos, KPIs, auto-atualização)
├── assets/
│   ├── logo-goias.png           # ⚠️ PLACEHOLDER — substituir pela logomarca oficial (ver Seção 5)
│   └── favicon.ico              # ⚠️ PLACEHOLDER — idem
└── data/                        # Cópia local de contingência das 3 abas (CSV)
    ├── base_atualizada.csv
    ├── intermediacao.csv
    └── distancia.csv
```

Nenhuma URL de fonte de dados está espalhada pelo código: tudo é centralizado
em `config.js` (Seção 14 do Prompt Mestre).

---

## 3. Como os dados são estruturados

O sistema usa **as três abas reais da planilha**, sem criar estrutura
paralela:

| Aba | Campos |
|---|---|
| `BASE_ATUALIZADA` | Macrorregião; Unidades Executantes; Complexidade; Tipo de Atendimento; Tipo de Leito; Especialidades; Fluxo Regulatório; Particularidades da Solicitação por Unidade Executante; Cobertura SAD |
| `INTERMEDIAÇÃO` | Unidades Executantes; Tipo de Leito; Especialidades; Fluxo Regulatório; Particularidades da Solicitação por Unidade Executante; Cobertura SAD |
| `DISTÂNCIA` | Município Solicitante; Município Executante; Distancia |

Registros da aba `INTERMEDIAÇÃO` recebem o selo **"INTERMEDIAÇÃO"** nos
resultados e participam normalmente da ordenação por distância — não são
tratados como categoria à parte.

A distância é **sempre** obtida por **Município Solicitante × Município
Executante** — nunca por hospital × hospital ou endereço × endereço. Todas as
unidades executantes de um mesmo município usam a mesma distância.

### 3.1 Identificação de Município Executante (config.js)

A maioria das unidades segue o padrão `SIGLA - MUNICÍPIO`, mas isso **não é
confiável em 100% dos casos** — a análise da planilha real identificou 6
exceções na aba `BASE_ATUALIZADA` (abreviações e uma grafia divergente,
`HEELJ - PIRINÓPOLIS` → `Pirenópolis`) e 20 unidades da aba
`INTERMEDIAÇÃO` que não seguem o padrão hífen algum. Todas foram mapeadas
explicitamente em `CONFIG.UNIDADE_MUNICIPIO_MAP`, dentro de `config.js`. Ao
incluir uma nova unidade na planilha cujo nome não siga o padrão
`SIGLA - MUNICÍPIO`, adicione uma nova entrada nesse mapa.

---

## 4. Configurando a fonte de dados online (Google Sheets)

O painel já está configurado para ler a planilha:

```
https://docs.google.com/spreadsheets/d/1WB9gJC05gYu1IUlbgJbSnYV4Dw04Alv7-zNanWSvgf8/edit
```

Para que a leitura funcione em produção, a planilha precisa estar
compartilhada como **"Qualquer pessoa com o link pode visualizar"** (Arquivo
→ Compartilhar → Acesso geral → Leitor). O painel lê cada aba através do
endpoint público de exportação CSV do Google Sheets — **não é necessário
publicar a planilha na web, apenas compartilhá-la para leitura**.

### 4.1 Trocando de planilha

Edite apenas `config.js`:

```js
GOOGLE_SHEET_ID: 'SEU_NOVO_ID_AQUI',
NOME_ABA_BASE_ATUALIZADA: 'BASE_ATUALIZADA',
NOME_ABA_INTERMEDIACAO: 'INTERMEDIAÇÃO',
NOME_ABA_DISTANCIA: 'DISTÂNCIA',
```

O nome de cada aba deve ser **exatamente igual** ao nome da aba dentro do
Google Sheets (o painel monta a URL de exportação a partir desse nome).

### 4.2 Contingência local

Se a fonte online falhar por qualquer motivo (rede, permissão, CORS, planilha
fora do ar), o painel automaticamente recorre aos arquivos CSV em `data/`.
Esses arquivos já estão preenchidos com uma cópia real da planilha (extraída
em 20/08/2026) e devem ser atualizados periodicamente por quem administra o
painel — basta exportar cada aba do Google Sheets como CSV (Arquivo → Fazer
download → Valores separados por vírgula) e substituir o arquivo
correspondente.

### 4.3 Atualização automática

Configurável em `config.js` via `INTERVALO_ATUALIZACAO_MINUTOS` (padrão: 30
minutos). O painel também atualiza ao abrir e quando o usuário clica em
**"Atualizar Base"**.

---

## 5. Logomarca oficial (ação necessária antes de publicar)

Por exigência do Prompt Mestre (Seção 35), **a logomarca oficial do Governo
do Estado de Goiás não pode ser gerada, redesenhada ou alterada por IA**.
Os arquivos `assets/logo-goias.png` e `assets/favicon.ico` entregues neste
projeto são **placeholders neutros** (uma simples moldura com o texto
"substituir pela logomarca oficial") — **substitua-os pelo arquivo oficial
fornecido pela SES-GO/Governo de Goiás antes de publicar o painel**,
mantendo os mesmos nomes de arquivo (ou ajuste `LOGO_PATH`/`FAVICON_PATH` em
`config.js`).

---

## 6. Executando localmente

Como não há backend, basta servir os arquivos estáticos. Exemplos:

```bash
# Opção 1 — Python
python3 -m http.server 8080

# Opção 2 — Node (http-server)
npx http-server -p 8080
```

Depois acesse `http://localhost:8080`. Abrir `index.html` diretamente pelo
`file://` também funciona para a maior parte da interface, mas alguns
navegadores bloqueiam o `fetch()` dos CSVs locais de contingência nesse modo
— prefira sempre servir por HTTP, mesmo localmente.

---

## 7. Publicação

### 7.1 GitHub

```bash
git init
git add .
git commit -m "Painel Inteligente do Fluxo Padrão da Regulação Estadual"
git branch -M main
git remote add origin https://github.com/SUA-ORGANIZACAO/painel-fluxo-padrao-regulacao-estadual.git
git push -u origin main
```

### 7.2 Vercel (publicação prioritária — Seção 44)

1. Acesse [vercel.com](https://vercel.com) e importe o repositório do GitHub.
2. Como o projeto é 100% estático, não é necessário configurar *build
   command* nem *output directory* — a Vercel detecta automaticamente
   (Framework Preset: **Other**, Output Directory: raiz do projeto).
3. Deploy. Pronto — o painel estará em `https://SEU-PROJETO.vercel.app`.

### 7.3 Compatibilidade com GitHub Pages e Netlify

- **GitHub Pages**: Settings → Pages → Deploy from branch → `main` → `/root`.
- **Netlify**: "Deploy manually" (arraste a pasta) ou conecte o repositório;
  Build command: (vazio), Publish directory: `.`.

Nenhuma dessas opções exige variáveis de ambiente, chave de API ou serviço
pago — toda a leitura de dados é feita client-side via CSV público do Google
Sheets, com fallback local embutido no próprio repositório.

---

## 8. Área "Qualidade da Base"

Acessível pelo cartão **"Qualidade da Base"** na tela inicial. Detecta, em
tempo real, a partir da base carregada:

- Registros duplicados removidos na consolidação;
- Especialidades e Unidades Executantes duplicadas por grafia (ex.:
  `"CARDIOVASCULAR"` vs `"CARDIOVASCULAR "`);
- Unidades sem Município Executante identificado;
- Municípios Executantes sem nenhuma distância cadastrada na aba `DISTÂNCIA`;
- Pares de distância duplicados (deduplicados automaticamente) e **distâncias
  conflitantes** (mesmo par Solicitante×Executante com dois valores
  diferentes — o menor valor é mantido no índice até correção da planilha);
- Distâncias inválidas (não numéricas ou negativas — distância **zero** entre
  o mesmo município **não** é tratada como erro);
- Campos obrigatórios vazios (Unidade Executante ou Especialidade);
- Registros sem Particularidades e sem Fluxo Regulatório preenchidos.

O relatório pode ser exportado em CSV pelo botão "Exportar Relatório" dentro
do próprio modal.

---

## 9. Testes realizados (Seção 46)

Os cenários abaixo foram validados manualmente contra a planilha real durante
o desenvolvimento:

- [x] Pesquisa por Município Solicitante + Especialidade
- [x] Especialidade + Tipo de Leito (filtros interdependentes)
- [x] Especialidade + Macrorregião (filtros interdependentes)
- [x] Pesquisa textual em Particularidades, com destaque do termo
- [x] Registro proveniente da aba INTERMEDIAÇÃO exibindo o selo correto
- [x] Cálculo de distância exclusivamente por Município Solicitante ×
      Município Executante
- [x] Deduplicação de pares de distância repetidos
- [x] Unidade compatível sem distância cadastrada → "Distância não
      informada", listada por último
- [x] Ordenação sempre do menor para o maior KM
- [x] Destaque visual do menor KM ("MAIS PRÓXIMA")
- [x] Macrorregião ausente da tabela principal (disponível apenas em "Ver
      Detalhes" e na busca)
- [x] Tipo de Leito ausente da tabela principal (disponível apenas em "Ver
      Detalhes" e na busca)
- [x] Fluxo Regulatório ausente dos filtros de busca (disponível apenas em
      "Ver Detalhes")
- [x] Detalhes completos da unidade no modal "Ver Detalhes"
- [x] Atualização da fonte online com fallback automático para contingência
      local
- [x] Layout responsivo (desktop, tablet, smartphone)

**Tomografia não foi implementada em nenhuma camada do sistema**, conforme
Seção 21 do Prompt Mestre.

---

## 10. Tecnologias utilizadas

HTML5 · CSS3 · JavaScript ES6+ · Bootstrap 5.3 · DataTables 1.13 ·
Papa Parse 5.4 · Font Awesome 6.5 · SheetJS (xlsx) 0.18 — todas via CDN,
sem necessidade de `npm install` ou backend.

---

## 11. Suporte e manutenção

Para dúvidas sobre a estrutura da base de dados, adicionar novas unidades
executantes ou corrigir o mapeamento Unidade → Município, edite **apenas**
`config.js`. Para ajustes visuais, edite `css/style.css`. Nenhuma lógica de
negócio deve ser duplicada fora dos módulos em `js/`.
