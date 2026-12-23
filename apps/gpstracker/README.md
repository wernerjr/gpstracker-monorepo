# @gpstracker/mobile-app

PWA de rastreamento GPS em `apps/gpstracker`. Captura posição, velocidade e precisão, grava no IndexedDB (Dexie) e envia os pendentes ao Firestore quando o usuário sincroniza.

Documentação do monorepo:

- [README da raiz](../../README.md)
- [Arquitetura](../../docs/arquitetura.md)
- [Desenvolvimento](../../docs/desenvolvimento.md)

## Stack

React 19, Vite 6, `vite-plugin-pwa`, React Router 7, Dexie 4, Firebase 11, Vitest 3, CSS modules. Tipos de domínio: `@gpstracker/types`.

## Rotas

- `/` — `Tracker`: iniciar/parar, intervalo de gravação, velocidades, coordenadas
- `/sync` — `SyncPage`: listar, sincronizar e excluir registros pendentes

## Scripts

Definidos em `package.json`. Na pasta do app:

```bash
pnpm dev            # Vite na porta 3001 (vite.config.ts)
pnpm build          # tsc && vite build
pnpm preview
pnpm test           # vitest run
pnpm test:watch
pnpm test:coverage
pnpm lint
pnpm typecheck
pnpm clean
```

## Ambiente

Copie `.env.example` para um arquivo local ignorado pelo git. Variáveis: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.

`src/services/firebase.ts` lança erro se `VITE_FIREBASE_PROJECT_ID` não estiver definida.

## Dados

- Local: Dexie `LocationDatabase`, tabela `locations`
- Remoto: coleção Firestore `locations` (`LOCATIONS_COLLECTION`)
- Regras em `firestore.rules`: leitura e escrita liberadas, comentário de desenvolvimento
