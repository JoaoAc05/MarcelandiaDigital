# Marcelândia Digital v0.5 — desempenho e indicadores

## Auditoria e resultados

Cenário com quatro empresas, cinco lotes disponíveis, ilha, praça, carros, outdoor e avião. A comparação de geometria, no cenário carregado, contabiliza malhas (não chamadas efetivas da GPU) e triângulos, inclusive elementos temporariamente ocultos.

| Indicador | v0.4 | v0.5 |
|---|---:|---:|
| Malhas | 2.383 | 615 |
| Triângulos | 45.152 | 45.152 |
| Mediana de CPU de quadro Canvas, teste sintético | 38,10 ms | 30,14 ms |
| Percentil 95 de CPU de quadro Canvas, teste sintético | 44,17 ms | 36,95 ms |

Redução de 74,19% das malhas e de cerca de 21% no tempo mediano do benchmark Canvas. As malhas são agrupadas por material, atributos, propriedades de sombra e proximidade, sem reduzir os triângulos. Objetos transparentes, animados, seleção e grupos independentes continuam separados. As fachadas, texturas, iluminação e identidade visual não foram substituídas por versões simplificadas.

**Limites:** o benchmark roda o rasterizador de CPU com um Canvas simulado de 390 × 844 CSS px, sem GPU, composição do navegador, rede ou dispositivo físico. Texturas de teste são simuladas. Não representa FPS real, PageSpeed, autonomia de bateria nem tempo de interação completo. O teste visual no navegador foi realizado no caminho Canvas, em tela desktop e em viewport de 390 × 844; não é emulação de hardware móvel. WebGL foi revisado por código, não medido na GPU deste ambiente.

### Repetir o teste

```bash
npm ci
npm test
npm run check
npm run benchmark
# opcional: caminho do código da versão 0.4, já extraída
npm run benchmark -- /caminho/para/marcelandia-v0.4
npm run dev
```

O benchmark é sintético e seus tempos variam conforme a máquina e aquecimento. O script usa o esbuild instalado pelo Vite. Para verificar em aparelho físico, abra a cidade com `?diagnostico=1`, faça movimentos normais (girar, zoom, selecionar, trocar dia/noite), observe o renderizador, escala de resolução, tempo CPU p95 e, se WebGL, chamadas de desenho. O painel não envia dados. Teste Safari iOS, Chrome Android e aparelhos de potência intermediária, com bateria e memória monitoradas; teste com e sem conexão rápida. Após publicar o domínio, use PageSpeed Insights como complemento. Repita estas verificações ao ampliar a cidade. As métricas de CPU do painel não medem integralmente o tempo da GPU.

A cadência em repouso é reduzida para preservar energia, sem congelar elementos animados. Durante movimento, o renderizador tenta usar a cadência do dispositivo. A resolução interna WebGL pode diminuir temporariamente em caso de sobrecarga, restaurando-se ao parar a câmera; a geometria e os elementos HTML permanecem intactos. A resolução base é limitada por quantidade de pixels para evitar custo excessivo em telas com alta densidade.

## Google Analytics 4 (GA4)

O GA4 é recomendado para este estágio: é compatível com hospedagem estática no GitHub Pages e permite acompanhar aquisição, engajamento e indicadores comerciais sem backend. O Google recebe dados somente se o GA4 estiver configurado e o visitante consentir. Não é rastreamento integral: recusas, bloqueadores e limitações do navegador reduzem a cobertura. Não interprete cliques como contratos ou vendas.

### Configuração

1. Em https://analytics.google.com/, mantenha a propriedade existente **Marcelândia Digital**, com seu histórico, dimensões personalizadas e relatórios.
2. Administrador → Fluxos de dados → selecione o fluxo Web existente → editar → URL do site: `https://marcelandiadigital.com.br/`. Não crie outro fluxo: mantenha o mesmo ID de medição (G-XXXXXXXXXX).
3. No repositório GitHub: Settings → Secrets and variables → Actions → Variables → New repository variable. Nome: `GA_MEASUREMENT_ID`. Valor: seu ID. O workflow envia esse valor para o build. Alternativamente, preencha `measurementId` em `config/analytics.json` e faça commit. Não é necessário segredo nem API key.
4. Recomenda-se desativar Medição otimizada no fluxo (em especial cliques de saída, busca interna e interações com formulários), pois temos eventos próprios. Mantenha Google Signals e personalização de anúncios desativados. O código envia page_view manualmente.
5. Faça novo deploy (Actions → Deploy GitHub Pages → Run workflow, ou push). Confirme que o domínio e HTTPS estão ativos. O rastreamento está limitado ao hostname oficial configurado em `allowedHostnames`; localhost e o preview ChatGPT não coletam.
6. Acesse o site oficial, recuse e confira que nenhuma tag do Google é carregada antes da autorização; depois, nas preferências, aceite e use a cidade. Confira o relatório Tempo real e, se necessário, o DebugView com Google Tag Assistant. Teste revogar acesso (preferências de privacidade). Depois da implantação, revise a comunicação de privacidade e retenção conforme a operação real.

