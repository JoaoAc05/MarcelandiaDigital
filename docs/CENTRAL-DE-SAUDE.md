# Central de saúde

O edifício do Hospital Municipal Maria Zélia ocupa o lote D02, mantém o
identificador e link compartilhável. Selecioná-lo abre a central, sem criar
edifícios comerciais ou exigir cadastro. A Carta de Serviços já cadastrada
em `config/city.json` continua disponível.

## Atualização sem alterar o código

Edite `config/health.json`. Use `null` quando o endereço, contato ou link
ainda não estiver confirmado. A central não inventa dados e não envia o
visitante a páginas indisponíveis. Links pendentes de UBS, WhatsApp, dados
da farmácia e calendário ficam desabilitados.

- `hospital`: endereço (`address`), contato adicional opcional (`phone`), WhatsApp
  (`whatsapp`), localização (`mapsUrl`) e rota (`routeUrl`). Os telefones oficiais do hospital e da Secretaria de Saúde são compartilhados com os veículos de emergência por `config/emergency.json`; consulte [as fontes e limitações](CONTATOS-EMERGENCIA.md).
- `ubs.pageUrl`: endereço da futura página com as UBS, horários, endereços
  e contatos. Pode ser uma página própria ou fonte oficial.
- `pharmacy.calendarUrl`: endereço da página que exibirá o calendário
  completo ou a escala oficial.
- `pharmacy.source`: identificação da fonte oficial da escala;
  `sourceUrl` pode apontar para o documento/site original.
- `pharmacy.updatedAt`: data e hora da última atualização, com fuso.

Links aceitam HTTPS, `./caminho/` e `/caminho/`. Prefira HTTPS para
páginas externas. Um endereço local só deve ser preenchido depois de a
página existir. Acesse individualmente cada destino antes de publicar.
Em telefones utilize o formato internacional começando com `+`; em
WhatsApp use código do país e DDD, apenas dígitos. Em `mapsUrl` cole o
link da localização; em `routeUrl` cole o link de direções do Google Maps
com destino correto.

## Cadastro das farmácias e escala

Cadastre cada estabelecimento uma única vez em `pharmacy.pharmacies`.
Todos os campos de contato são opcionais; não use números ou endereços
fictícios em produção. Exemplo de formato (não representa uma farmácia real):

```json
{
  "id": "farmacia-identificador",
  "name": "Nome oficial da farmácia",
  "address": null,
  "phone": null,
  "whatsapp": null,
  "mapsUrl": null,
  "routeUrl": null,
  "detailsUrl": null
}
```

Em `pharmacy.shifts` associe cada período a um ID de farmácia cadastrado.
Use início e fim com data e hora e deslocamento de fuso explícito. O
exemplo abaixo demonstra o formato, sem afirmar que existe um plantão:

```json
{
  "pharmacyId": "farmacia-identificador",
  "startsAt": "2027-01-01T08:00:00-04:00",
  "endsAt": "2027-01-02T08:00:00-04:00"
}
```

A escala deve corresponder às informações oficiais, sem sobreposição.
Quando houver plantões cadastrados, `source` e `updatedAt` são
obrigatórios. A seleção é automática pelo horário, com o fim do período
exclusivo e apresentação no fuso de Marcelândia (America/Cuiaba). Após
vencer um plantão, o contato deixa de aparecer. Havendo plantões
consecutivos, o próximo assume automaticamente. Se não houver um plantão
válido, a central informa isso e não mostra contato antigo. O calendário
permanece independente e pode funcionar mesmo sem plantão ativo.

Durante a abertura do painel, a escala é reavaliada no navegador. As
informações são estáticas e precisam de publicação/atualização do site
sempre que a fonte oficial mudar. A seleção depende do relógio do
dispositivo; não substitui a confirmação da fonte oficial.

## Validação e métricas

```bash
npm run validate:config
npm run dev
npm test
npm run build
```

O acesso ao edifício e à Carta de Serviços conserva os eventos anteriores.
As ações da central usam `health_action_click` com `service_id` e
`health_action` (categorias estáveis, como `ubs_page`,
`pharmacy_calendar`, `pharmacy_whatsapp` e `pharmacy_route`).
Nenhum contato, nome de paciente, texto de mensagem ou endereço é enviado.
O consentimento de métricas existente continua sendo respeitado.
Para detalhar o relatório no GA4, registrar dimensão personalizada
de escopo Evento com parâmetro `health_action`.

## Futuro: Expresso do Conhecimento em testes

A locomotiva não faz parte da cidade pública. O protótipo fica em uma branch local separada, por exemplo `feature/expresso-conhecimento`, e não deve integrar esta publicação. Isso não modifica a
cidade pública. Não enviar modelos inéditos para um repositório público
antes da liberação se forem destinados apenas ao proprietário. Se for
necessário testar a distância, utilizar ambiente de homologação privado
com autenticação real e acesso restrito. Uma query string como
`?teste=1` esconde a interface, mas não protege código e arquivos em
um site estático público.
