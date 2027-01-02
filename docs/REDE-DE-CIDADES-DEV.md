# Rede Minha Cidade Digital — experimento local

Execute `npm ci` e `npm run dev:expresso` no ambiente de desenvolvimento.
A rede e o Expresso estão restritos ao modo local `expresso` e a localhost.
O build normal e o deploy público não contêm a placa, o mapa, os destinos
ou as animações experimentais.

## Navegação

A saída Outras cidades fica no canteiro esquerdo junto à borda dianteira, perto do A01. Pode ser acionada pelo modelo 3D ou pelo indicador de mapa. A distância exibe só um ícone; o nome aparece quando a câmera se aproxima. A câmera
se aproxima, ocorre a transição e o mapa estadual ocupa a tela. Use
busca, zoom ou arraste após ampliar para consultar os 142 municípios.
Apenas os destinos ativos têm botão de visita. Municípios indisponíveis
podem ser localizados pela busca, sem redirecionamento.

A viagem é uma animação ilustrativa de aproximadamente 7 segundos: partida no mapa, trecho de estrada com paisagem móvel e veículo, e cartão de chegada. Não representa uma rota rodoviária real. Pode ser pulada ou cancelada; respeita a preferência de movimento reduzido. Em desenvolvimento, voltar
a Marcelândia mantém o ambiente local, sem abrir a versão pública.
Para outros destinos, após a animação, utiliza-se a URL HTTPS configurada.

## Escolher o elemento de saída

Em `config/city-network-dev.json`, ajuste `exitStyle`:

- `"monument"` (padrão desta versão): monumento de localização com globo e base circular.
- `"sign"`: placa de trânsito original, rotacionada 90 graus e deslocada para a borda.

Os dois modelos utilizam a mesma entrada para o mapa e são exclusivos do ambiente local.

## Cadastrar uma cidade

Em `config/city-network-dev.json`, adicione um item em `destinations`
com `municipalityId` (código IBGE oficial, string), `enabled` (booleano),
`url` (HTTPS) e, opcionalmente, `preview` (nome de uma imagem em
`public/`). O município só fica disponível quando habilitado. A origem
do projeto está em `currentCityId`. Não há anúncios de cidades inexistentes.

## Cartografia

Fonte: IBGE, Malha Municipal 2025, Mato Grosso. Arquivo
`MT_Municipios_2025.zip`, disponível em
https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_municipais/municipio_2025/UFs/MT/ .
SHA-256: `86f3cc662ff63c9742f095ba60fa201721f8faf1d9dc4cd3f59c20028cc9b7a0`.

Os municípios indisponíveis são cinza; os ativos são verdes. A tipografia mantém tamanho em pixels e os nomes são distribuídos sem sobreposição, incluindo mais municípios ao aproximar o mapa.

Os 142 polígonos têm linhas compartilhadas simplificadas por cobertura
(Shapely/GEOS), com tolerância de 0,0075 grau, orientação norte e
projeção equiretangular corrigida pela latitude média. Os pontos
cinzas são referências internas dos municípios; não representam
necessariamente suas sedes. Marcelândia usa a coordenada aproximada
da sede informada no Mapa Urbano Estatístico 2022 do IBGE (-11,08,
-54,52). O mapa é destinado à navegação virtual, não à medição,
ao cadastro territorial nem à orientação de trajetos reais.

Para regenerar: instalar `pyshp` e `shapely>=2.1`, baixar e extrair
a malha oficial, executar
`python scripts/generate-network-map.py /caminho/MT_Municipios_2025.shp`.
O resultado fica em `src/dev/data/mato-grosso-2025.json`.
