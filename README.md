# Booking Frontend

Aplicação Angular 22 independente para interagir com a API Booking. O backend fica no repositório [booking](https://github.com/gabriel-rost/booking); este repositório contém somente o frontend e seu cliente OpenAPI gerado.

## Requisitos

- Node.js `22.22.3` ou superior compatível (versão indicada em `.nvmrc`)
- Java 21 (necessário para executar o OpenAPI Generator)
- npm
- Backend Booking em execução na porta 8080

## Executar localmente

```powershell
npm ci
npm start
```

Abra `http://localhost:4200`. O perfil local vem com autenticação simulada e não exige Keycloak ou Docker. Na tela de login, escolha uma das contas de teste:

| Papel | E-mail |
|---|---|
| `ADMIN` | `booking-admin@example.test` |
| `CUSTOMER` | `booking-customer@example.test` |

Use a conta `CUSTOMER` para reservas e RSVP pago; o formulário precisa usar o e-mail da conta. Use `ADMIN` para testar a área de gestão. A sessão local permanece no navegador até sair. Essa autenticação simulada é exclusiva do desenvolvimento local; para testar o fluxo OIDC real, configure o Keycloak conforme o README do backend.

## Jornadas disponíveis

- `/`: exploração pública de recursos, eventos e catálogo de produtos.
- `/booking/:resourceId`: reserva autenticada de espaço, geração do PIX demonstrativo e consulta do status.
- `/my-bookings`: consulta e cancelamento das próprias reservas autenticadas.
- `/event/:eventId`: seleção de lote, compra de ingresso público e geração de PIX.
- `/invite/:inviteCode`: consulta do convite e RSVP público ou pago para evento privado.
- `/admin`: cadastro de recursos, eventos, lotes de ingresso e produtos; protegido pelo papel `ADMIN`.

## Contrato OpenAPI e geração do cliente

O snapshot versionado em `openapi/booking-api.yaml` está fixado no commit `5d7771797b4d4031b2d5ad0c878f2222cb404c22` do backend e é a entrada para o cliente Angular tipado:

```powershell
npm run api:generate
```

Para atualizar a especificação a partir de uma versão imutável do backend, use o SHA completo do commit publicado:

```powershell
npm run api:sync -- --ref <40-character-backend-commit-sha>
npm run api:generate
```

O sync rejeita nomes de branch para manter builds reproduzíveis. Se o repositório backend for privado, defina `GITHUB_TOKEN` com permissão de leitura antes de sincronizar. Revise e versione juntos o snapshot atualizado e os arquivos gerados. O cliente é gerado em `src/app/generated/api`.

## Próximos passos

O [plano de evolução do frontend](docs/ROADMAP.md) descreve as jornadas
priorizadas, critérios de aceite e mudanças de API necessárias.

## Entregas incluídas

- Exploração pública de recursos, eventos e catálogo de produtos.
- Fluxo de reserva autenticada, PIX-MVP e consulta/cancelamento das próprias reservas.
- Consulta de convites privados e RSVP gratuito ou pago.
- Área administrativa protegida para recursos, bloqueios, eventos, lotes, catálogo/estoque e consultas de reservas e pagamentos.
- Autenticação OIDC com papéis Keycloak `ADMIN` e `CUSTOMER`; a autorização efetiva continua sendo aplicada pelo backend.

## Verificações

```powershell
npm test
npm run build
```

O backend aplica as permissões reais por JWT. Guards Angular controlam a navegação e são apenas uma conveniência de interface, nunca substituem a autorização no servidor.

O catálogo de produtos pode ser visualizado e gerenciado, mas o backend ainda não oferece uma operação de compra para produtos. O provider de pagamentos atual é um simulador PIX-MVP; os dados exibidos não iniciam uma cobrança bancária.

Antes de publicar, substitua `oidcAuthority` em `src/environments/environment.production.ts` pela URL real do Keycloak e configure o cliente público OIDC com os redirect URIs do domínio.
