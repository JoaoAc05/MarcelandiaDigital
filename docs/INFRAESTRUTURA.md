# Marcelândia Digital — auditoria da infraestrutura

## Conclusão

A arquitetura estática e a distribuição de arquivos são adequadas para a
meta inicial de 300 visitantes simultâneos. A renderização da cidade acontece
em cada navegador, sem um backend ou banco de dados atendendo cada sessão.
Entretanto, não há uma garantia de 300 acessos concorrentes no plano GitHub
Pages, e os limites e finalidade de uso do serviço exigem planejamento para a
comercialização.

## Evidência local — 29/12/2026

O build medido possui aproximadamente 1,29 MB, contando todos os arquivos
estáticos, as oito páginas e a imagem de compartilhamento. O comando abaixo
mede o pacote de navegação, verifica URLs, metadados, sitemap e ativos, e
simula 300 carregamentos completos na própria máquina.

```sh
npm run build
npm run audit:static -- --300
```

| Indicador                                                | Resultado de referência |
| -------------------------------------------------------- | ----------------------: |
| Páginas geradas                                          |                       8 |
| Primeiro acesso estimado, sem cache                      |  1,03 MB sem compressão |
| Primeiro acesso estimado, com gzip nos arquivos de texto |                  395 KB |
| Visitantes simulados                                     |                     300 |
| Requisições locais                                       |                   3.600 |
| Visitantes concluídos sem falha                          |                     300 |
| Falhas HTTP/transferência                                |                       0 |
| Tempo total local                                        |                  2,13 s |
| Tempo P95 por visita local                               |                  2,05 s |

O cálculo considera os bundles JavaScript e CSS, HTML, favicon, brasão e
logos. Não inclui tráfego externo do GA4 nem a imagem Open Graph, que é usada
na geração da prévia de compartilhamento e não é baixada ordinariamente
pelo visitante da cidade. Os números variam com o crescimento do catálogo.
O gzip efetivo varia conforme a política da hospedagem.

**Atenção:** o ensaio não mede a rede pública, o CDN, a disponibilidade do
GitHub Pages, o carregamento em celulares reais, a execução da GPU ou a
latência geográfica. Não é um teste de produção. Não dispare testes de
carga contra a hospedagem compartilhada sem autorização do provedor.

## Tráfego e concorrência

Se 300 pessoas abrirem o site pela primeira vez em um curto intervalo, a
transferência da aplicação seria de aproximadamente 119 MB com gzip, ou
310 MB sem compressão. Isso não é transferido continuamente durante a
navegação: câmera, veículos, filtros, prédios e voo são calculados localmente.

O GitHub Pages documenta limite flexível de 100 GB mensais de transferência,
tamanho máximo de 1 GB para o site publicado e possibilidade de respostas
HTTP 429 ao exceder limites de requisições. Isso corresponde, em teoria, a
aproximadamente 253 mil carregamentos de 395 KB ou 97 mil de 1,03 MB por
mês, antes de contabilizar outros arquivos, robôs, novas versões ou margens
de segurança. Não use essa estimativa como uma cota garantida de visitantes.

A documentação também restringe o uso de Pages como serviço de hospedagem
de negócios on-line ou SaaS comercial. O projeto admite contratos de
publicidade e presença comercial; por isso, é prudente migrar para uma
hospedagem estática que acomode a atividade comercial antes de vender em
escala. Não é necessário mudar o repositório GitHub nem o domínio.

## Minha recomendação de infraestrutura

Avaliar Cloudflare Pages, com build `npm run build`, saída `dist` e variável
`VITE_GA_MEASUREMENT_ID`. A documentação informa que requisições a arquivos
estáticos são gratuitas e sem limite de quantidade nos planos Free e Paid;
isso não equivale a SLA, capacidade ilimitada instantânea ou ausência de
outras regras de serviço.

1. Criar um projeto de teste e conectar o repositório.
2. Configurar a variável GA para produção, sem gravar segredos no código.
3. Testar a URL temporária: cidade, rotas, acessibilidade e arquivos.
4. Associar o subdomínio no painel do provedor antes de modificar o CNAME
   no DNS. Para um subdomínio, é possível manter os nameservers existentes
   e usar um CNAME para o endereço Pages; verificar HTTPS.
5. Depois da validação do domínio, confirmar GA4, Search Console e
   sitemap. Manter o domínio para que os links impressos/QR Codes
   continuem funcionando.
6. Em caso de erro, reverter CNAME para a hospedagem anterior.

Nenhuma alteração DNS, deploy remoto ou migração foi executada nesta etapa.

## Desempenho e acessibilidade

A captura de PageSpeed fornecida pelo proprietário apresentava mobile:
desempenho 67, acessibilidade 95, boas práticas 100 e SEO 100. A nota de SEO
não mede a indexação de empresas nem a aparência ao compartilhar.

A compilação usa um chunk separado para o React e outro para Three.js,
carregando a cidade depois da interface. A biblioteca Three.js (aprox.
515 KB minificada / 132 KB gzip) é o maior JavaScript. Foi mantida a
qualidade 3D, o fallback Canvas e a política de resolução dinâmica.
Nesta revisão, a montagem 3D foi agendada depois do primeiro quadro da
interface e o algoritmo de posicionamento dos marcadores evita buscas
desnecessárias se a primeira posição é livre. A hierarquia de títulos,
links navegáveis, foco visível, navegação por teclado e contraste de
alguns textos também foram aprimorados.

Próximo teste real: repetir o PageSpeed mobile e desktop (3 execuções),
comparar LCP, TBT, CLS e, se disponível, INP/CrUX. Verificar uma sessão
prolongada em Android e iOS, com WebGL e Canvas, navegação por teclado,
sistema com movimento reduzido, zoom, compartilhamento e consentimento.
Obter o detalhamento da falha de acessibilidade antes de alterar outros
elementos. A auditoria não certifica WCAG nem promete uma nota 100.

Metas de referência: LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 quando houver
dados reais; monitorar `city_ready` e o modo `?diagnostico=1`. A nota
Lighthouse é um resultado laboratorial, não um indicador de capacidade
de hospedagem.

## Referências oficiais

- GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- Cloudflare Pages, requisições estáticas: https://developers.cloudflare.com/pages/functions/pricing/
- Cloudflare Pages, domínio personalizado: https://developers.cloudflare.com/pages/configuration/custom-domains/
- PageSpeed Insights: https://developers.google.com/speed/docs/insights/v5/about
- SEO de JavaScript: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics?hl=pt-br
