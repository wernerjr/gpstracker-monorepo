# gpstracker-monorepo

Monorepo do **GPS Tracker**, composto por:

- um **app mobile/PWA** de rastreamento GPS (`apps/gpstracker`);
- um **dashboard web** para visualização dos dados (`apps/dashboard`);
- um **pacote de tipos TypeScript compartilhados** entre os dois (`packages/types`).

O repositório é gerenciado com **pnpm workspaces** e orquestrado com **Turborepo**.

## Estrutura do monorepo

```text
gpstracker-monorepo/
├── apps/
│   ├── gpstracker/   # @gpstracker/mobile-app — app PWA de rastreamento GPS (React + Vite,
│   │                 #   PWA via vite-plugin-pwa, persistência local com Dexie e Firebase)
│   └── dashboard/    # @gpstracker/dashboard — dashboard web (Next.js + React, Firebase e
│                     #   Google Maps via @react-google-maps/api)
└── packages/
    └── types/        # @gpstracker/types — tipos de domínio compartilhados (LocationData,
                      #   LocationRecord, TrackingSession, SyncResult, LOCATIONS_COLLECTION)
```

Os workspaces são definidos em `pnpm-workspace.yaml` como `apps/*` e `packages/*`.

## Pré-requisitos

Conforme o `package.json` da raiz:

- **Node.js** `>= 24.0.0`
- **pnpm** `>= 9.0.0` (o campo `packageManager` fixa `pnpm@12.23.0`)

## Instalação

Na raiz do monorepo:

```bash
pnpm install
```

O workflow de CI usa `pnpm install --frozen-lockfile`.

## Comandos da raiz

Todos os scripts da raiz delegam ao Turborepo (`turbo run <tarefa>`):

| Comando | Script | O que faz |
| --- | --- | --- |
| `pnpm dev` | `turbo run dev` | Inicia as tarefas `dev` dos workspaces que as definem (tarefa persistente, sem cache) |
| `pnpm build` | `turbo run build` | Executa `build` respeitando dependências (`^build`) |
| `pnpm test` | `turbo run test` | Executa `test` respeitando `^build` |
| `pnpm lint` | `turbo run lint` | Executa `lint` respeitando `^build` |
| `pnpm typecheck` | `turbo run typecheck` | Executa `typecheck` respeitando `^build` |
| `pnpm clean` | `turbo run clean` | Executa `clean` (sem cache) |

Nem todos os workspaces possuem todas as tarefas: por exemplo, `apps/dashboard` não tem script `test`, e `packages/types` tem apenas `build`, `typecheck` e `clean`.

## Como rodar cada app localmente

Cada app define seus próprios scripts em seu `package.json`; a partir do diretório do respectivo app, use `pnpm <script>`.

### `apps/gpstracker` (`@gpstracker/mobile-app`)

Scripts disponíveis:

- `dev`: `vite` — o `vite.config.ts` define `server.port: 3001` e `open: true`, portanto o servidor de desenvolvimento sobe em `http://localhost:3001`.
- `build`: `tsc && vite build`
- `preview`: `vite preview`
- `test`: `vitest run`
- `test:watch`: `vitest`
- `test:coverage`: `vitest run --coverage`
- `lint`: `eslint . --ext ts,tsx --report-unused-disable-directives`
- `typecheck`: `tsc --noEmit`
- `clean`: `rm -rf dist coverage`

### `apps/dashboard` (`@gpstracker/dashboard`)

Scripts disponíveis:

- `dev`: `next dev`
- `build`: `next build`
- `start`: `next start`
- `lint`: `next lint`
- `typecheck`: `tsc --noEmit -p tsconfig.typecheck.json`
- `clean`: `rm -rf .next out`

O `next.config.js` não define porta; a porta de `dev`/`start` não está explícita no repositório (veja "A documentar").

### `packages/types` (`@gpstracker/types`)

Scripts disponíveis:

- `build`: `rm -rf dist tsconfig.tsbuildinfo && tsc`
- `typecheck`: `tsc --noEmit`
- `clean`: `rm -rf dist`

Não possui servidor de desenvolvimento (`dev`) nem testes.

### Variáveis de ambiente

Cada app possui um `.env.example` em sua pasta:

- `apps/gpstracker/.env.example`: variáveis `VITE_FIREBASE_*`. O código em `src/services/firebase.ts` lança erro se `VITE_FIREBASE_PROJECT_ID` não estiver definida.
- `apps/dashboard/.env.example`: variáveis `NEXT_PUBLIC_FIREBASE_*` e `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.

## A documentar

Itens que não estão claros o suficiente no repositório para documentar sem confirmar:

- **Porta do dashboard**: não há porta definida em `apps/dashboard/next.config.js` nem nos scripts (`next dev` / `next start`). O `README.md` do app menciona `localhost:3000`, mas está desatualizado em relação aos scripts atuais (por exemplo, cita um script `dev:clean` que não existe no `package.json`).
- **Porta do `preview` do gpstracker**: o script `vite preview` não tem porta configurada explicitamente no `vite.config.ts`.
- **Variáveis de ambiente obrigatórias e como obtê-las**: os nomes estão nos `.env.example`; além de `VITE_FIREBASE_PROJECT_ID` (validada no código do gpstracker), não há validação explícita no código do dashboard indicando quais são obrigatórias nem como obter as credenciais Firebase/Google Maps.
- **Build de `@gpstracker/types` antes do `dev`**: o pacote exporta `./dist/index.js` e `./dist/index.d.ts` e não tem script `dev`; a task `dev` do `turbo.json` não declara `dependsOn: ["^build"]`. É preciso confirmar se o `build` do pacote de tipos deve ser executado antes de rodar os apps em desenvolvimento.
- **Testes do dashboard**: o app não possui script `test` no `package.json`; confirmar se há intenção de adicioná-los.
