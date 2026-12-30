# Manutenção de Marcelândia Digital

O README principal é uma apresentação comercial, destinada às empresas.
Esta página reúne as orientações de desenvolvimento.

## Organização

- `config/city.json`: lotes, empresas, serviços, veículos, ambientes e anúncios.
- `config/analytics.json`: configuração opcional da integração direta GA4.
- `src/main.tsx`: interface e interação com o catálogo.
- `src/city.ts`: criação da cena 3D, renderização e animações.
- `src/city-config.ts`: validação, ocupação dos lotes, rotas e programação de anúncios.
- `src/experience-policy.ts`: regras de horário, visibilidade dos nomes e relógio de animação.
- `src/camera.ts`: controle de câmera.
- `src/optimization.ts` e `src/software.ts`: otimização e renderizador alternativo.
- `public/brands/`: identidades visuais.
- `scripts/manage-city.mjs`: gerenciamento local.
- `tests/`: verificação das regras da cidade, desempenho e experiência.

## Desenvolvimento

Use Node.js 22 (ou posterior compatível), com npm.

```sh
npm ci
npm run dev
npm run manage
npm run format
npm run format:check
npm test
npm run check
npm run build
```

O padrão de formatação usa Prettier com dois espaços, aspas simples em
JavaScript/TypeScript, ponto e vírgula e quebra de linha LF.

## Regras de experiência

- Tema automático pelo horário local do navegador: dia das 06h às 17h59;
  noite das 18h às 05h59. O tema é atualizado enquanto a página estiver aberta,
  desde que o visitante não o tenha escolhido manualmente.
- No celular, os nomes dos estabelecimentos e do táxi exigem zoom 3,4. O táxi
  não tem pin colorido; o nome aparece a partir de zoom 1,8 no desktop.
  Veículos de emergência mostram somente pins a partir de zoom 1,8 no desktop
  e 2,5 no celular. Marcadores seguem as posições projetadas, sem deslocamento
  por colisão com outros marcadores ou menus. Veículos ficam atrás dos
  marcadores dos edifícios; menus e controles ficam acima de todos os marcadores.
- No celular, os filtros ficam em uma faixa horizontal compacta na parte
  inferior. Selecionar novamente o setor ativo restaura Todos. Os serviços
  públicos também são escurecidos e desativados ao filtrar um setor comercial.
- Os controles do mapa se recolhem após 6,5 segundos de inatividade. O ícone de
  bússola e as interações com o mapa os restauram; também é possível recolhê-los
  manualmente. O aviso de gestos foi removido.
- As preferências de privacidade continuam acessíveis no menu lateral;
  a solicitação de consentimento continua sendo apresentada quando necessária.
- As animações iniciam automaticamente e funcionam em WebGL e Canvas.
  A preferência de movimento reduzido continua respeitada nas transições da
  câmera.
  Ao ocultar a aba, a simulação deixa de avançar; retoma ao retornar.
- O avião utiliza intervalo e duração definidos em
  `config/city.json`. O botão de acionamento antecipa um voo.
- Cada táxi pode ter `subtitle` e `description`, além dos contatos e atributos
  já existentes.

## Outdoors: posicionamento no lote

Cada outdoor possui linha e coluna, além de dois deslocamentos em relação ao
centro da quadra. Os eixos permanecem fixos no mapa, independentemente de
`rotationDeg`.

- `offsetX`: esquerda (negativo) ou direita (positivo); omitido equivale a 0.
- `offsetZ`: fundos (negativo) ou frente (positivo).
- `rotationDeg`: orientação em graus; 90° deixa a largura do outdoor ao longo
  do eixo Z.

Exemplo: o `outdoor-02` fica no lado esquerdo de C01 com `row: "C"`,
`column: "1"`, `offsetX: -14.8`, `offsetZ: 0` e `rotationDeg: 90`.
Os limites consideram toda a estrutura após sua rotação, para que não invada
ruas ou outros lotes. O outdoor em lote comercial disponível não reserva esse
lote; antes de ocupá-lo com um edifício, reposicione o outdoor se a validação
detectar conflito. Serviços públicos não recebem outdoors.

O comando `npm run manage` permite ajustar ambos os deslocamentos, e
`npm run manage -- list` mostra as respectivas posições.

## Publicação

O workflow existente em `.github/workflows/` executa os testes, validação de
tipos e build, e publica o conteúdo de `dist/` no GitHub Pages.

O domínio oficial é `marcelandiadigital.com.br`. O arquivo CNAME existente
não deve ser removido. Para DNS, HTTPS, Analytics e redirecionamento do endereço anterior,
consulte o [guia de migração de domínio](MIGRACAO-DOMINIO.md).

## Analytics

