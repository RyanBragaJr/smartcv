// O exemplo do botão "Testar com um exemplo": quem visita o portfólio vê o SmartCV funcionando sem
// precisar enviar o próprio currículo. Tudo aqui é fictício.

/** O currículo da Maria Exemplo, o mesmo dos testes da API (gerado por backend/tests/pdf_ficticio.py). */
export async function curriculoDeExemplo(): Promise<File> {
  const resposta = await fetch("/exemplo.pdf");
  if (!resposta.ok) throw new Error("Não consegui abrir o currículo de exemplo.");
  return new File([await resposta.blob()], "curriculo-maria-exemplo.pdf", { type: "application/pdf" });
}

/** Uma vaga fictícia com prazo sempre 20 dias à frente, para o aviso de prazo aparecer. */
export function vagaDeExemplo(): string {
  const prazo = new Date(Date.now() + 20 * 86_400_000).toLocaleDateString("pt-BR");
  return `Estágio em Desenvolvimento Back-end (vaga fictícia de exemplo)
Empresa Exemplo, São Paulo, modelo híbrido

O que você vai fazer:
- Criar e manter APIs REST em Python
- Escrever consultas SQL e cuidar do banco de dados
- Colocar os serviços no ar com Docker

Requisitos:
- Python e SQL
- Git
- Docker

Diferenciais:
- AWS
- Inglês intermediário
- Scrum

Inscrições até ${prazo}.`;
}
