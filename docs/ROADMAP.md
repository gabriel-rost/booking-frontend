# Plano de evolução do frontend Booking

Este documento organiza os próximos incrementos do frontend com base nas jornadas
existentes, no cliente gerado a partir de `openapi/booking-api.yaml` e nos
endpoints atualmente disponíveis no backend. A ordem prioriza concluir jornadas
de usuário antes de ampliar o escopo do produto.

## Situação atual

O frontend já oferece:

- Exploração pública de espaços, eventos e produtos.
- Autenticação local simulada para desenvolvimento e integração OIDC preparada.
- Criação de reservas de espaços e geração de cobrança PIX-MVP.
- Consulta e cancelamento das próprias reservas.
- Consulta de convites privados e confirmação de RSVP gratuito ou pago.
- Área administrativa para espaços, bloqueios, eventos, lotes, produtos,
  reservas e pagamentos.

No desenvolvimento local, o backend semeia registros de exemplo no H2 em
memória. O catálogo de produtos é informativo: a API ainda não tem checkout de
produtos. O PIX-MVP também não inicia uma cobrança bancária real.

## Prioridades

### 1. Completar e validar a reserva de espaços

**Status:** implementado no frontend; a disponibilidade efetiva continua sendo
validada pelo backend no envio.

**Escopo**

- Usar o nome e o e-mail da conta autenticada como valores iniciais do
  formulário.
- Validar que check-out é posterior ao check-in e respeitar estadia mínima e
  máxima informadas pelo recurso.
- Mostrar estimativa do valor antes do envio e apresentar claramente o preço
  final devolvido pela API.
- Seleção de acompanhantes e adicionais permanece como evolução futura; esta
  etapa cobre as regras básicas de datas e preço da estadia.
- Explicar conflitos de disponibilidade e erros de regra sem apagar os dados
  preenchidos.

**Critérios de aceite**

- Datas inválidas ou duração fora das regras não geram requisição.
- Um sucesso mostra protocolo, status, valor e próximo passo.
- Uma falha de disponibilidade informa o problema e permite corrigir e
  reenviar o formulário.

### 2. Permitir retomar e acompanhar pagamentos

**Status:** integração backend/frontend implementada para consulta da cobrança
mais recente de uma reserva; permanece pendente o tratamento de estados
históricos e atualização por webhook em tempo real.

**Escopo**

- Ligar a cobrança criada à reserva e tornar o estado de pagamento acessível
  depois de navegar para outra tela ou atualizar a página.
- Permitir abrir ou atualizar o PIX de uma reserva pendente sem depender do
  estado em memória do componente.
- Atualizar a interface após aprovação, rejeição, expiração ou cancelamento.
- Reutilizar a idempotência da API para evitar cobranças duplicadas.

**Dependência**

O contrato já oferece criação/recuperação de cobrança por reserva e consulta
por ID de pagamento, mas `BookingResponse` não inclui um identificador de
pagamento. A implementação deve definir uma forma persistente de descobrir a
cobrança associada — por exemplo, incluir o resumo/ID no contrato do backend ou
oferecer uma operação de consulta de pagamento por reserva — antes de prometer
retomada após recarregar a página.

**Critérios de aceite**

- O cliente consegue recuperar o estado de uma cobrança existente após
  recarregar ou voltar à área de reservas.
- Uma nova tentativa não cria cobranças duplicadas.
- A interface deixa claro que o PIX-MVP é demonstrativo.

### 3. Concluir a compra de ingressos para eventos públicos

**Status:** em implementação; o backend agora permite consultar lotes públicos
disponíveis e o frontend possui o fluxo inicial de seleção e compra.

**Escopo**

- Adicionar detalhes do evento com lotes, preço, disponibilidade e quantidade.
- Criar reserva do tipo `EVENT_TICKET` para o lote selecionado e apresentar a
  confirmação e a cobrança.
- Corrigir a indicação atual de preço no catálogo: `guestPayRequired` e
  `guestTicketPrice` descrevem RSVP de evento privado, não o preço dos lotes de
  um evento público.

**Dependência**

O contrato atual permite criar lotes, mas não oferece consulta pública de lotes
por evento; `EventResponse` também não inclui os lotes. Definir e implementar no
backend uma operação pública de consulta que informe preço e disponibilidade,
atualizar o snapshot OpenAPI e regenerar o cliente Angular antes da interface.

