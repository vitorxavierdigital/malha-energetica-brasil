# Cartografia — contornos do Brasil e das UFs

## Fonte

**IBGE — Instituto Brasileiro de Geografia e Estatística**, API de Malhas
(Serviço de Dados do IBGE), dados abertos com atribuição obrigatória à
fonte ("Fonte: IBGE").

- País: `https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/vnd.geo+json&resolucao=5`
- UFs (27): `https://servicodados.ibge.gov.br/api/v3/malhas/estados/{UF}?formato=application/vnd.geo+json&resolucao=5`
  (UF = AC, AL, AM, AP, BA, CE, DF, ES, GO, MA, MG, MS, MT, PA, PB, PE, PI,
  PR, RJ, RN, RO, RR, RS, SC, SE, SP, TO)

## Arquivo distribuído com o site

`public/cartografia/brasil-ufs.geojson` — 1.067.279 bytes, 28 feições
(1 país + 27 UFs), obtido em 10/12/2026, resolução 5 (simplificada, adequada
ao plano geral nacional). Cada feição carrega `properties.codarea` (`BR`
para o país; código IBGE de 2 dígitos para as UFs) e `properties.fonte`
(`IBGE`).

## Licença e crédito

Dados abertos do IBGE, de uso livre com citação da fonte. O crédito aparece
na interface em dois lugares: na atribuição do mapa ("Contornos: IBGE
(dados abertos) · Leaflet") e no rodapé da legenda do mapa. Nenhuma outra
fonte cartográfica é usada.

## Como funciona no site

- O GeoJSON é servido junto com o site (mesma origem) e desenhado como
  camada vetorial Leaflet — **não há servidor externo de mapas, tiles,
  imagens de satélite nem requisições a terceiros**. O site funciona
  offline depois de carregado.
- O GeoJSON usa coordenadas `[longitude, latitude]`; os dados de dutos e
  instalações (`src/data/brazilEnergyNetwork.ts`) usam `[latitude,
  longitude]`, conforme a API do Leaflet.
- O enquadramento geral inclui a faixa marítima com os ativos offshore
  (Búzios, Campos, Santos, Camamu e SEAP): limites aproximados
  lat −33,8 a 5,6 e lng −66,5 a −31,5.

## Atualização

Para atualizar os contornos, baixe novamente os mesmos endpoints, junte as
feições em um único `FeatureCollection` e substitua o arquivo, mantendo
`codarea` e `fonte` em cada feição. Não é necessário alterar o código.
