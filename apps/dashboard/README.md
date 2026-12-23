# @gpstracker/dashboard

Dashboard Next.js em `apps/dashboard`. Lê a coleção Firestore `locations`, agrupa pontos em sessões e exibe a lista, a faixa de resumo, os cards, o mapa e a exportação CSV.

Documentação do monorepo:

- [README da raiz](../../README.md)
- [Arquitetura](../../docs/arquitetura.md)
- [Desenvolvimento](../../docs/desenvolvimento.md)

## Stack

Next.js 15 (App Router), React 19, Tailwind CSS 3, `@react-google-maps/api`, Firebase 11. Tipos de domínio: `@gpstracker/types`.

## Telas e componentes principais

A única rota é `/` (`src/app/page.tsx`):

- `Header` — título e botão “Remover sessões incompletas”
- `SessionsSummary` — sessões, distância total, tempo total, velocidade máxima
- `SessionCard` — resumo de cada sessão; abre `MapModal` / `MapComponent`
- botão **Exportar CSV** — uma linha por sessão visível

Os dados vêm de `getDocs` na coleção `locations` (`LOCATIONS_COLLECTION`), ordenados por `timestamp` desc. Sessões são agrupadas por `trackingId || guid`.

`TrackingSessionsWrapper.tsx` e `LocationCard.tsx` existem e não são importados pela página atual.

## Scripts

Definidos em `package.json`. Na pasta do app:

```bash
pnpm dev        # next dev — porta não definida no repositório (a confirmar)
pnpm build
pnpm start
pnpm lint
pnpm typecheck
pnpm clean
```

Não há script `test`.

## Ambiente

Copie `.env.example` para um arquivo local ignorado pelo git. Variáveis: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`.

O dashboard não valida essas variáveis no código. Sem a chave do Maps, `LoadScript` recebe string vazia.