**Critérios de aceite**

- Eventos sem lote disponível não podem iniciar checkout.
- O cliente escolhe um lote e uma quantidade permitida.
- A reserva criada aparece em “Minhas reservas”, e o estoque respeita a
  disponibilidade retornada pelo backend.

### 4. Fechar os estados da jornada de convite e RSVP

**Status:** em implementação; consulta de cobrança por RSVP adicionada ao
backend, com persistência local da confirmação e validação visual de e-mail/
papel na tela de convite.

**Escopo**

- Cobrir visualmente convite inválido, evento indisponível, RSVP já confirmado e
  falhas de validação.
- Preservar o RSVP e permitir continuar ou retomar o PIX de RSVP pago.
- No modo local, orientar o convidado à escolha de uma conta de teste; em OIDC,
  manter o redirecionamento para autenticação.
- Explicar a exigência de papel e correspondência de e-mail para RSVP pago.

**Critérios de aceite**

- RSVP gratuito funciona sem login.
- RSVP pago só prossegue com CUSTOMER e e-mail correspondente à identidade.
- Erros e estados pendentes têm uma ação seguinte clara e não levam à perda
  silenciosa dos dados.

### 5. Tornar a área administrativa consistente após navegação

**Status:** implementado no frontend e no backend; o `/admin` recarrega eventos
ativos, lotes administrativos, espaços, produtos e bloqueios ao entrar na tela.

**Escopo**

- Carregar registros persistidos ao abrir ou atualizar a área, em vez de manter
  apenas “eventos criados nesta sessão”.
- Atualizar a tela após cadastrar, publicar, editar, remover ou bloquear.
- Cobrir validação de lotes, capacidade, datas e estoque.
- Adicionar operações administrativas no backend quando necessárias para
  consultar eventos e lotes ou executar ações ainda ausentes.

**Limite atual do contrato**

Há operações de criação e publicação de eventos e criação de lotes, mas a
listagem pública não é uma visão administrativa e não há consulta de lotes no
snapshot atual. Produtos têm criação e atualização; recursos e bloqueios têm
remoção lógica. Manter as capacidades da interface alinhadas aos endpoints
efetivamente disponíveis.

**Critérios de aceite**

- Cadastros continuam visíveis após recarregar a página.
- A tela reflete o resultado confirmado pelo backend, não apenas um estado
  temporário local.
- Erros de autorização ou regras de negócio são apresentados sem mascarar a
  falha como sucesso.

### 6. Preparar para publicação e operação

**Escopo**

- Configurar OIDC de produção, issuer real, cliente SPA com Authorization Code
  + PKCE, origens e URLs de retorno.
- Garantir que autenticação simulada esteja habilitada somente no build local e
  ausente em produção.
- Adicionar testes E2E para exploração, reserva, pagamento, RSVP e administração.
- Revisar acessibilidade, navegação por teclado, estados de carregamento,
  mensagens de erro, layout mobile e telemetria sem dados pessoais.

**Critérios de aceite**

- Build de produção usa exclusivamente a configuração OIDC real e não aceita
  tokens de desenvolvimento.
- Os principais fluxos têm testes automatizados de ponta a ponta.
- Componentes principais podem ser usados em viewport mobile e por teclado.

## Fora do escopo imediato

- **Compra de produtos:** requer operação de checkout, reserva de estoque,
  pagamento, idempotência e cancelamento no backend.
- **Cobrança PIX real:** requer integração com um provedor, credenciais e
  tratamento de webhooks; o PIX-MVP permanece apenas demonstrativo.

## Definição de pronto por incremento

- O contrato OpenAPI é atualizado antes do cliente gerado sempre que a mudança
  exigir novo endpoint ou campo.
- Regras de autorização e validação continuam aplicadas no backend; guards do
  Angular servem somente à navegação.
- Há testes unitários/de componente para estados relevantes e teste de
  integração ou E2E da jornada alterada.
- `npm test` e `npm run build` passam, e a documentação de execução é atualizada
  quando o fluxo local mudar.

## Sequência recomendada

1. Reserva de espaços.
2. Retomada de pagamento, incluindo o ajuste de contrato necessário.
3. Consulta de lotes e checkout de ingressos públicos.
4. Estados completos de RSVP.
5. Persistência visual das operações administrativas.
6. Preparação de produção, acessibilidade e cobertura E2E.
