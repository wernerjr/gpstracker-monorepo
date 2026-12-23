# Arquitetura

Este documento descreve só o que o código e os arquivos de configuração do repositório mostram. Onde o comportamento não está explícito, o texto marca **a confirmar**.

## Papéis

| Pacote | Nome npm | Função visível no código |
| --- | --- | --- |
| `apps/gpstracker` | `@gpstracker/mobile-app` | PWA que captura GPS, persiste no IndexedDB e sincroniza com o Firestore |
| `apps/dashboard` | `@gpstracker/dashboard` | App Next.js que lê o Firestore, monta sessões e exibe cards, resumo, mapa e CSV |
| `packages/types` | `@gpstracker/types` | Tipos de domínio e o nome da coleção `locations` |

Não há API própria no repositório. A comunicação entre os apps passa pelo Firestore.

## Fluxo de dados de ponta a ponta

### 1. Posição no app

Em `TrackingProvider` (`apps/gpstracker/src/contexts/TrackingContext.tsx`):

1. Na montagem, o contexto chama `navigator.geolocation.getCurrentPosition` e atualiza `currentLocation` e `accuracy` para a UI. Essa leitura inicial **não** grava no banco.
2. Também na montagem, um `useEffect` chama `watchPosition` mesmo sem rastreamento ativo. `handlePositionUpdate` retorna cedo se `isTracking` for falso ou se não houver `trackingGuid`.
3. Ao iniciar o rastreamento, `startTracking` consulta `navigator.permissions.query({ name: 'geolocation' })`. Só segue se o estado for `'granted'`. Caso contrário, mostra o toast `Permissão de GPS negada`. O código **não** chama a API de permissão para solicitar o acesso nesse ponto.
4. Com permissão, gera `trackingGuid` com `uuid` v4, zera velocidades e chama `watchPosition` de novo.
5. Cada atualização converte `position.coords.speed` de m/s para km/h (`* 3.6`). Se `speed` for `null`, usa `0`.
6. A UI (velocidade atual, média, máxima, coordenadas) atualiza em toda leitura.
7. A gravação ocorre se `saveInterval === 0` ou se já passou `saveInterval * 1000` ms desde `lastSaveTime`. O estado inicial de `saveInterval` é `0` (opção **Tempo Real** em `SaveIntervalControl`).
8. O ponto vai para o Dexie via `db.addLocation`, com `guid` da sessão. `trackingId` **não** é preenchido nesse caminho.

`stopTracking` limpa o watch, zera `isTracking` e `trackingGuid`. Não grava um documento de sessão; a sessão existe só como conjunto de pontos com o mesmo `guid`.

### 2. Persistência local

`apps/gpstracker/src/services/localDatabase.ts`:

- banco Dexie `LocationDatabase`;
- tabela `locations` com schema `++id, guid, timestamp, synced`;
- `addLocation` grava o registro com `synced: 0`;
- depois de gravar, `TrackingContext` chama `updateUnsyncedCount()` e `emitNewLocationRecord()`.

O evento `newLocationRecord` (`src/utils/events.ts`) faz `useSyncManagement` recarregar a primeira página de pendentes, se o hook estiver montado.

### 3. Sincronização

A tela `/sync` usa `useSyncManagement`, que chama `syncLocations()` em `src/services/syncService.ts` (não usa `SyncContext.syncData` na página).

`syncLocations`:

1. Se `navigator.onLine` for falso, retorna `{ success: false, syncedCount: 0, error: 'Sem conexão com internet' }`.
2. Lê todos os registros com `synced === 0` (`db.getAllUnsynced`).
3. Envia em lotes de `BATCH_SIZE` (500), definido em `src/constants/index.ts`.
4. Cada documento novo usa `doc(collection(firestore, LOCATIONS_COLLECTION))` — ID gerado pelo Firestore.
5. Campos gravados: `guid`, `trackingId` (`record.trackingId || null`), `latitude`, `longitude`, `accuracy`, `speed`, `timestamp`. Os campos locais `id` e `synced` **não** vão para o Firestore.
6. Depois de cada `batch.commit()`, marca os IDs locais com `synced: 1`.
7. Em sucesso, `useSyncManagement` grava `localStorage.lastSyncTime`. Nenhum outro arquivo lê essa chave.

`SyncContext.syncData` existe e é coberto por teste, mas a `SyncPage` não o chama.

### 4. Leitura no dashboard

`TrackingSessions` (`apps/dashboard/src/components/TrackingSessions.tsx`):

