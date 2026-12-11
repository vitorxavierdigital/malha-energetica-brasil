/**
 * Catálogo de estudos e materiais de autoria de Vitor Pereira Xavier.
 *
 * Como publicar o próximo estudo:
 * 1. PDF local: coloque o arquivo em `public/materiais/` (ex.:
 *    `public/materiais/estudo-de-gasodutos.pdf`) e adicione uma entrada
 *    abaixo com `tipo: 'pdf-local'` e `caminho: '/materiais/estudo-de-gasodutos.pdf'`.
 *    O link só é exibido na interface quando o arquivo existe de fato
 *    (a página verifica com uma requisição HEAD antes de mostrar o link).
 * 2. Material no Zenodo (ou outro repositório): adicione uma entrada com
 *    `tipo: 'doi'` e o DOI completo em `doi` (ex.:
 *    `https://doi.org/10.5281/zenodo.1234567`). O DOI abre em nova aba.
 * 3. Envie o commit para a branch de produção; a publicação é refeita
 *    automaticamente. Não inclua aqui nenhum e-mail — o e-mail da UFF é
 *    usado apenas nos cadastros do GitHub e da Cloudflare, nunca na
 *    interface pública.
 */

export type MaterialTipo = 'pdf-local' | 'doi';

export interface MaterialEstudo {
  id: string;
  titulo: string;
  tema: string;
  /** Data de publicação, no formato ISO (AAAA-MM-DD). */
  data: string;
  idioma: string;
  descricao: string;
  tipo: MaterialTipo;
  /** Caminho público do PDF, ex.: '/materiais/estudo-de-gasodutos.pdf'. */
  caminho?: string;
  /** DOI completo, ex.: 'https://doi.org/10.5281/zenodo.1234567'. */
  doi?: string;
}

export const AUTOR_MATERIAIS = 'Vitor Pereira Xavier';

export const AVISO_EDUCACIONAL =
  'Material educacional e ilustrativo. Os mapas, trajetos e capacidades ' +
  'apresentados neste atlas são uma visualização em plano geral e não ' +
  'substituem dados operacionais, cadastros oficiais ou projetos de ' +
  'engenharia. Não há conexão operacional com nenhuma instalação.';

export const MATERIAIS: MaterialEstudo[] = [
  {
    id: 'zenodo-24575137',
    titulo:
      'Gasodutos Terrestres: Construção, Operação e Entrega — Panorama Técnico dos Processos de Transporte de Gás Natural',
    tema: 'Gasodutos terrestres',
    data: '2026-11-27',
    idioma: 'Português',
    descricao:
      'Construção, operação, inspeção e entrega de gasodutos terrestres de gás natural — estações compressoras, PIGs inteligentes, teste hidrostático e integridade — a base técnica dos traçados de gás do atlas.',
    tipo: 'doi',
    doi: 'https://doi.org/10.5281/zenodo.24575137',
  },
  {
    id: 'zenodo-24420030',
    titulo:
      'Operações de uma Refinaria de Petróleo: Do Petróleo Bruto aos Produtos Essenciais — Tecnologia de Processo, Desempenho de Mercado e Transição Energética',
    tema: 'Refinarias e downstream',
    data: '2026-11-21',
    idioma: 'Português',
    descricao:
      'Do petróleo bruto aos produtos essenciais: como funciona uma refinaria — separação, conversão e tratamento — e o que isso significa para as unidades de refino do mapa.',
    tipo: 'doi',
    doi: 'https://doi.org/10.5281/zenodo.24420030',
  },
  {
    id: 'zenodo-20045480',
    titulo:
      "Brazil's National Energy Transition Plan (PLANTE): Strategic Assessment, Geopolitics, and Industrial Transformation (2026)",
    tema: 'Transição energética e geopolítica',
    data: '2026-05-06',
    idioma: 'Inglês',
    descricao:
      'Avaliação estratégica do PLANTE 2026: matriz renovável, minerais críticos, gargalos de infraestrutura e o posicionamento do Brasil como ponte multialinhada.',
    tipo: 'doi',
    doi: 'https://doi.org/10.5281/zenodo.20045480',
  },
  {
    id: 'zenodo-18530143',
    titulo:
      'Brazil Market Entry Playbook: Oil, Gas, and Energy Transition (2026–2030)',
    tema: 'Entrada no mercado brasileiro de óleo e gás',
    data: '2026-02-09',
    idioma: 'Inglês',
    descricao:
      'Guia de entrada de baixo risco para fornecedores e investidores no offshore brasileiro 2026–2030: pré-sal, Custo Brasil e monetização do gás natural.',
    tipo: 'doi',
    doi: 'https://doi.org/10.5281/zenodo.18530143',
  },
  {
    id: 'zenodo-18344821',
    titulo:
      'Refining as an Industrial Platform: Nitrogen Fertilizer Reintegration and Gas Allocation Risk in Brazil (2026–2035)',
    tema: 'Refino, fertilizantes e alocação de gás',
    data: '2026-01-23',
    idioma: 'Português',
    descricao:
      'Reintegração da produção de fertilizantes nitrogenados ao downstream brasileiro e o risco de alocação de gás entre termelétricas e indústria (2026–2035).',
    tipo: 'doi',
    doi: 'https://doi.org/10.5281/zenodo.18344821',
  },
  {
    id: 'zenodo-18004433',
    titulo: 'Corredores Energéticos e Integração Continental',
    tema: 'Corredores energéticos e logística',
    data: '2025-12-20',
    idioma: 'Português',
    descricao:
      'Corredores de infraestrutura energética como integração territorial: dutos, ferrovias e multimodalidade no Brasil e na África, incluindo o gasoduto virtual.',
    tipo: 'doi',
    doi: 'https://doi.org/10.5281/zenodo.18004433',
  },
  {
    id: 'zenodo-17706214',
    titulo: 'O Dilema Estratégico do Gás Natural no Brasil (2023-2030)',
    tema: 'Gás natural no Brasil',
    data: '2025-11-25',
    idioma: 'Português',
    descricao:
      'O paradoxo do gás brasileiro 2023–2030: produção recorde no pré-sal, reinjeção e gargalos de transporte — com o polo norte-fluminense (TECAB e Porto do Açu).',
    tipo: 'doi',
    doi: 'https://doi.org/10.5281/zenodo.17706214',
  },
];
