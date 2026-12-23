# Desenvolvimento

Guia para trabalhar neste monorepo com base nos scripts, configs e no código existentes.

## Ambiente do zero

1. Confirme Node.js `>= 24.0.0` e pnpm `>= 9.0.0` (`package.json` da raiz; `packageManager`: `pnpm@12.23.0`).
2. Clone ou abra o repositório e, na raiz:

```bash
pnpm install
```

3. Crie os arquivos de ambiente a partir dos exemplos (sem commitar valores):

```bash
cp apps/gpstracker/.env.example apps/gpstracker/.env.local
cp apps/dashboard/.env.example apps/dashboard/.env.local
```

O `.gitignore` da raiz ignora `.env.local`. O código do gpstracker lê `import.meta.env.VITE_*`; o dashboard lê `process.env.NEXT_PUBLIC_*`. Preencha com o mesmo projeto Firebase nos dois apps. A origem das chaves (console Firebase / Google Cloud) não está no repositório: **a confirmar**.

4. Gere o `dist` de `@gpstracker/types`:

```bash
pnpm build
```

Ou, no pacote:

```bash
cd packages/types && pnpm build
```

5. Suba os apps:

```bash
pnpm dev
```

O gpstracker escuta a porta `3001` (`apps/gpstracker/vite.config.ts`). A porta do dashboard não está configurada no repositório: **a confirmar**.

6. No navegador, permita geolocalização para gravar pontos. Sincronize em `/sync` antes de esperar dados no dashboard.

## Scripts

### Raiz

| Comando | Efeito |
| --- | --- |
| `pnpm install` | instala workspaces |
| `pnpm dev` | `turbo run dev` |
| `pnpm build` | `turbo run build` (`dependsOn: ["^build"]`) |
| `pnpm test` | `turbo run test` |
| `pnpm lint` | `turbo run lint` |
| `pnpm typecheck` | `turbo run typecheck` |
| `pnpm clean` | `turbo run clean` |

O CI (`.github/workflows/ci.yml`) roda `pnpm install --frozen-lockfile` e `pnpm exec turbo run lint typecheck test build`.

### `apps/gpstracker`

```bash
cd apps/gpstracker
pnpm dev
pnpm build
pnpm preview
pnpm test
pnpm test:watch
pnpm test:coverage
pnpm lint
pnpm typecheck
pnpm clean
```

Testes: Vitest, ambiente `jsdom`, setup em `src/tests/setup.ts`. Arquivos `*.test.ts` / `*.test.tsx` ao lado do código. Cobertura v8 em `coverage/`.

Lint: `eslint.config.js` (ESLint 9, `typescript-eslint`, `react-hooks`). `@typescript-eslint/no-unused-vars` está em `warn`.

Typecheck: `tsc --noEmit` com `strict: true`.

### `apps/dashboard`

```bash
cd apps/dashboard
pnpm dev
pnpm build
pnpm start
pnpm lint
pnpm typecheck
pnpm clean
```

Não há script de teste. Lint: `next lint` com `.eslintrc.json` (`next/core-web-vitals`). Typecheck: `tsc --noEmit -p tsconfig.typecheck.json`.

### `packages/types`

```bash
cd packages/types
pnpm build
pnpm typecheck
pnpm clean
```

Depois de alterar `src/index.ts`, rode `pnpm build` nesse pacote (ou `pnpm build` na raiz) para atualizar `dist/`, que é o que os apps importam.

## Convenções observadas

Estas convenções aparecem no código; o repositório não tem guia de estilo separado.

- TypeScript `strict` nos três pacotes.
- Alias `@/` → `src/` no gpstracker (`vite.config.ts` e `tsconfig.json`) e no dashboard (`tsconfig.json`).
- Tipos de domínio vêm de `@gpstracker/types`. Cada app reexporta em `src/types/location.ts`. Não redefinir `LocationRecord` localmente.
- Nome da coleção só via `LOCATIONS_COLLECTION`.
- Textos de UI em português.
- gpstracker: componentes em pasta própria com `index.tsx` + `styles.module.css`; a maioria usa export nomeado (`UpdateButton` usa export default). Contextos em `src/contexts/`. Serviços em `src/services/`.
- dashboard: App Router em `src/app/`; componentes em `src/components/`; páginas e componentes interativos com `'use client'`; estilo com Tailwind e tokens `primary-*` em `tailwind.config.ts`.
- Testes só no gpstracker, com Vitest e Testing Library.
- Variáveis públicas: prefixo `VITE_` no app Vite e `NEXT_PUBLIC_` no Next.js. Não colocar segredo de servidor nesses prefixos (o bundle as expõe).

