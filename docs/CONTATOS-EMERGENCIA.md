# Contatos de emergência e saúde

Os contatos complementares são mantidos em `config/emergency.json`, compartilhado pelos veículos e pela central de saúde. Cada contato informa a categoria, telefone em formato internacional, finalidade, fonte pública e data de consulta. Os números nacionais 192 (SAMU, nas áreas atendidas), 190 (Polícia Militar) e 193 (Corpo de Bombeiros) permanecem em destaque. Os modelos 3D são ilustrativos, não representam a posição ou a disponibilidade real dos veículos.

## Verificação em 30/12/2026

- Hospital Maria Zélia: (66) 3536-1825, [CNES](https://cnes2.datasus.gov.br/Mod_Conjunto.asp?VCo_Unidade=5105588013926); (66) 99916-2896, [Câmara Municipal](https://www.camaramarcelandia.mt.gov.br/Telefones-Uteis/), também publicado em [portaria municipal de 2026](https://www.marcelandia.mt.gov.br/fotos_downloads/17951.pdf#page=2). São contatos institucionais; não foi confirmada linha de despacho de ambulância ou WhatsApp. O CNES e a [Carta de Serviços](https://ouvidoria.marcelandia.mt.gov.br/Carta-Servicos/Servico/Hospital-municipal-maria-zelia-589) indicam atendimento 24h na Rua José Severino de Moura, 480. O endereço da Câmara apresenta numeração divergente; foi adotado o endereço do CNES e da Carta. Os links do mapa consultam o endereço, não coordenadas verificadas.
- PM: (66) 99902-3021, [3ª Companhia](https://www.procon.mt.gov.br/web/pm/-/3928088-3-companhia-de-policia-militar-marcelandia).
- Polícia Civil: (66) 98156-0117 (plantão), (66) 3536-2306 e 3536-2310, [diretório da PJC](https://www.pjc.mt.gov.br/guaranta-do-norte-risp-15).
- Bombeiros: (66) 3541-4521 consta no [portal do CBMMT](https://www.bombeiros.mt.gov.br/saiba-onde-protocolizar-o-seu-pedido) para protocolo na unidade regional de Colíder; não confundir com despacho de viatura.
- Secretaria de Saúde: (66) 3536-2450, [Portal da Transparência](https://transparencia.marcelandia.mt.gov.br/Telefones/4/), expediente informado de 7h a 11h e 13h a 17h.

Os números públicos foram conferidos em fontes oficiais, não por ligação. Confirme com as instituições a disponibilidade e as alterações antes de apresentar números adicionais como linhas de emergência. Não foi confirmada cobertura local do SAMU nem telefone direto de ambulância. O cadastro municipal de UBS não apresentava registros na consulta; os links de UBS e de plantão farmacêutico permanecem preparados em `config/health.json`, aguardando dados confiáveis. Os telefones do hospital aparecem na central através de `config/emergency.json`, portanto não é necessário duplicá-los em `health.json`.
