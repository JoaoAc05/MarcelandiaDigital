# Marcelândia Digital — relatórios de acesso e anunciantes

## 1. Antes de montar o painel

A propriedade GA4 existente já recebe eventos de navegação, segundo os
testes anteriores do projeto. Confirme, após a publicação, que os eventos
continuam chegando no Tempo real e no DebugView. Para o modo de teste,
utilize o domínio público com `?analytics_debug=1`, e aceite métricas de
forma voluntária antes de realizar interações. O GA não é um contador
exato do total de visitantes: recusas, bloqueadores, falhas de rede e
limites de processamento podem reduzir o total registrado.

Não crie outra propriedade ou uma segunda tag. Mantenha a retenção e as
preferências de privacidade já configuradas. Não envie telefones, textos
de mensagens, pesquisas livres ou identificadores pessoais ao Analytics.

## 2. Dimensões personalizadas (escopo Evento)

Em Administrador → Exibição de dados → Definições personalizadas, confira
as dimensões que foram criadas anteriormente. Reutilize-as se o parâmetro
corresponder exatamente; não crie duplicatas.

| Nome sugerido                     | Parâmetro do código | Uso                                      |
| --------------------------------- | ------------------- | ---------------------------------------- |
| Empresa                           | `company_id`        | Identificar anunciante                   |
| Setor comercial                   | `sector_id`         | Filtro e segmentação de interesse        |
| Origem da interação               | `selection_source`  | Mapa, catálogo, tour, link compartilhado |
| Serviço público                   | `service_id`        | Acesso aos serviços                      |
| Código do lote                    | `lot_code`          | Interesse comercial                      |
| Categoria do lote                 | `lot_tier`          | Convencional ou premium                  |
| Origem do interesse comercial     | `lead_source`       | Descobrir onde iniciou a consulta        |
| Prestador de transporte           | `taxi_id`           | Identificar prestador                    |
| Resultado do acionamento do avião | `request_result`    | Acionamentos manuais                     |
| Renderizador                      | `renderer`          | WebGL2 ou Canvas                         |

As definições podem levar 24–48 horas para aparecer em relatórios,
após o envio e processamento dos eventos. A criação de uma dimensão não
recupera retroativamente parâmetros não registrados nos relatórios.

Opcional: em Métricas personalizadas, registrar `load_ms` (milissegundos)
para acompanhar o tempo de preparação da cidade, se ainda não estiver
registrada.

## 3. Eventos existentes

| Evento                              | Significado                       |
| ----------------------------------- | --------------------------------- |
| `page_view`                         | Acesso registrado à página        |
| `city_ready`                        | Cidade preparada com sucesso      |
| `company_view`                      | Abertura do detalhe da empresa    |
| `company_website_click`             | Clique para visitar site          |
| `company_whatsapp_click`            | Clique para abrir WhatsApp        |
| `public_service_view`               | Detalhe de utilidade pública      |
| `public_service_website_click`      | Acesso ao site oficial            |
| `public_service_whatsapp_click`     | Clique no contato de serviço      |
| `taxi_view` / `taxi_whatsapp_click` | Interesse no transporte e contato |
| `sector_filter`                     | Seleção ou retorno a Todos        |
| `lot_view`                          | Abertura de lote                  |
| `lead_click`                        | Intenção de contato comercial     |
| `tour_start`                        | Início do tour                    |
| `airplane_request`                  | Solicitação do voo pelo visitante |

As novas páginas individuais usam `selection_source=shared_link` para
a abertura inicial da empresa ou do serviço público quando as métricas
estão autorizadas. A URL da página de entrada também distingue cada
destino. Não há medição de impressões de outdoor nem de sobrevoos
automáticos, conforme o escopo comercial definido.

## 4. Relatório inicial com o GA4

Abra Analisar/Explorar → Formato livre.

- Nome: Desempenho das empresas.
- Data: últimos 30 dias, depois mês calendário.
- Dimensões: Empresa, Nome do evento, Setor comercial, Origem da interação.
- Métrica: Contagem de eventos.
- Linhas: Empresa.
- Colunas: Nome do evento.
- Valores: Contagem de eventos.
- Filtro de Nome do evento com expressão regular:
  `^(company_view|company_website_click|company_whatsapp_click)$`.
