# marialuisa-painel

O painel de TV da empresa de agentes da Maria Luísa, publicado pelo GitHub Pages. Esta página é pública e não guarda
dado nenhum: nem número, nem nome, nem o endereço do servidor. Os números chegam só depois que a TV entra, pela porta
do painel no n8n da Maria Luísa, e ficam só na tela.

## Como funciona

- **O desenho** é o do protótipo 5, aprovado pelo Jean (a fonte das medidas e das cores está no repositório do
  sistema): a grade de 24 colunas a 1920 por 1080, a cena 3D da empresa, os dois negócios, as frentes, os passos por
  hora e a verba.
- **A entrada:** na primeira vez, cole o endereço completo do painel (guardado no gerenciador de senhas); ele fica só
  neste navegador. Depois, toque em "Pedir o código" e digite o código de 6 números que chega no WhatsApp. A TV fica
  lembrada e entra sozinha; entrar em outro aparelho encerra o de antes.
- **A leitura:** de 15 em 15 segundos. Sem rede, ficam os últimos números, com a hora deles. Desligado, a TV diz como
  ligar e tenta de novo a cada minuto. O número que não veio aparece como "—".
- **Segurança:** só o three.js r128 da cdnjs, com a conferência do arquivo (SRI); a política de segurança deixa a página
  falar só com os endereços do `sslip.io`; a sessão e a lembrança vão no corpo do pedido, nunca no endereço; a página
  não entra em busca.

## Arquivos

- `index.html`: a página.
- `assets/painel.css` e `assets/painel.js`: o desenho e o comportamento.
- `testes/painel.mjs`: o teste no Chromium do Playwright, a 1920 por 1080, com respostas inventadas no lugar do n8n
  (`node testes/painel.mjs`; `CAPTURAS=<pasta>` grava uma foto de cada estado; `TRES=<arquivo>` serve uma cópia local
  do three.js). A suíte inteira leva uns 2 minutos: o relógio do teste anda em passos de 250 ms, um quadro da cena por passo.
