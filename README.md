# gpstracker-monorepo

Monorepo do GPS Tracker. Reúne:

- um app PWA de rastreamento GPS (`apps/gpstracker`);
- um dashboard web para visualizar as sessões gravadas (`apps/dashboard`);
- um pacote de tipos TypeScript compartilhados (`packages/types`).

Gerenciado com **pnpm workspaces** e orquestrado com **Turborepo**.

Documentação complementar:

- [docs/arquitetura.md](docs/arquitetura.md) — fluxo de dados, modelo e limitações
- [docs/desenvolvimento.md](docs/desenvolvimento.md) — ambiente, scripts e convenções
- [.github/DEPLOYMENT.md](.github/DEPLOYMENT.md) — plano de CI/CD (status no próprio arquivo: preparado, não implantado)

## Visão geral

O app mobile captura posições do dispositivo, grava os pontos localmente (IndexedDB via Dexie) e, quando o usuário sincroniza, envia os registros pendentes para a coleção Firestore `locations`. O dashboard lê essa coleção, agrupa os pontos em sessões e exibe cards, faixa de resumo, mapa e exportação CSV.

Não há camada de autenticação no código dos dois apps. As regras em `apps/gpstracker/firestore.rules` permitem leitura e escrita irrestritas e trazem o comentário `Apenas para desenvolvimento`.

## Arquitetura

```mermaid
flowchart LR
  GPS["Geolocation API"] --> Tracker["apps/gpstracker"]
  Tracker --> Dexie["IndexedDB LocationDatabase"]
  Dexie --> Sync["syncService"]
  Sync --> FS["Firestore coleção locations"]
  FS --> Dash["apps/dashboard"]
  Dash --> UI["Cards, resumo, mapa, CSV"]
  Types["packages/types"] --> Tracker
  Types --> Dash
```

```text
[Geolocation] --> [gpstracker / TrackingContext]
                         |
                         v
              [Dexie: LocationDatabase.locations]
                         |
                         |  usuário toca em Sincronizar
                         v
              [Firestore: coleção locations]
                         |
                         v
              [dashboard / TrackingSessions]
                         |
                         v
         [SessionsSummary + SessionCard + MapModal + CSV]
```

Os dois apps dependem de `@gpstracker/types` (`workspace:*`). Cada um reexporta os tipos em `src/types/location.ts`.

## Estrutura do monorepo

```text
gpstracker-monorepo/
├── apps/
│   ├── gpstracker/          # @gpstracker/mobile-app — PWA React + Vite
│   └── dashboard/           # @gpstracker/dashboard — Next.js App Router
├── packages/
│   └── types/               # @gpstracker/types — tipos e LOCATIONS_COLLECTION
├── docs/                    # arquitetura e desenvolvimento
├── .github/                 # CI, deploy, rollback e plano de implantação
├── package.json
├── pnpm-workspace.yaml      # apps/* e packages/*
├── turbo.json
└── pnpm-lock.yaml
```

Workspaces definidos em `pnpm-workspace.yaml`: `apps/*` e `packages/*`.

## Pré-requisitos

Conforme o `package.json` da raiz:

- Node.js `>= 24.0.0`
- pnpm `>= 9.0.0` (o campo `packageManager` fixa `pnpm@12.23.0`)

O workflow de CI usa Node 24 e `pnpm install --frozen-lockfile`.

Também é necessário, para uso real dos apps:

- um projeto Firebase com Firestore (os dois apps leem as variáveis `*_FIREBASE_*`);
- uma chave da Google Maps JavaScript API para o dashboard (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`);
- um navegador com Geolocation API para o app de rastreamento.

Como obter essas credenciais: **a confirmar** — o repositório não documenta o console Firebase nem o Google Cloud.

## Instalação

Na raiz do monorepo:

```bash
pnpm install
```

## Comandos da raiz

Todos os scripts da raiz delegam ao Turborepo:

| Comando | Script | O que faz |
| --- | --- | --- |
| `pnpm dev` | `turbo run dev` | Sobe as tarefas `dev` dos workspaces que as definem (persistente, sem cache) |
| `pnpm build` | `turbo run build` | Executa `build` respeitando `^build` |
| `pnpm test` | `turbo run test` | Executa `test` respeitando `^build` |
| `pnpm lint` | `turbo run lint` | Executa `lint` respeitando `^build` |
| `pnpm typecheck` | `turbo run typecheck` | Executa `typecheck` respeitando `^build` |
| `pnpm clean` | `turbo run clean` | Executa `clean` (sem cache) |

Nem todo workspace declara todas as tarefas. `apps/dashboard` não tem `test`. `packages/types` tem apenas `build`, `typecheck` e `clean`.

O CI executa `pnpm exec turbo run lint typecheck test build`.

## Comandos por app

A partir do diretório do app, `pnpm <script>`.

### `apps/gpstracker` (`@gpstracker/mobile-app`)

| Script | Comando real | Observação |
| --- | --- | --- |
| `dev` | `vite` | `vite.config.ts` define `server.port: 3001` e `open: true` → `http://localhost:3001` |
| `build` | `tsc && vite build` | saída em `dist` |
| `preview` | `vite preview` | porta não definida no repositório (**a confirmar**) |
| `test` | `vitest run` | |
| `test:watch` | `vitest` | |
| `test:coverage` | `vitest run --coverage` | |
| `lint` | `eslint . --ext ts,tsx --report-unused-disable-directives` | |
| `typecheck` | `tsc --noEmit` | |
| `clean` | `rm -rf dist coverage` | |

Stack observada no `package.json` e no código: React 19, Vite 6, `vite-plugin-pwa`, React Router 7, Dexie 4, Firebase 11, Vitest 3, CSS modules.

Rotas: `/` (Tracker) e `/sync` (SyncPage).

### `apps/dashboard` (`@gpstracker/dashboard`)

| Script | Comando real | Observação |
| --- | --- | --- |
| `dev` | `next dev` | porta não definida em `package.json` nem em `next.config.js` (**a confirmar**) |
| `build` | `next build` | |
| `start` | `next start` | porta não definida no repositório (**a confirmar**) |
| `lint` | `next lint` | |
| `typecheck` | `tsc --noEmit -p tsconfig.typecheck.json` | |
| `clean` | `rm -rf .next out` | |

Não há script `test`.

Stack observada: Next.js 15 (App Router), React 19, Tailwind CSS 3, `@react-google-maps/api`, Firebase 11.

A página única (`src/app/page.tsx`) lista sessões, mostra a faixa de resumo (`SessionsSummary`), os cards (`SessionCard`) e o botão **Exportar CSV**. Os dados vêm do Firestore, coleção `locations` (`LOCATIONS_COLLECTION`).

### `packages/types` (`@gpstracker/types`)

| Script | Comando real |
| --- | --- |
| `build` | `rm -rf dist tsconfig.tsbuildinfo && tsc` |
| `typecheck` | `tsc --noEmit` |
| `clean` | `rm -rf dist` |

O pacote exporta `./dist/index.js` e `./dist/index.d.ts`. Não tem `dev` nem testes.

Exporta: `LocationData`, `LocationRecord`, `TrackingSession`, `SyncResult` e `LOCATIONS_COLLECTION` (`'locations'`).

Consumidores: `apps/gpstracker` e `apps/dashboard`, via dependência `workspace:*` e reexport em `src/types/location.ts`.

## Variáveis de ambiente

Não há valores reais no repositório. Os nomes estão nos `.env.example` e em `turbo.json` (`globalEnv`).

Onde criar o arquivo local: o `.gitignore` da raiz ignora `.env`, `.env.local` e `.env.*.local`. O `.gitignore` do dashboard ignora `.env*` e preserva `!.env.example`. O nome exato que cada bundler carrega em cada modo segue a convenção do Vite e do Next.js; o código só lê `import.meta.env` / `process.env`.

### `apps/gpstracker`

Arquivo de exemplo: `apps/gpstracker/.env.example`.

| Variável | Uso no código |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `firebaseConfig.apiKey` em `src/services/firebase.ts` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `firebaseConfig.authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `firebaseConfig.projectId`. Se ausente, o módulo lança `VITE_FIREBASE_PROJECT_ID não está definido` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `firebaseConfig.storageBucket` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `firebaseConfig.messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `firebaseConfig.appId` |

O CI define só `VITE_FIREBASE_PROJECT_ID` com o placeholder `gps-tracker-ci-placeholder`, descrito no workflow como valor não secreto para validar o build.

### `apps/dashboard`

Arquivo de exemplo: `apps/dashboard/.env.example`.

| Variável | Uso no código |
| --- | --- |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | `LoadScript` em `src/app/page.tsx` (e em `TrackingSessionsWrapper.tsx`, que a página atual não importa). Se ausente, o código passa string vazia |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `firebaseConfig.apiKey` em `src/lib/firebase.ts` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `firebaseConfig.authDomain` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `firebaseConfig.projectId`. O dashboard **não** valida essa variável no código. O CI define o placeholder `gps-tracker-ci-placeholder` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `firebaseConfig.storageBucket` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `firebaseConfig.messagingSenderId` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `firebaseConfig.appId` |

Os dois apps precisam apontar para o mesmo projeto Firebase e para a coleção `locations` para o fluxo ponta a ponta funcionar. Isso é o que o código de leitura/escrita mostra; não há arquivo no repositório que amarre os dois `.env`.

## Como rodar localmente

1. Instale Node.js `>= 24` e pnpm `>= 9`.
2. Na raiz: `pnpm install`.
3. Copie `apps/gpstracker/.env.example` e `apps/dashboard/.env.example` para arquivos locais ignorados pelo git e preencha as variáveis.
4. Compile o pacote de tipos, porque os apps importam `@gpstracker/types` a partir de `dist`:

```bash
pnpm build
```

`pnpm build` na raiz executa `turbo run build`, e a tarefa `build` declara `dependsOn: ["^build"]`. A tarefa `dev` **não** declara essa dependência. Se `packages/types/dist` ainda não existir, rode o `build` do pacote de tipos antes do `dev`. Se o `dev` funciona sem esse passo no seu ambiente: **a confirmar**.

5. Suba os dois apps:

```bash
pnpm dev
```

Ou, em terminais separados:

```bash
cd apps/gpstracker && pnpm dev
cd apps/dashboard && pnpm dev
```

O gpstracker sobe em `http://localhost:3001`. A URL do dashboard fica **a confirmar** (porta não está nos arquivos de configuração).

6. No gpstracker, inicie o rastreamento, grave pontos e sincronize em `/sync`. No dashboard, a lista só aparece depois que houver documentos na coleção `locations`.
