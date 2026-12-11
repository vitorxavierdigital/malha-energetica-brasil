# public/materiais/

Pasta dos PDFs de estudos e materiais de autoria de Vitor Pereira Xavier.

Como publicar um estudo:

1. Coloque o PDF aqui, com nome simples em minúsculas e hífens, por exemplo:
   `estudo-de-gasodutos.pdf`.
2. Adicione uma entrada em `src/data/materiais.ts` com `tipo: 'pdf-local'` e
   `caminho: '/materiais/estudo-de-gasodutos.pdf'`.
3. Envie o commit para a branch de produção.

O link só aparece na página "Estudos e materiais" quando o arquivo existe
de fato no site. Materiais hospedados no Zenodo usam DOI e não precisam de
arquivo nesta pasta — basta a entrada com o DOI completo em
`src/data/materiais.ts`.
