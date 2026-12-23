# Instruções para o Claude neste repositório

O painel de TV da Maria Luísa, publicado pelo GitHub Pages. Segue os padrões do `saas-standards`; as regras, as decisões e
o servidor dela ficam no `marialuisa-sistema`.

- **Tudo por PR em português, com revisor independente; nunca push na `main`.** O Merge é do orquestrador (a sessão do
  `saas-standards`).
- **Público, e o Pages publica este arquivo também:** nada de nome, telefone, e-mail ou conversa, token, senha, chave nem
  endereço de servidor. Exemplos e testes usam só dados inventados.
- **Só totais:** a tela mostra números, nunca quem é a pessoa nem o que ela escreveu, e só lê: nenhum botão muda algo na
  Maria. Número ou campo novo começa no `marialuisa-sistema`.
- **Sem pendência aqui:** o que falta mora só na saas-standards#88 (ADR 0024).
- Mudou a tela: atualize o `README.md` no mesmo PR e rode o `node testes/painel.mjs` (o README explica).
