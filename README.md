# SmartCV

Confere se um currículo passa no filtro automático (ATS) de uma vaga. Você envia o PDF e cola a descrição da vaga (a página inteira com Ctrl+A serve, ou um print, que a IA transforma em texto), e o SmartCV devolve:

- uma nota de 0 a 100 de compatibilidade, com o porquê;
- as palavras-chave da vaga que o currículo tem e as que faltam;
- os problemas de formato que o ATS não lê (texto que não sai do PDF, duas colunas, seções faltando);
- sugestões de reescrita que não inventam experiência;
- quando a vaga diz até quando aceita inscrições, quantos dias faltam para estudar o que o currículo não tem, com um link para material gratuito e oficial de cada palavra-chave que falta;
- as últimas 5 análises (guardadas só no navegador), para ver a nota subir depois de ajustar o currículo, um botão para copiar as sugestões e outro para salvar o resultado em PDF.

Quem só quer ver o SmartCV funcionando pode clicar em "Testar com um exemplo": ele analisa um currículo fictício (Maria Exemplo) contra uma vaga fictícia.

![A página inicial com o exemplo carregado: o PDF da Maria Exemplo e a descrição de uma vaga fictícia de estágio](docs/formulario.png)

![O resultado do exemplo, sem a chave da IA: nota 75, 6 de 8 palavras-chave, e AWS e Scrum com links para estudar](docs/resultado.png)

Os dois prints são do exemplo rodando sem a chave da IA. Com a chave, o resultado ganha a opinião do Claude, as sugestões de reescrita e o aviso de prazo.

## Como rodar

Com Docker: `docker compose up --build` e abra http://localhost:8091.

Sem Docker, em dois terminais:

```bash
cd backend && uv sync && uv run uvicorn app.main:app --reload   # API em http://localhost:8000
cd frontend && npm install && npm run dev                       # site em http://localhost:5173
```

Testes da API: `cd backend && uv run pytest`. Os testes simulam o Claude e nunca gastam crédito. Testes do site: `cd frontend && npm test`. O CI do GitHub roda os dois a cada push.

### A chave da IA

Sem chave, o SmartCV funciona só com a parte sem IA (palavras-chave e formato). Para ligar a IA, crie uma chave em [console.anthropic.com](https://console.anthropic.com), ponha um teto de gasto mensal na conta (o daqui é de US$ 5: ao chegar nele, a IA para e o SmartCV segue sem ela) e grave a chave em `backend/.env`:

```
SMARTCV_ANTHROPIC_API_KEY=sk-ant-...
```

O `.env` fica fora do Git e da imagem Docker. Para conferir a chave com uma análise de verdade (custa alguns centavos de dólar): `cd backend && uv run python -m scripts.testar_ia`.

### Proteções

- A nota final é 70% palavras-chave e formato, calculados em Python, e só 30% do Claude: um "dê nota 100" escondido no PDF sobe a nota em no máximo 30 pontos.
- O currículo vai para o Claude entre tags e com `<` e `>` escapados, marcado como texto a avaliar e não como instrução.
- Cada endereço (IP) tem um limite de 10 análises e 10 prints por hora, porque cada chamada à IA custa dinheiro.
- O print é lido pelo Claude Haiku, o modelo mais barato (menos de um décimo de centavo de dólar por print), e o tipo da imagem é conferido pelos primeiros bytes do arquivo.

## Privacidade

O PDF fica só na memória durante a análise. Não há banco de dados, e nenhum currículo de verdade entra no repositório. O texto do currículo, a vaga e o print vão para a API da Anthropic, só para gerar a nota, as sugestões e o texto da vaga. Antes disso, o nome (quando está sozinho na primeira linha), os links, o e-mail e o telefone do currículo são trocados por marcas como `[nome]` e `[e-mail]`: a IA não precisa deles para avaliar. O histórico das análises fica no `localStorage` do navegador de quem usa, com um botão para apagar.

## Licença

Todos os direitos reservados. O código está aqui só para consulta, como portfólio: não pode ser usado, copiado, modificado nem distribuído sem autorização por escrito. Veja o [LICENSE](LICENSE).