### Eventos

| Evento | Uso | Parâmetros próprios |
|---|---|---|
| page_view | Acessos à plataforma | automático/manual após consentimento |
| company_view | Abertura da ficha de uma empresa | company_id, sector_id, selection_source |
| company_website_click | Visita encaminhada para o site do cliente | company_id, sector_id |
| sector_filter | Interesse por setor | sector_id |
| lot_view | Interesse em lote | lot_code, lot_tier, selection_source |
| lead_click | Clique em WhatsApp para contratação | lead_source, lot_code, lot_tier (quando aplicável) |
| tour_start | Início do tour | — |
| city_ready | Renderizador pronto (somente se autorizado no momento da inicialização) | renderer, load_ms |

`selection_source`: map, catalog ou tour. `lead_source`: header, catalog ou lot. Nenhum termo de busca livre, nome do visitante ou dado de contato é enviado pelos eventos personalizados. O código limita campos a identificadores controlados; utilize somente UTMs genéricas, sem dados pessoais. O código não mede impressões de outdoor/avião nem conversão no website externo. 

Em Admin → Definições personalizadas, crie dimensões de escopo evento: company_id, sector_id, selection_source, lot_code, lot_tier, lead_source, renderer. Opcional: métrica personalizada load_ms, unidade milissegundos. Marque lead_click como evento principal se desejar acompanhar intenção de contratação.

### Indicadores para uso comercial

- Usuários, sessões, cidade/região aproximada, dispositivo e origem de aquisição (orgânico, redes sociais, acessos diretos, campanhas com UTM).
- Interesse por empresa/setor: contagem de company_view; separe tour de interações intencionais.
- Tráfego encaminhado: company_website_click por empresa. Razão cliques/aberturas da ficha, com a mesma janela e filtros; não é conversão em venda nem necessariamente visitantes únicos.
- Interesse em lotes: lot_view e lead_click por tipo de lote; cliques WhatsApp representam intenção e não contato confirmado.
- Indicadores de publicidade (impressões verificáveis de outdoor/avião) são uma etapa futura, antes de comercializar com base em visualizações.

Recomenda-se usar um período mensal e anotar data de lançamento, campanhas e expansões. Compare tendências e apresente a cobertura (pessoas que consentiram), evitando prometer dados de todos os visitantes.

## Complemento v0.6

A auditoria acima retrata exclusivamente o cenário v0.5; a linha D acrescenta dois edifícios, o terreno e o sistema viário, mantendo o agrupamento de geometrias e renderização adaptativa. Não reutilize os números absolutos da v0.5 como medição da v0.6.

Eventos adicionais, sob a mesma regra de domínio e consentimento:
- `public_service_view`: abertura da ficha de utilidade pública, service_id e selection_source.
- `public_service_website_click`: clique no site oficial, service_id.
- `airplane_request`: acionamento do botão, request_result (started ou already-flying). Mede intenção de ver o avião, não impressão publicitária.

Opcionalmente, registre dimensões personalizadas service_id e request_result, ambas com escopo evento. Mantenha os relatórios sociais separados dos indicadores comerciais.


## Complemento v0.8
O táxi é um grupo dinâmico, com malhas agrupadas por material; seu marcador acompanha a posição projetada. A renderização via Canvas atualiza o táxi em cadência reduzida. Na versão 0.9, a preferência de movimento reduzido afeta as transições da câmera, mas não impede o funcionamento do tráfego ou do voo. O visitante pode pausar o movimento de veículos e avião pelo controle no mapa. Os novos ambientes usam os mesmos mecanismos de agrupamento estático e materiais existentes. A nova versão necessita benchmark em dispositivos reais antes de assumir números de desempenho.

Eventos opcionais (com consentimento): company_whatsapp_click (company_id, sector_id), public_service_whatsapp_click (service_id), taxi_view (taxi_id, selection_source), taxi_whatsapp_click (taxi_id). Nenhum telefone, texto da mensagem ou nome de usuário é enviado.


## Complemento v0.9

O tráfego ambiente também é atualizado no renderizador Canvas, com cadência de 180 ms para os carros e 220 ms para os táxis. O avião utiliza um relógio de simulação ativo enquanto a aba está visível; a pausa não altera os intervalos configurados. Os nomes móveis aparecem a partir de zoom 1,8 e os marcadores dos táxis seguem essa regra em qualquer dispositivo.

O navegador de teste utilizou Canvas, com verificação de voo, tráfego e marcadores em desktop e em viewport de 390 × 844. Os testes automatizados também verificam a programação dos voos e o horário local. Não equivale a um benchmark em dispositivo físico ou GPU WebGL.
