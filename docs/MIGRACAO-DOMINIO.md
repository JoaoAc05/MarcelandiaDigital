# Domínio oficial da Marcelândia Digital

## Publicação no GitHub Pages

- Domínio principal: `https://marcelandiadigital.com.br/`.
- No Registro.br, adicione os quatro registros A do domínio raiz:
  `185.199.108.153`, `185.199.109.153`, `185.199.110.153` e `185.199.111.153`.
- Crie um CNAME de `www.marcelandiadigital.com.br` para `joaoac05.github.io`.
- Mantenha o TXT de verificação de propriedade fornecido pelo GitHub
  (`_github-pages-challenge-joaoac05.marcelandiadigital.com.br`).
- Em Settings → Pages do repositório, troque Custom domain para
  `marcelandiadigital.com.br` (sem protocolo nem www). Publique o novo build.
- Após a verificação DNS e emissão do certificado, ative Enforce HTTPS.
  Teste o domínio raiz e o www.

[Documentação oficial: configurar domínio personalizado](https://docs.github.com/pt/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

## Analytics

Mantenha a propriedade, o fluxo Web e o ID de medição existentes. Em
Administrador → Fluxos de dados → fluxo Web → editar, altere a URL para
`https://marcelandiadigital.com.br/`. A variável `GA_MEASUREMENT_ID` do GitHub
não precisa ser alterada. O novo build autoriza o domínio raiz e o www.

As preferências de consentimento e os identificadores armazenados no navegador
não migram automaticamente entre os dois domínios. Teste novamente a aceitação,
a abertura de empresas e os cliques no DebugView e no relatório em tempo real.

## Busca e compartilhamento

Cadastre e verifique a propriedade do novo domínio no Google Search Console.
Envie `https://marcelandiadigital.com.br/sitemap.xml`. O build gera os URLs
canônicos, o sitemap, o robots.txt e os metadados de compartilhamento com o novo
domínio. Atualize também os links externos do portfólio pessoal e de materiais
já divulgados.

## Endereço anterior

O DNS não faz redirecionamentos HTTP. O GitHub Pages aceita um domínio
personalizado por site, com a variante www quando configurada corretamente.
Para preservar os links de `marcelandia.joaoac.com.br`, configure um serviço
de redirecionamento separado com certificado HTTPS para o endereço anterior.
Use HTTP 301 ou 308, preservando caminho e parâmetros da URL, por exemplo:

`https://marcelandia.joaoac.com.br/empresas/orcontec/?utm_source=instagram`
→ `https://marcelandiadigital.com.br/empresas/orcontec/?utm_source=instagram`.

Não aponte apenas o CNAME antigo para o novo domínio: isso não garante uma
resposta HTTP de redirecionamento. Não remova registros DNS do domínio
joaoac.com.br sem conferir os outros serviços hospedados nele. Depois de
confirmar o funcionamento do novo endereço, implemente e teste o redirecionamento
anterior. Mantenha-o ativo por pelo menos um ano, preferencialmente por mais tempo.

[Orientações do Google para migração](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes?hl=pt-br).
