# Malha Energética Brasil — Dutos e Infraestrutura

Mapa interativo da malha nacional de gasodutos e oleodutos do Brasil,
integrando refinarias, pontos de entrega, termelétricas, estações de
compressão, terminais de exportação e plataformas offshore.

Autoria: **Vitor Pereira Xavier** (SOWERMECHTY).

> Material educacional e ilustrativo. Os mapas, trajetos e capacidades
> apresentados neste atlas são uma visualização em plano geral e não
> substituem dados operacionais, cadastros oficiais ou projetos de
> engenharia. Não há conexão operacional com nenhuma instalação.

## O que o site tem

- **Mapa Geral** — contornos do Brasil e das UFs (IBGE, dados abertos),
  50 dutos e 140 instalações, com busca, filtros por região, tipo e
  corredor, seleção de instalação ou trecho, inspeção das conexões e
  isolamento da sub-rede conectada.
- **Plataformas 3D** — visualizador Three.js das plataformas offshore.
- **Tabela de Ativos** — inventário filtrado de dutos e instalações.
- **Corredores Integrados** — visão por corredor (GASBOL, GASENE, Pré-Sal etc.).
- **Estudos e materiais** — catálogo de estudos do autor (PDFs locais em
  `public/materiais/` ou DOI externo, ex.: Zenodo).

## Sem chave de API, sem servidor externo

O site é 100% estático e funciona offline depois de carregado:

- O mapa usa **Leaflet** (instalado no projeto, CSS local) com um GeoJSON
  de contornos distribuído junto com o site — ver `CARTOGRAFIA.md`.
- Não há tiles, imagens de satélite, fontes externas, scripts externos,
  chave do Google Maps, chave do Gemini, servidor de aplicação ou banco
  de dados.
- As fontes são pilhas de fontes de sistema (ver `src/index.css`).

## Rodar localmente

Pré-requisitos: [Bun](https://bun.sh) 1.4.x.

```bash
bun install
bun run dev      # http://localhost:3000
bun run lint     # tsc --noEmit
bun run build    # gera dist/
bun run preview  # serve dist/ localmente
```

Não há variáveis de ambiente obrigatórias. O arquivo `.env.example`
documenta isso — não crie `.env.local` com chaves.

## Publicação (Cloudflare Pages)

- Repositório GitHub próprio, branch `main`.
- Projeto **Pages** com integração Git: comando de build `bun run build`,
  diretório de saída `dist`, versão do Bun 1.4.4.
- Nenhuma variável de ambiente de chave é necessária.
- Não entram na entrega: `node_modules/`, `dist/` e arquivos de
  credenciais (ver `.gitignore`).

## Estrutura

```
src/
  App.tsx                  # navegação, filtros, seleção, isolamento
  components/
    BrazilPipelineMap.tsx  # mapa Leaflet + contornos + controles + legenda
    PipelineOverlay.tsx    # polilinhas dos dutos (Leaflet)
    FacilityMarker.tsx     # marcadores das instalações (L.divIcon + FacilityGlyph)
    Platform3DViewer.tsx   # visualizador 3D (Three.js)
    AssetInspector.tsx     # inspetor do ativo selecionado
    NetworkSidebar.tsx     # busca e filtros
    NetworkDirectoryViews.tsx  # Tabela de Ativos e Corredores
    MaterialsView.tsx      # página Estudos e materiais
  data/
    brazilEnergyNetwork.ts # cadastro: 50 dutos, 140 instalações (não alterar
                           #   dados, coordenadas ou capacidades sem fonte)
    materiais.ts           # catálogo de estudos (começa vazio)
  three/                   # construção do modelo 3D
public/
  cartografia/brasil-ufs.geojson  # contornos IBGE (ver CARTOGRAFIA.md)
  materiais/               # PDFs dos estudos (ver public/materiais/README.md)
```

## Publicar o próximo estudo

1. PDF: coloque o arquivo em `public/materiais/` e adicione a entrada em
   `src/data/materiais.ts` (`tipo: 'pdf-local'`).
2. Zenodo: adicione a entrada com o DOI completo (`tipo: 'doi'`).
3. Envie o commit para a branch de produção.

## Origem

Projeto iniciado como rascunho no Google AI Studio (ZIP de 15/11/2026) e
adaptado para publicação estática sem dependência de Google Maps ou Gemini:
o provedor de mapas, os pacotes Google sem uso (`@vis.gl/react-google-maps`,
`@google/genai`, `@types/google.maps`, `express`, `dotenv`), o
`metadata.json` do AI Studio e o cache `.gmp_cache/` foram removidos. O ZIP
original foi preservado como referência fora do repositório.