1. `getDocs(query(collection(db, LOCATIONS_COLLECTION), orderBy('timestamp', 'desc')))`.
2. Não há listener em tempo real (`onSnapshot` não aparece no código).
3. Cada documento vira `LocationRecord`; `trackingId` ausente vira `null`.
4. Agrupa por `location.trackingId || location.guid`.
5. Ordena os pontos da sessão por `timestamp` crescente.
6. Calcula distância haversine acumulada (raio `6371e3` metros), `maxSpeed`, `averageSpeed`, `startTime` e `endTime`.
7. Ordena as sessões por `startTime` decrescente.

A página remonta `TrackingSessions` quando `refreshKey` muda. `page.tsx` incrementa essa chave em `handleDataChange`, passado ao `Header`. O botão do header chama `POST /api/clean-sessions`. Não existe rota `src/app/api/` no dashboard.

### 5. Exibição

- `SessionsSummary`: quantidade de sessões, distância total, tempo total, velocidade máxima. Só renderiza se não estiver carregando e houver sessões.
- `SessionCard`: data de início, duração, velocidades, distância e selo de intensidade (`Leve` se `maxSpeed <= 20`, `Moderada` se `<= 60`, senão `Rápida`). Clique abre `MapModal`.
- `MapModal` + `MapComponent`: mapa Google, polilinhas coloridas pela velocidade do ponto de origem do segmento, marcadores de início e fim, lista de pontos no desktop (`window.innerWidth < 768` esconde o painel).
- **Exportar CSV**: `sessionsToCsv` gera uma linha por sessão (não por ponto), com BOM UTF-8, e baixa `sessoes-YYYY-MM-DD-HHmm.csv`.

## Modelo de dados

### Tipos em `@gpstracker/types`

```ts
interface LocationData {
  latitude: number;
  longitude: number;
  speed: number;
  timestamp: number;
}

interface LocationRecord extends LocationData {
  id?: number;
  guid: string;
  trackingId?: string | null;
  accuracy: number;
  synced?: number;
}

interface TrackingSession {
  locations: LocationRecord[];
  startTime: number;
  endTime: number;
  distance: number;
  maxSpeed: number;
  averageSpeed: number;
}

interface SyncResult {
  success: boolean;
  syncedCount: number;
  error?: string;
}

const LOCATIONS_COLLECTION = 'locations';
```

Unidades implícitas no código de uso (não há comentário nos tipos):

- `speed`: km/h no app, após `* 3.6`; o dashboard formata como `km/h`;
- `timestamp`: epoch em ms (`position.timestamp` / `Date`);
- `accuracy`: metros (`coords.accuracy`);
- `distance` da sessão: metros (haversine); o CSV divide por 1000;
- `synced`: `0` pendente, `1` sincronizado, no Dexie.

### IndexedDB (`LocationDatabase` / tabela `locations`)

| Campo | Origem |
| --- | --- |
| `id` | autoincremento Dexie (`++id`) |
| `guid` | UUID da sessão, gerado em `startTracking` |
| `trackingId` | opcional no tipo; o fluxo de rastreamento não preenche |
| `latitude`, `longitude`, `accuracy` | Geolocation API |
| `speed` | km/h |
| `timestamp` | `position.timestamp` |
| `synced` | `0` na inserção, `1` após upload do lote |

Índices declarados: `guid`, `timestamp`, `synced`.

### Firestore (coleção `locations`)

Não há schema Firestore no repositório além de `apps/gpstracker/firestore.rules` e dos campos escritos em `syncService.ts`.

Documento gravado pelo app:

| Campo | Valor |
| --- | --- |
| ID do documento | gerado pelo Firestore |
| `guid` | UUID da sessão |
| `trackingId` | `null` no fluxo atual |
| `latitude` | número |
| `longitude` | número |
| `accuracy` | número |
| `speed` | número (km/h) |
| `timestamp` | número (epoch ms) |

Não existe coleção de sessões. `TrackingSession` é derivado no dashboard.

Não há regras de índice composto no repositório. A consulta `orderBy('timestamp', 'desc')` em um único campo costuma usar o índice automático do Firestore; se o projeto exige índice extra: **a confirmar**.

### Regras Firestore

```text
allow read, write: if true;  // Apenas para desenvolvimento
```

O workflow `deploy.yml` bloqueia deploy de produção enquanto essa regra permissiva existir.

## Quem consome `@gpstracker/types`

| Consumidor | O que importa | Para quê |
| --- | --- | --- |
| `apps/gpstracker/src/types/location.ts` | `LOCATIONS_COLLECTION`, `LocationData`, `LocationRecord`, `SyncResult`, `TrackingSession` | reexport para o app |
| `apps/gpstracker/src/types/common.ts` | reexporta `LocationData`, `LocationRecord`, `SyncResult` | tipos de contexto locais |
| `apps/gpstracker/src/services/localDatabase.ts` | `LocationRecord` | schema Dexie |
| `apps/gpstracker/src/services/syncService.ts` | `LOCATIONS_COLLECTION`, `LocationRecord`, `SyncResult` | upload |
| `apps/dashboard/src/types/location.ts` | `LOCATIONS_COLLECTION`, `LocationRecord`, `TrackingSession` | leitura e UI |

