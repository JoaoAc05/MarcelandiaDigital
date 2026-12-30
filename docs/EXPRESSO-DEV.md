# Expresso do Conhecimento — laboratório local

O protótipo é uma composição original a vapor, com locomotiva, tender de carvão e dois vagões. A ferrovia ocupa uma faixa mais estreita no lado oeste, junto à cidade, sem ocupar lotes ou alterar as ruas da cidade pública.

## Instalação em uma branch local

Com a árvore de trabalho limpa e a versão atual da cidade, crie uma branch local antes de extrair os arquivos do pacote de alterações sobre o repositório:

```bash
git switch -c feature/expresso-conhecimento
npm ci
npm run dev:expresso
```

Abra http://127.0.0.1:5173/. O trem percorre o lado oeste em direção ao fundo (eixo Z negativo), entra gradualmente a partir dos primeiros dormentes e permanece visível praticamente até o fim dos trilhos; as quatro seções se dissolvem à medida que ultrapassam a extremidade, sem um salto de posição visível e aguarda 60 segundos totalmente oculto antes de repetir a passagem. O botão **Ver expresso** antecipa uma passagem enquanto o trem estiver ausente. Se já estiver circulando, não inicia uma segunda composição. A câmera permanece livre, sem redefinição automática.

- `npm run dev`: cidade normal, sem a ferrovia;
- `npm run dev:expresso`: laboratório local, limitado à interface de loopback;
- `npm run build`: compilação normal, sem o módulo ferroviário; uma verificação adicional rejeita marcadores do protótipo no artefato compilado;
- `npm test`: testes de configuração, experiência e trajetória do trem.

Não envie esta branch ao repositório público. Uma branch em um repositório público não é privada. Não publique a pasta de desenvolvimento. Não é necessário criar nova URL pública ou mudar GitHub Pages.

## Configuração do outdoor educacional

Edite `config/express-dev.json`. O objeto `educationBillboard` segue o formato dos outdoors comerciais, com anúncios de texto em `slides`.

- `id`: identificador do outdoor.
- `enabled`: ativa ou remove o outdoor, sem desativar o Expresso.
- `offsetX`: distância em unidades do mapa a partir da borda oeste da ilha original, positiva em direção à cidade.
- `offsetZ`: distância a partir da rua traseira, positiva em direção à frente da cidade.
- `rotationDeg`: rotação em graus; a orientação configurada é 68°.
- `intervalSeconds`: duração de cada anúncio (1–300 segundos).
- `slides`: lista de anúncios, com `text` obrigatório, `subtitle` opcional e `color` opcional (cor hexadecimal de fundo).

O outdoor ocupa uma faixa fora dos lotes, por isso não usa linha e coluna. Os deslocamentos e a rotação devem manter a estrutura entre os trilhos e o asfalto, dentro da extensão da ferrovia. Configurações fora desses limites geram um aviso de erro ao iniciar o ambiente experimental. O outdoor mantém as duas faces iluminadas à noite e alterna mensagens a cada sete segundos por padrão, mesmo enquanto a locomotiva está ausente.

O JSON é carregado somente pelo módulo de desenvolvimento do Expresso, sem integrar a publicidade comercial ou a distribuição pública. Para inserir escolas ou informações autorizadas, basta editar o JSON. Não há nomes de escolas inventados. A integração com a plataforma educacional fica para uma fase posterior.