A coleta é feita diretamente pelo GA4, sem contêiner do Tag Manager no HTML.
Em Settings → Secrets and variables → Actions → Variables, configure a variável
de repositório `GA_MEASUREMENT_ID` com o ID real do fluxo Web da propriedade (G-…).
O workflow utiliza esse valor durante a compilação e verifica que o ID está presente
nos arquivos publicados. Também é possível definir `measurementId` em
`config/analytics.json` como alternativa; a variável do workflow tem prioridade.

Um ID ausente ou inválido interrompe o deploy oficial, evitando publicar
uma versão sem coleta personalizada. O desenvolvimento local continua funcionando
sem ID. A coleta só é habilitada no domínio autorizado e após consentimento.

Depois de um novo deploy, acesse o domínio oficial com `?analytics_debug=1`,
aceite a coleta nas preferências e teste os cliques no DebugView. O parâmetro
ativa a depuração apenas para aquela página, sem liberar a coleta sem consentimento.
Não use IDs fictícios em produção nem adicione uma segunda tag.

## Condições comerciais

Os valores de lançamento ficam centralizados em `config/commercial.json`. O tipo de
lote define a assinatura; o modelo do edifício define a implantação, independentemente
da localização. A contratação conjunta de uma página de apresentação (LP) isenta a
implantação; responder que a empresa não tem site não concede a isenção automaticamente.
A ficha mostra a economia anual comparada a 12 mensalidades, a publicidade de lançamento
comparada ao valor avulso e o valor da implantação com e sem a promoção condicional.
A pessoa informa se já possui um site próprio, e a resposta vai na solicitação pelo
WhatsApp. Os valores de desenvolvimento de sites são negociados em particular e não
constam da configuração pública. Não há pagamento ou reserva automática. A alteração de
preços requer um novo deploy.

## Páginas compartilháveis e SEO

O build de produção gera uma página HTML para cada empresa e serviço público
a partir de `config/city.json`. Os IDs são permanentes: evite trocar o ID de
uma empresa depois de divulgar seu link.

- Empresa: `https://marcelandiadigital.com.br/empresas/orcontec/`
- Serviço: `https://marcelandiadigital.com.br/servicos/hospital-municipal/`
- Os links com `?empresa=ID` também funcionam, inclusive durante o
  desenvolvimento local. Para testar a página HTML de produção com metadados,
  use `npm run build` e `npm run preview`.
- O botão Compartilhar link do detalhe usa o compartilhamento nativo quando
  disponível, ou copia a URL. A página já abre com o estabelecimento selecionado.
- A imagem `public/compartilhar.jpg` foi produzida a partir da própria cidade,
  com 1200 × 630 px. Atualize-a quando a cidade mudar significativamente.
- O gerador cria `dist/sitemap.xml`, `dist/robots.txt`, metadados Open Graph,
  URL canônica, descrição, título e dados estruturados. Todos são públicos.
- O catálogo estático anterior à renderização do React disponibiliza os links
  também para rastreadores e visitantes sem JavaScript; os controles e a
  cidade continuam sendo executados pelo código atual.
- Após o deploy, envie o sitemap em Search Console e inspecione algumas URLs.
  A indexação e a atualização da prévia no WhatsApp não são instantâneas.

O domínio público está em `src/seo-policy.ts`. Em uma eventual expansão
independente ou mudança de domínio, ajuste também CNAME, configuração do
Analytics, domínio canônico e imagem de compartilhamento.

## Auditoria estática

```sh
npm ci --include=dev
npm run format:check
npm run check
npm test
npm run build
npm run audit:static
npm run audit:static -- --300
```

O último comando usa exclusivamente um servidor HTTP temporário em loopback
(127.0.0.1), com 300 visitantes simulados. Ele não acessa o domínio público,
não executa JavaScript em navegadores e não gera eventos no Analytics.
Confira também `docs/INFRAESTRUTURA.md` e `docs/INDICADORES.md`.

## Identidades para outdoor e avião

Anúncios de empresas usam fundo branco. O campo `logo` mantém a imagem original da
ficha. Por padrão, logos horizontais são encaixadas sem deformação; logos
quadradas ganham o nome da empresa ao lado. Para personalizar a composição
publicitária sem afetar o catálogo, defina `adBrand` na empresa em
`config/city.json`.

- `wordmark`: nome exibido com letras grandes.
- `color`: cor da letra (prefira cores escuras de alto contraste).
- `font`: `sans`, `serif` ou `italic`.
- `mark.src` (opcional): arquivo local em `brands/` usado apenas nos anúncios.
  Se omitido, usa a logo original.
- `mark.crop` (opcional): recorte em pixels `[x, y, largura, altura]` da
  imagem de origem, para aproveitar somente o símbolo.
- `mark.circle` (opcional): enquadra o símbolo em círculo.
- Sem `mark`, o anúncio usa apenas o nome.

A mesma configuração é redimensionada de forma independente para o outdoor e a
faixa do avião, respeitando a proporção de cada superfície. Se a imagem não
carregar, o anúncio continua exibindo o nome com contraste alto. A edição
normal pelo gerenciador preserva a identidade publicitária existente.