## Como adicionar um tipo compartilhado

1. Edite `packages/types/src/index.ts`.
2. Se o tipo for contrato entre os apps (campo novo em `LocationRecord`, por exemplo), atualize também:
   - gravação local em `apps/gpstracker/src/services/localDatabase.ts` e `TrackingContext`, se o campo nascer no app;
   - payload em `apps/gpstracker/src/services/syncService.ts`, se o campo for para o Firestore;
   - leitura em `apps/dashboard/src/components/TrackingSessions.tsx`, se o dashboard precisar do campo.
3. Reexporte em `apps/gpstracker/src/types/location.ts` e/ou `apps/dashboard/src/types/location.ts` se os apps forem importar pelo caminho local.
4. Rode `pnpm build` em `packages/types` (ou na raiz).
5. Rode `pnpm typecheck` na raiz.

`LocationData`, `LocationRecord`, `TrackingSession`, `SyncResult` e `LOCATIONS_COLLECTION` já estão no pacote. Um tipo usado por um único app pode ficar no próprio app (`apps/gpstracker/src/types/common.ts` já guarda tipos de contexto).

## Como adicionar uma tela no dashboard

O dashboard hoje tem uma rota: `src/app/page.tsx`.

1. Crie a rota no App Router, por exemplo `src/app/historico/page.tsx`. O repositório não tem outras rotas; o padrão de arquivo segue o Next.js App Router usado em `src/app/page.tsx` e `src/app/layout.tsx`.
2. Se a tela usar estado, Firestore no cliente ou Google Maps, marque o arquivo com `'use client'`, como `page.tsx`.
3. Extraia UI para `src/components/`, no mesmo estilo de `SessionCard.tsx` / `SessionsSummary.tsx` (função exportada, props tipadas, Tailwind).
4. Importe tipos de `@/types/location`.
5. Para ler dados, siga `TrackingSessions.tsx`: `collection(db, LOCATIONS_COLLECTION)` a partir de `@/lib/firebase`.
6. Inclua a tela no layout existente ou acrescente navegação. `Header.tsx` hoje só tem o botão de limpar sessões.
7. Confira `pnpm lint` e `pnpm typecheck` em `apps/dashboard`.
8. Variáveis novas precisam do prefixo `NEXT_PUBLIC_` para uso no cliente, entrada em `.env.example` e, se o Turbo for invalidar cache por elas, em `turbo.json` `globalEnv`. Alterar `.env.example` e `turbo.json` é mudança de configuração; este guia só descreve o que já existe.

Não há pasta `src/pages/` em uso no dashboard, apesar de `tailwind.config.ts` ainda listar `./src/pages/**/*` em `content`.

## Como adicionar uma tela no gpstracker

1. Crie a página em `src/pages/`.
2. Registre a rota em `src/App.tsx` (`/` e `/sync` são as rotas atuais).
3. Se a tela precisar de navegação no topo, o `Header` hoje só navega para essas duas rotas.
4. Estilo: CSS module ao lado do componente.
5. Rode `pnpm lint`, `pnpm typecheck` e `pnpm test` em `apps/gpstracker`.

## Lint, typecheck e testes na raiz

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

`pnpm test` só encontra o script `test` do gpstracker. O dashboard não participa dessa tarefa.

## O que não fazer neste repositório sem confirmação

- Não commitar `.env` / `.env.local`.
- Não tratar `firestore.rules` atuais como regra de produção: o próprio arquivo diz desenvolvimento, e o deploy de produção no workflow falha enquanto `allow read, write: if true` existir.
- Deploy e rollback estão em `.github/`; o plano em `.github/DEPLOYMENT.md` marca o ambiente como preparado e não implantado. Credenciais Vercel/GitHub não estão no repositório: **a confirmar** com quem opera o ambiente.
