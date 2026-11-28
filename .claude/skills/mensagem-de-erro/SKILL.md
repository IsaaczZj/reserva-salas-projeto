---
name: mensagem-de-erro
description: Como escrever mensagem de erro neste projeto (diz o que aconteceu e o que fazer, em português, com o valor recebido). Use sempre que for criar ou alterar uma resposta de erro.
---
# Escrever mensagem de erro no padrão do projeto

## Regras
- **Diga o que aconteceu e o que fazer**, nessa ordem, em uma ou duas frases curtas em português.
  Quem lê é o professor ou a secretaria, não quem programou.
- **Mostre o valor que veio errado:** `Sala não encontrada: lab-9`, e não só `Sala não encontrada`.
- **O "o que fazer" tem que ser possível de fazer.** Aponte a rota (`GET /salas`), o formato com exemplo
  (`2026-12-01T14:00:00-03:00`) ou o limite (`máximo 100`). "Tente novamente" não ajuda.
- **Mesmo formato sempre:** `{ "erro": "<mensagem>" }`. A regra em `src/reservas.js` devolve `{ status, erro }`,
  e o `src/app.js` só repassa. A mensagem nasce junto da regra, nunca na camada HTTP.
- **O status combina com a causa:**
  - 400: o pedido veio errado;
  - 403: não é dono;
  - 404: não existe;
  - 409: conflita com o estado atual;
  - 500: falha nossa.
- **Nunca vaze detalhe interno:** nada de stack trace, nome de função ou mensagem crua de exceção.
  Também nada de dado de outra pessoa além do necessário. No conflito, diga o horário ocupado, não o e-mail de quem reservou.
- **Sem culpa e sem jargão:** "Data inválida", e não "Você errou a data" nem "ERR_INVALID_DATE".

## Modelo
```js
// Antes: diz o que aconteceu, mas não o que fazer
return { status: 404, erro: `Sala não encontrada: ${pedido.sala}` };

// Depois: o que aconteceu + valor recebido + o que fazer
return { status: 404, erro: `Sala não encontrada: ${pedido.sala}. Veja as salas disponíveis em GET /salas.` };
```

Mensagens que já seguem o padrão e servem de exemplo:
- `Data inválida: use AAAA-MM-DD, ex.: 2026-12-01`
- `Paginação inválida: pagina e limite são inteiros a partir de 1; limite máximo 100`

## Como testar
- O teste confere o **status** e a **parte que importa** da mensagem com `assert.match`, sem copiar o texto inteiro.
  Assim dá para melhorar a redação sem quebrar o teste:
  ```js
  assert.equal(r.status, 404);
  assert.match(r.erro, /lab-9/);      // mostra o valor recebido
  assert.match(r.erro, /GET \/salas/); // diz o que fazer
  ```
- Siga a skill `escrever-teste`: o nome do teste começa pelo critério, e o teste vem antes do código.

## Antes de entregar
1. Leia a mensagem em voz alta como se fosse o professor: ele sabe o que fazer em seguida?
2. Mudar uma mensagem que já existe é mudança de comportamento: precisa de critério na SPEC
   (ex.: o desafio "Mensagem que ajuda" do CA-3). Não melhore mensagens antigas "de passagem".