- Exclua a linha (not set)/(não definido) apenas para esta visão comercial,
  depois de investigar se os IDs estão sendo enviados.

Ao validar, exporte CSV ou Planilhas Google. Não compartilhe a tabela de
todas as empresas com um anunciante.

Crie outra exploração para Utilidade pública, trocando Empresa por Serviço
público e a expressão por
`^(public_service_view|public_service_website_click|public_service_whatsapp_click)$`.

## 5. Data Studio (Looker Studio) — painel de longo prazo

Acesse https://lookerstudio.google.com/ e crie um relatório usando o conector
Google Analytics. Selecione a conta João Cordeiro e a propriedade
Marcelândia Digital. Use as definições personalizadas existentes. Atualize
os campos da fonte se uma dimensão nova ainda não aparecer.

### Página 1 — visão do proprietário

- Controles de intervalo de datas e categoria de dispositivo.
- Cartões: usuários ativos, sessões, visualizações e sessões engajadas.
- Série temporal: usuários ativos por data.
- Tabela origem/mídia da sessão; categoria de dispositivo.
- Tabela de eventos comerciais e públicos; setor e empresa.
- Cliques de interesse comercial por lote com as dimensões próprias.
- Não somar sessões fragmentadas por empresa/evento como se fossem
  sessões únicas.

### Página 2 — visão de uma empresa

Adicione filtro fixo da empresa a cada gráfico (parâmetro `company_id`).
Selecione o período mensal. Crie três cartões com Contagem de eventos
e filtro individual por Nome do evento:

- `company_view`: aberturas do edifício.
- `company_website_click`: cliques no site.
- `company_whatsapp_click`: cliques no WhatsApp.

Use série temporal da contagem de eventos, segmentada pelo nome do
evento. Use a dimensão Origem da interação apenas para o gráfico de
aberturas, pois os eventos de clique não carregam esse parâmetro.

Indicador adicional: (cliques no site + cliques no WhatsApp) ÷ aberturas
× 100, com denominador zero apresentado como indisponível. Isso é
**cliques por 100 aberturas**, não taxa de conversão, alcance único ou
vendas. Pode exceder 100 se uma pessoa clicar várias vezes. Uma taxa de
usuários convertidos exige uma análise de usuários/funil distinta.

Gere o PDF mensal com um relatório isolado por empresa, ou exporte o CSV
filtrado e monte a visão individual. Não compartilhe um painel mestre com
filtro editável como controle de acesso. Os dados de outras empresas
devem permanecer privados.

### Campanhas

Use UTM em links distribuídos pelos clientes, sem nomes de pessoas.
Exemplo:

`https://marcelandia.joaoac.com.br/empresas/orcontec/?utm_source=instagram&utm_medium=social&utm_campaign=lancamento`

Para QR code de material impresso, use `utm_source=qrcode`,
`utm_medium=offline` e campanha coerente. Assim é possível comparar canais
no relatório de aquisição de tráfego.

## 6. Como validar e compartilhar resultados

1. Escolher uma empresa conhecida.
2. Abrir seu link individual com modo debug (produção).
3. Aceitar métricas e confirmar `company_view`, `company_id` e
   `selection_source=shared_link`.
4. Clicar nos botões site e WhatsApp; conferir os dois eventos.
5. Aguardar processamento; confirmar a exploração com o ID da empresa.
6. Exportar os dados reais e emitir um relatório mensal, sem inventar
   acessos ou afirmar vendas.

A integração do Data Studio depende de acesso à propriedade GA4. Não é
necessário backend ou painel administrativo próprio nesta fase.

## Documentação oficial

- Dimensões personalizadas: https://support.google.com/analytics/answer/14239696?hl=pt-BR
- Confirmação da coleta: https://support.google.com/analytics/answer/9333790?hl=pt-BR
- Conector Google Analytics: https://docs.cloud.google.com/data-studio/connect-to-google-analytics
