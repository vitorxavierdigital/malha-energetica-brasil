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

export const MATERIAIS: MaterialEstudo[] = [];
