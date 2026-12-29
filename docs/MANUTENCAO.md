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
- Os nomes dos estabelecimentos ficam ocultos em telas móveis ou estreitas
  até o zoom 1.8. O nome de veículos exige esse nível de aproximação em qualquer
  tamanho de tela. O catálogo continua acessível.
- As animações iniciam automaticamente e funcionam em WebGL e Canvas.
  A preferência de movimento reduzido continua respeitada nas transições da
  câmera; o controle de pausa permite interromper veículos e voo.
  Ao ocultar a aba, a simulação deixa de avançar; retoma ao retornar.
- O avião utiliza intervalo e duração definidos em
  `config/city.json`. O botão de acionamento antecipa um voo.
- Cada táxi pode ter `subtitle` e `description`, além dos contatos e atributos
  já existentes.

## Publicação

O workflow existente em `.github/workflows/` executa os testes, validação de
tipos e build, e publica o conteúdo de `dist/` no GitHub Pages.

O domínio previsto é `marcelandia.joaoac.com.br`. O arquivo CNAME existente
não deve ser removido.

## Analytics

O snippet já inserido no `index.html` foi mantido, agora dentro do
`head`. A integração opcional em `src/analytics.ts` permanece como estava.
A validação da coleta, do consentimento e a definição de indicadores devem
ser tratadas na próxima etapa, sem duplicar tags.