O dashboard **não** importa `LocationData` nem `SyncResult`. O gpstracker reexporta `TrackingSession`, mas nenhum arquivo de `src/` além de `types/location.ts` o utiliza.

Os `tsconfig` dos dois apps declaram `references` para `../../packages/types`. O `package.json` de tipos aponta `main`/`types`/`exports` para `dist/`.

## Decisões visíveis no código

- Persistência offline no cliente: Dexie no gpstracker; Firestore com `enableIndexedDbPersistence` no gpstracker. O dashboard chama `getFirestore` sem persistência explícita.
- Sincronização manual: o usuário dispara o upload em `/sync`. Não há sync automático ao voltar online; `App.tsx` só mostra o banner `Você está offline. Usando versão em cache.`
- Sessão = `guid` compartilhado pelos pontos. Não há documento de sessão nem horário de término gravado à parte.
- Dashboard agrupa por `trackingId || guid`. Como o app não grava `trackingId`, o agrupamento efetivo no fluxo atual é por `guid`.
- IDs Firestore são novos a cada sync. Reenviar o mesmo ponto local geraria outro documento; o código marca `synced: 1` após o lote para evitar reenvio.
- Tipos compartilhados evitam duplicar o contrato de `LocationRecord` e o nome da coleção.
- UI do gpstracker em português; dashboard também (`Sessões de Rastreamento`, `Exportar CSV`, formatos `pt-BR`).
- PWA: `vite-plugin-pwa` no `vite.config.ts` do gpstracker; `index.tsx` também registra `/service-worker.js`. O dashboard registra `/service-worker.js` em `layout.tsx`; esse worker só chama `skipWaiting` e `clients.claim`.

## Limitações conhecidas

- Sem autenticação nos dois apps.
- Regras Firestore abertas.
- Dashboard busca todos os documentos da coleção de uma vez (`getDocs` sem `limit`).
- Dashboard não atualiza sozinho quando novos pontos chegam ao Firestore.
- `trackingId` existe no modelo e na UI de agrupamento, sem tela no app para preenchê-lo.
- Geolocalização exige contexto seguro (HTTPS ou localhost) no navegador; o repositório não documenta isso além do uso da API.
- `firestore.rules` está no app mobile; não há script no repositório para publicá-las.
- Como publicar as regras e criar o projeto Firebase: **a confirmar**.

## Observações

Inconsistências e trechos mortos encontrados na leitura. Nada disso foi corrigido.

