# marialuisa-painel

O painel de TV da empresa de agentes da Maria Luísa, publicado pelo GitHub Pages. Esta página é pública e não guarda
dado nenhum: nem número, nem nome, nem o endereço do servidor. Os números chegam só depois que a TV entra, pela porta
do painel no n8n da Maria Luísa, e ficam só na tela.

## Como funciona

- **O desenho** é "o palco": à esquerda, a empresa numa cena 3D, com o número do que espera o Jean em cima dela, as 3
  frases do que está acontecendo embaixo e as frentes; à direita, hoje, os dois negócios, os passos por hora e a verba.
  Das 22h às 6h (pela hora da leitura), a tela baixa a luz. Vale de 16:9 (a TV) a 4:3 (o iPad deitado).
- **A cena:** cada papel tem uma forma (a bússola, o escudo, a lupa, o balão, o selo e o esquadro). O tamanho segue os
  passos de hoje; o anel aceso e a forma que se mexe dizem que ele trabalha agora; a ligação é mais grossa quanto mais
  passagens teve hoje; a luz que anda nela é uma passagem de verdade. No máximo 30 quadros por segundo; no navegador
  fraco, ela perde nitidez antes de perder ritmo. Sem WebGL, os papéis aparecem em lista.
- **A entrada:** na primeira vez, cole o endereço completo do painel (guardado no gerenciador de senhas); ele fica só
  neste navegador. Depois, toque em "Pedir o código" e digite o código de 6 números que chega no WhatsApp. A TV fica
  lembrada e entra sozinha; entrar em outro aparelho encerra o de antes.
- **A leitura:** de 15 em 15 segundos. Sem rede, ficam os últimos números, com a hora deles. Desligado, a TV diz como
  ligar e tenta de novo a cada minuto. O número que não veio aparece como "sem informação", em letra pequena.
- **Segurança:** nenhum arquivo de fora: o three.js e a letra são do próprio repositório; a política de segurança deixa a página
  falar só com os endereços do `sslip.io`; a sessão e a lembrança vão no corpo do pedido, nunca no endereço; a página
  não entra em busca.

## Arquivos

- `index.html`: a página.
- `assets/painel.css` e `assets/painel.js`: o desenho e o comportamento; `assets/cena.js`: a cena 3D.
- `assets/vendor/`: o three.js r183 (licença MIT, junto); `assets/fontes/`: a Barlow Semi Condensed (licença OFL, junto).
- `testes/painel.mjs`: o teste no Chromium do Playwright, a 1920 por 1080, com respostas inventadas no lugar do n8n
  (`node testes/painel.mjs`; `CAPTURAS=<pasta>` grava uma foto de cada estado; `SO=<parte do nome>` roda só esses casos).
  Não precisa de internet. A suíte inteira leva de 10 a 20 minutos numa máquina sem placa de vídeo.
- `.github/workflows/testar.yml`: em todo PR que mexe na tela, os nove casos principais desse teste, em poucos minutos. A suíte inteira roda no
  computador, antes de mudança grande.
