# SmartCV

Confere se um currículo passa no filtro automático (ATS) de uma vaga. Você envia o PDF e cola a descrição da vaga, e o SmartCV devolve:

- uma nota de 0 a 100 de compatibilidade, com o porquê;
- as palavras-chave da vaga que o currículo tem e as que faltam;
- os problemas de formato que o ATS não lê (texto que não sai do PDF, duas colunas, seções faltando);
- sugestões de reescrita que não inventam experiência.

> Em construção. Etapa 2 de 4: leitura do PDF e análise sem IA (palavras-chave, seções e formato).

## Como rodar

Com Docker: `docker compose up --build` e abra http://localhost:8091.

Sem Docker, em dois terminais:

```bash
cd backend && uv sync && uv run uvicorn app.main:app --reload   # API em http://localhost:8000
cd frontend && npm install && npm run dev                       # site em http://localhost:5173
```

Testes da API: `cd backend && uv run pytest`.

## Privacidade

O PDF fica só na memória durante a análise. Não há banco de dados, e nenhum currículo de verdade entra no repositório.