1. **READMEs antigos dos apps** descreviam Create React App, Jest, React 18, `npm start` e caminhos fora deste monorepo. O código atual é Vite + Vitest no gpstracker e Next.js 15 + React 19 no dashboard.
2. **`.gitignore` da raiz ignora `docs/`** (`# Workspace artifacts`). Os arquivos em `docs/` podem não entrar no controle de versão sem ajuste desse ignore.
3. **`Header` do dashboard** chama `POST /api/clean-sessions`, rota inexistente. Importa `collection`, `query`, `orderBy`, `getDocs`, `deleteDoc`, `doc`, `db` e `LocationRecord` sem usá-los.
4. **`TrackingSessionsWrapper.tsx` e `LocationCard.tsx` do dashboard** não são importados por nenhum outro arquivo de `src/`.
5. **Porta do dashboard** não está em `package.json` nem em `next.config.js`. O README antigo citava `localhost:3000` e um script `dev:clean` que não existe.
6. **`GPS_CONFIG.SAVE_INTERVAL` (5000) e `ACCURACY_THRESHOLDS`** estão definidos e não são lidos. `LocationCard` e `SyncRecord` repetem os limiares `10` e `30` no próprio componente. O intervalo inicial de gravação é `0`, não `SAVE_INTERVAL`.
7. **`watchPosition` duplicado**: um watch na montagem do `TrackingProvider` e outro em `startTracking`. `startTracking` não limpa o watch anterior. As opções do watch de `startTracking` usam `maximumAge: 4000`; o watch da montagem usa `GPS_CONFIG.MAX_AGE` (`0`).
8. **Permissão de GPS**: `startTracking` só aceita estado `'granted'`. Estado `'prompt'` cai no toast de permissão negada. Não há pedido explícito de permissão nesse fluxo.
9. **`SyncContext.unsyncedCount` começa em `0`** e o contexto não carrega a contagem na montagem. O badge do header só atualiza depois de `updateUnsyncedCount` (gravação, sync ou exclusão).
10. **`SyncPage` passa `unsyncedCount={unsyncedRecords.length}`** ao `SyncHeader`. A lista é paginada (20). Os botões Sincronizar / Excluir Todos ficam desabilitados quando a página visível está vazia, mesmo que `getAllUnsynced` ainda tenha registros — o efeito prático com mais de 20 pendentes e só a primeira página carregada: **a confirmar** na UI, mas o valor passado é o tamanho da lista carregada, não o total.
11. **`handleScroll` em `useSyncManagement`** não é retornado nem ligado à `SyncPage`. A página usa o botão `loadMoreRecords`.
12. **`db.getUnsyncedCount`** existe e não é chamado fora da própria definição.
13. **Toasts duplicados na sync**: `useSyncManagement.handleSync` já chama `showToast`; `SyncPage.handleSyncWithToast` mostra outro toast local.
14. **Exclusão “todos” na `SyncPage`**: `handleDeleteAllWithToast` usa `unsyncedRecords.length` (página carregada) na mensagem, enquanto `handleDeleteUnsynced` apaga `db.getAllUnsynced()`.
15. **Cálculo de sessão no dashboard**: o laço começa em `i = 1`, então `maxSpeed` e a soma de velocidades ignoram o primeiro ponto; `averageSpeed` divide por `sortedLocations.length` (inclui o ponto ignorado). Sessão com um único ponto fica com `maxSpeed = 0` e `averageSpeed = 0`.
16. **`SessionCard` usa `key={session.startTime}`**. Duas sessões com o mesmo `startTime` colidiriam.
17. **`MapComponent`**: `polylineOptions` é calculado e não usado. `Math.max(...locations.map(...))` com lista vazia resulta em `-Infinity`.
18. **Service worker do gpstracker**: `public/service-worker.js` pré-cacheia `/offline.html`, `/static/js/main.js` e `/static/css/main.css`. `offline.html` não existe em `public/`. Os caminhos `/static/...` não correspondem à saída do Vite (`dist`). Ao mesmo tempo, `vite-plugin-pwa` está ativo com `injectRegister: 'script'`, e `index.tsx` registra `/service-worker.js`. Qual worker prevalece em produção: **a confirmar**.
19. **`public/manifest.json` do gpstracker** difere do `manifest` em `vite.config.ts` (nome, ícones, `start_url`, `background_color`).
20. **`styled-components` e `@types/styled-components`** estão no `package.json` do gpstracker e não há import em `src/`.
21. **`components/Button`** do gpstracker não é importado por outros arquivos. `Header` importa `UpdateButton` e não o renderiza (`UpdateButton` é usado em `Tracker`). `SyncPage` importa `FaSync` e `FaTrash` sem uso. `SyncRecord` importa `AdjustmentsHorizontalIcon` sem uso.
22. **Tipos duplicados no gpstracker**: `TrackingContextData` em `TrackingContext.tsx` inclui `saveInterval` / `setSaveInterval`; a interface homônima em `types/common.ts` não inclui e não é a usada pelo contexto. `SyncManagementReturn` existe em `types/common.ts` e de novo em `useSyncManagement.ts`.
23. **`layout.tsx` do dashboard** registra o service worker no corpo do Server Component, com `typeof window !== 'undefined'`. Em renderização no servidor esse bloco não roda; no cliente, o registro no render é incomum. Efeito em hidratação: **a confirmar**.
24. **`enableIndexedDbPersistence`** é a API usada em `apps/gpstracker/src/services/firebase.ts`. Compatibilidade com Firebase 11 instalado: o código chama e só registra erro no `catch`.
25. **`packages/types/tsconfig.tsbuildinfo`** está presente no diretório do pacote. O script `build` apaga esse arquivo antes do `tsc`.
26. **Tarefa `dev` do Turbo** não depende de `^build`, enquanto `@gpstracker/types` só resolve via `dist`.
27. **CI** injeta apenas as duas variáveis `*_FIREBASE_PROJECT_ID`. O gpstracker falha o import de `firebase.ts` sem `VITE_FIREBASE_PROJECT_ID`; o dashboard não tem guarda equivalente.
28. **`.github/DEPLOYMENT.md`** declara status “prepared, not deployed” e nomes de projeto Vercel “to be created by owner”. Não há evidência no repositório de que o deploy já ocorreu.
29. **`useSyncManagement.loadUnsyncedRecords`** omite `isLoading` das dependências do `useCallback`; o README antigo não é a fonte, o código atual é.
30. **Velocidade no CSV** usa duas casas; a UI usa `formatSpeed` com uma casa (`toFixed(1)`).
