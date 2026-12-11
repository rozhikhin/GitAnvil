# Архитектурный аудит проекта GitAnvil (`v0.4.0`)

**Роль:** Архитектор ПО  
**Объект исследования:** Репозиторий `GitAnvil` (ветка `main`, версия `0.4.0`)  
**Фокус аудита:** Архитектура приложения, организация кода, организация данных и потоков состояния, практика Spec-Driven Development (SDD) и инструментарий OpenSpec.

---

## 1. Резюме и интегральная оценка (Executive Summary)

**GitAnvil** представляет собой зрелый с инженерной точки зрения кроссплатформенный (Linux / Windows) десктопный Git-клиент на стеке **Electron 36 + React 19 + TypeScript 5.8 + Tailwind CSS 4 + Zustand 5**, спроектированный вокруг **Domain-Driven Design (DDD)**, **Гексагональной архитектуры (Ports & Adapters)**, **TDD** и **Spec-Driven Development (OpenSpec)**.

### Количественный профиль кодовой базы и верификации

| Метрика / Слой                                      | Объём                               | Статус / Характеристика                                                                                    |
| :-------------------------------------------------- | :---------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| `src/shared` (Shared Kernel + IPC Contracts)        | 5 файлов / 1 082 строки             | Чистый слой (`Result<T, E>`, `AppError`, Zod-схемы)                                                        |
| `src/core` (DDD Domain + Application Use Cases)     | 47 файлов / 3 616 строк             | 4 Bounded Contexts (`repository`, `history`, `changes`, `branches`), 0 зависимостей от Node/Electron/React |
| `src/infrastructure` (Git CLI, Persistence, Demo)   | 15 файлов / 4 986 строк             | `GitCliAdapter` + 10 парсеров, `JsonWorkspaceStore`, `DemoRepositoryAdapter`                               |
| `src/main` + `src/preload` (Electron Main & Bridge) | 4 файла / 1 591 строка              | Composition Root, Zod IPC handlers, sandboxed `contextBridge`                                              |
| `src/renderer` (React Workbench UI & State)         | 30 файлов / 10 303 строки           | IDE-подобный интерфейс, виртуализация коммитов (`@tanstack/react-virtual`)                                 |
| Автотесты (`tests/unit` + `tests/integration`)      | 60 файлов / 11 186 строк            | **59/59 test suites (226/226 тестов) проходят**, включая интеграционные тесты с реальным `git`             |
| Спецификации OpenSpec (`openspec/`)                 | 11 канонических + 15 архивных дельт | Все Фазы 1–4 задокументированы и проходят `openspec:validate`                                              |
| Контроль форматирования (`npm run format:check`)    | Prettier                            | **Выявлено расхождение в 7 файлах** (проверка не включена в `verify` и CI)                                 |

### Интегральная оценка по направлениям

| Направление оценки                                  |    Оценка    | Краткий вердикт                                                                                                                                                                                                                        |
| :-------------------------------------------------- | :----------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Архитектура приложения (Hexagonal + Electron)**   | **8.5 / 10** | Отличное разделение `core` / `infrastructure` / `renderer` и строгий sandbox IPC, но `GitRepositoryPort` превратился в монолитный God Port, связывающий все Bounded Contexts.                                                          |
| **SDD и практика OpenSpec**                         | **8.0 / 10** | Высокая дисциплина ведения изменений (`001`–`015`), но валидатор проверяет файлы поверхностно, есть утечка деталей реализации в `spec.md` и точечный дрейф между спеками и кодом.                                                      |
| **Организация кода и модульность**                  | **7.5 / 10** | Чёткая структура каталогов и чистые парсеры, но быстрый рост функциональности породил крупные монолитные модули (`useWorkspaceStore.ts` — 2 165 строк, адаптеры по ~1 450 строк) и единый UI-бандл 1.27 МБ.                            |
| **Организация данных, состояния и персистентности** | **7.5 / 10** | Удачная модель `Result` и изоляция табов, но присутствуют нарушение CQS, сброс активного фильтра при мутациях, шторм из 9–29 вызовов `git` на снимок, неатомарная запись JSON и подписка `<App />` на весь стор без селекторов.        |
| **Безопасность и надёжность исполнения**            | **8.5 / 10** | `execFile`/`spawn` с `shell: false`, `sandbox: true`, CSP и проверка выхода путей за корень репозитория; требуют доработки защита от позиционной option-инъекции в отдельных read-методах Git и сужение `file://` в `will-navigate`.   |
| **Итоговая оценка архитектуры**                     | **8.0 / 10** | **Крепкий архитектурный фундамент выше среднего уровня**, но статус production-hardened преждевременен до устранения P0-рисков и добавления сквозной Electron-проверки. Оценки экспертные, а не вывод из одной автоматической метрики. |

---

## 2. Что сделано образцово (Архитектурные сильные стороны)

1. **Истинная чистота предметного ядра (`src/core`)**: доменные сервисы ([DagLayoutService.ts](src/core/history/domain/services/DagLayoutService.ts), [ConflictParserService.ts](src/core/changes/domain/services/ConflictParserService.ts), [PatchBuilderService.ts](src/core/changes/domain/services/PatchBuilderService.ts), [InteractiveRebaseService.ts](src/core/branches/domain/services/InteractiveRebaseService.ts), [WorkspaceTabManager.ts](src/core/repository/domain/services/WorkspaceTabManager.ts)) и агрегат [ChangelistManager.ts](src/core/changes/domain/aggregates/ChangelistManager.ts) полностью изолированы от Node.js, Electron и React, детерминированы и тестируются за миллисекунды.
2. **Масштабируемый инкрементальный алгоритм укладки графа коммитов**: `DagLayoutService.computePage` использует O(1) индексацию линий (`expectedHashToLanes`) и сериализуемый курсор `DagLayoutCursor`, обеспечивая бесшовную пагинацию на истории в 100 000+ коммитов без пересчёта всего DAG.
3. **Безопасная межпроцессная граница Electron**: оба окна (`mainWindow` и `settingsWindow`) запускаются с `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` ([src/main/index.ts](src/main/index.ts#L71-L76)), минимальным мостом [src/preload/index.ts](src/preload/index.ts), CSP в [index.html](src/renderer/index.html#L6-L9), обязательной runtime-валидацией входных DTO через Zod (`withValidatedInput` в [registerHandlers.ts](src/main/ipc/registerHandlers.ts#L54-L69)) и явной монадой `Result<T, AppError>` вместо неконтролируемых исключений.
4. **Безопасная кроссплатформенная работа с Git CLI**: принудительные `shell: false`, `GIT_TERMINAL_PROMPT=0`, `LC_ALL=C`, UTF-8 флаги, передача патчей `git apply` через `stdin`, неинтерактивный `rebase -i` через файловые Node-скрипты (`ELECTRON_RUN_AS_NODE=1`) без интерполяции пользовательских сообщений в shell ([GitCliAdapter.ts](src/infrastructure/git/GitCliAdapter.ts#L631-L711)).
5. **Двухрежимность (`DemoRepositoryAdapter` + `GitCliAdapter`)**: встроенный `demo://gitanvil` позволяет мгновенно демонстрировать и тестировать все сценарии UI без локального репозитория.

---

## 3. Глубокий анализ SDD и OpenSpec

Проект демонстрирует редкую для индустрии дисциплину Spec-Driven Development: все 15 крупных инкрементов от `001-walking-skeleton` до `015-settings-window-font-and-pane-sizing` проведены через единый жизненный цикл (`proposal.md` -> `design.md` -> `tasks.md` -> delta `specs/` -> TDD -> слияние в канонические `openspec/specs/` -> архивация).

Тем не менее аудит выявил **четыре системных ограничения текущей реализации SDD/OpenSpec**:

### [SDD-1] Поверхностная валидация спецификаций в `scripts/validate-openspec.mjs`

Валидатор [validate-openspec.mjs](scripts/validate-openspec.mjs#L23-L35) проверяет регулярные выражения `(SHALL|MUST)`, `#### Scenario:` и `**GIVEN**` / `**WHEN**` / `**THEN**` **на уровне всего текста файла целиком**, а не каждого отдельного блока `### Requirement:`:

- Если в файле из 10 требований 9 требований вообще не содержат `SHALL`/`MUST` или не имеют ни одного `#### Scenario:`, валидатор успешно пропустит файл, пока хотя бы одно требование валидно.
- Содержимое `.openspec.yaml` не парсится и не валидируется (проверяется только физическое наличие файла; не проверяются `status: archived` для архива vs активных изменений, схема и соответствие имени папки полю `change`).
- **Отсутствует проверка синхронизации дельт с каноническими спецификациями**: слияние `ADDED` / `MODIFIED` / `REMOVED` из `openspec/changes/<id>/specs/` в `openspec/specs/<capability>/spec.md` выполняется вручную. Скрипт не проверяет, что все `ADDED` и `MODIFIED` заголовки требований из архивированных изменений действительно присутствуют в канонических `spec.md`, а `REMOVED` — удалены.

### [SDD-2] Выявленный дрейф между спецификациями, документацией и реализацией (Spec-to-Code & Doc Drift)

Несмотря на зелёный `openspec:validate`, в репозитории уже накопились расхождения между спецификациями и фактическим поведением кода:

1. **Расхождение инварианта распределения файлов по Changelists**:
   - В канонической спецификации [commit-changelists/spec.md](openspec/specs/commit-changelists/spec.md#L9-L14) указано: _«WHEN the workspace snapshot is computed THEN unassigned files are placed into `Default Changelist`»_.
   - В реальном агрегате [ChangelistManager.ts](src/core/changes/domain/aggregates/ChangelistManager.ts#L118-L128) новые файлы помещаются в **активный** список (`this.activeId`), который может быть пользовательским (через `setActiveChangelist`), и лишь при его отсутствии — в `Default Changelist`. При этом сама операция смены активного changelist (`changelist:setActive`) в `commit-changelists/spec.md` вообще не специфицирована.
2. **Неполнота спецификации построчного стейджинга в `DiffViewer`**:
   - Спецификация [diff-viewer/spec.md](openspec/specs/diff-viewer/spec.md#L15-L24) и [L51-L59](openspec/specs/diff-viewer/spec.md#L51-L59) декларирует переключение `Side-by-Side` / `Unified` и выбор отдельных изменённых строк (`Stage Selected` / `Revert Selected`).
   - Фактически в [DiffViewer.tsx](src/renderer/features/diff/DiffViewer.tsx#L356-L377) чекбоксы выбора строк отрендерены **только в `Unified` режиме**, а в режиме `Side-by-Side` (который является режимом по умолчанию для `CommitPanel` в [useWorkspaceStore.ts](src/renderer/state/useWorkspaceStore.ts#L91)) выбор строк недоступен.
3. **Устаревание корневых проектных документов относительно канонических спек**:
   - Раздел _Bounded Contexts & Ubiquitous Language_ в [openspec/project.md](openspec/project.md#L28-L33) и описание возможностей в [README.md](README.md#L7-L30) остались на уровне Фазы 1 (_Walking Skeleton_), не отражая ни одного агрегата/сервиса Фаз 2–4 (`ConflictParserService`, `PatchBuilderService`, `InteractiveRebaseService`, `WorkspaceTabManager`, `SubmoduleInfo`, `WorktreeInfo`).
   - В [ADR-005](docs/adr/ADR-005-workbench-ui-design-system.md) решения из изменения `015` (от `2026-12-10`) вписаны прямо в исходный текст ADR со статусом `Accepted (2026-12-09)` без явной истории изменения. Обновлять ADR допустимо, но для прослеживаемости лучше добавить `Amended by 015` / дату пересмотра либо новый superseding ADR, если изменился сам trade-off.

### [SDD-3] Утечка деталей реализации в поведенческие спецификации (White-Box Over-Specification)

Канонические файлы `openspec/specs/*/spec.md` регулярно фиксируют внутренние механизмы реализации вместо наблюдаемого поведения системы и доменных контрактов:

- имена CSS-переменных (`--ui-font-size`, `--ui-font-scale` в [repository-workspace/spec.md](openspec/specs/repository-workspace/spec.md#L89)),
- конкретные UI-библиотеки и внутренние хуки (`@tanstack/react-virtual`, `useWorkspaceStore` в [git-log-graph/spec.md](openspec/specs/git-log-graph/spec.md#L67)),
- внутренние методы DI-контейнера (`createAppContainer.getInitialState()` в [multi-tab-repositories/spec.md](openspec/specs/multi-tab-repositories/spec.md#L42)).

Такая связность превращает спецификации из **поведенческого контракта (What)** в **описание кода (How)**: любой внутренний рефакторинг стора или стилей без изменения пользовательского и доменного поведения потребует переписывания канонических спецификаций.

### [SDD-4] Отсутствие формальной трассируемости «Спецификация -> Тест»

У требований и сценариев нет стабильных идентификаторов (например, `REQ-HIST-005` / `SCEN-HIST-005.1`), а в тестах `tests/**` отсутствуют структурированные ссылки на сценарии OpenSpec. При модификации сценария невозможно автоматически проверить, какой тест его верифицирует и не остался ли сценарий без тестового покрытия.

### Предложения по развитию SDD и OpenSpec

Современная официальная методология OpenSpec прямо определяет spec как **behavior contract, а не implementation plan** и рекомендует держать внутренние классы, библиотеки и детали исполнения в `design.md` / `tasks.md` ([OpenSpec Concepts](https://openspec.dev/docs/concepts)). Архивирование должно применять дельты к каноническим specs, а verification — сопоставлять реализацию с requirements и scenarios ([OpenSpec Workflows](https://openspec.dev/docs/workflows)).

1. **Использовать официальный OpenSpec CLI как базовый валидатор, жёстко закрепив (pinned) точную версию инструмента в `devDependencies`**: исключить плавающие версии и вызовы вида `npx ...@latest` в CI, чтобы внешний релиз CLI не нарушал инвариант всегда зелёного `npm run verify` на `main`. Сначала следует проверить совместимость существующих 11 канонических specs с выбранной версией CLI, затем включить strict validation в `npm run verify` и CI. При этом **исторический архив `openspec/changes/archive/` (`001`–`015`) должен оставаться иммутабельным**: если strict-правила конкретной версии официального CLI разойдутся с историческими дельтами (например, из-за принятого в проекте шаблона `- **GIVEN** / **WHEN** / **THEN**` или новых обязательных секций), переписывать задним числом закрытые архивные папки не следует — новые строгие требования (`## Purpose` и strict CLI) применяются к каноническим `openspec/specs/*` и новым изменениям (`016+`). Собственный скрипт разумно оставить только как лёгкую надстройку для проектных правил GitAnvil, покрытую позитивными и негативными тестами. Если же команда сознательно сохраняет собственный парсер, он должен:
   - разбивать документ по заголовкам `## ` / `### Requirement:` и проверять наличие RFC 2119 (`SHALL` / `MUST`) и минимум одного полного блока `#### Scenario:` (`GIVEN` + `WHEN` + `THEN`) **внутри каждого отдельного требования**;
   - проверять `## Purpose`, который сейчас отсутствует во всех 11 канонических specs;
   - валидировать схему `.openspec.yaml` (включая инвариант `status: archived` в `openspec/changes/archive/*` и запрет `archived` в активных `openspec/changes/*`);
   - проверять целостность архивации: применимость `ADDED` / `MODIFIED` / `REMOVED` и итоговое соответствие канонического spec дельтам с учётом последующих изменений.
2. **Автоматизировать архивацию штатным механизмом OpenSpec**, а не поддерживать бесконечно собственный аналог: CLI должен применять дельты, проверять результат и переносить change в archive. Ручное редактирование канонического spec допустимо только как разрешённый конфликт с последующей проверкой.
3. **Ввести стабильные ID и выборочную трассируемость в тестах**: например, `REQ-LOG-006` и ссылку в имени/аннотации теста. Не нужно механически тегировать каждый маленький unit-test; обязательными должны быть acceptance-тесты для каждого observable scenario и негативные сценарии. Отчёт должен показывать сценарии без automated или явно задокументированной ручной проверки.
4. **Развести ответственность `spec.md` и `design.md`**: удерживать `openspec/specs/*/spec.md` в терминах Ubiquitous Language и наблюдаемых контрактов, перенося имена приватных классов, CSS-переменных и сторонних UI-пакетов в `design.md` и ADR. Доменные контракты вроде `RepoPath` допустимы там, где сами являются публичной предметной семантикой.
5. **Перед архивацией выполнять implementation verification**: completeness (tasks и scenarios), correctness (реальное поведение и edge cases), coherence (design/ADR против кода). Это позволит выявлять уже найденные рассинхронизации Changelist и DiffViewer до закрытия change.

---

## 4. Архитектура приложения и межслойные границы

```mermaid
flowchart LR
    subgraph Core["src/core (Текущая связность через God Port)"]
        Repo["repository\n(GitRepositoryPort — 36 методов)"]
        Hist["history"]
        Chg["changes"]
        Br["branches"]
        Repo -->|импортирует сущности| Hist
        Repo -->|импортирует сущности| Chg
        Repo -->|импортирует сущности| Br
        Hist -->|импортирует GitRepositoryPort| Repo
        Chg -->|импортирует GitRepositoryPort| Repo
        Br -->|импортирует GitRepositoryPort| Repo
    end
```

### [ARCH-1] Монолитный «God Port» `GitRepositoryPort` и циклическая связность Bounded Contexts

Файл [GitRepositoryPort.ts](src/core/repository/domain/ports/GitRepositoryPort.ts) насчитывает **292 строки и 36 методов**, охватывая все операции приложения.

- **Следствие для DDD**: контекст `repository` импортирует доменные сущности из `branches`, `changes` и `history` ([строки 1–17](src/core/repository/domain/ports/GitRepositoryPort.ts#L1-L17)), а все use cases из `branches`, `changes` и `history` импортируют `GitRepositoryPort` обратно из `repository`. Между всеми четырьмя Bounded Contexts образовались **двунаправленные циклические зависимости**.
- **Следствие для ISP и тестирования**: любой use case (даже узкий [GetFileBlameUseCase](src/core/history/application/GetFileBlameUseCase.ts), которому нужен ровно 1 метод) зависит от интерфейса из 36 методов, а адаптеры [GitCliAdapter.ts](src/infrastructure/git/GitCliAdapter.ts) (1 449 строк), [DemoRepositoryAdapter.ts](src/infrastructure/fixtures/DemoRepositoryAdapter.ts) (1 474 строки) и прокси `RoutingGitRepositoryAdapter` в [container.ts](src/main/container.ts#L149-L397) вынуждены дублировать все 36 сигнатур.
- **Рекомендация**: разделить `GitRepositoryPort` по принципу Interface Segregation (ISP) внутри соответствующих Bounded Contexts:
  - `repository`: `RepositoryMetadataPort`, `SubmodulePort`, `WorktreePort`;
  - `history`: `CommitHistoryPort` (`getCommitLog`, `getCommitDetails`, `getFileHistory`, `getFileBlame`);
  - `changes`: `WorkingTreePort` (`getWorkingTreeChanges`, `getFileDiff`, `commitChanges`, `applyPatch`), `ConflictResolutionPort`;
  - `branches`: `BranchManagementPort`, `BranchIntegrationPort`, `RemoteSyncPort`, `ShelfPort`.
    Узкие порты следует внедрять непосредственно в соответствующие use cases, а субадаптеры собирать в Composition Root. Существующий фасад можно временно сохранить как anti-corruption layer на время миграции, но не заменять явный контракт динамическим `Proxy`: это скроет зависимости и ухудшит диагностируемость.

### [ARCH-2] Пробелы в автоматическом контроле архитектурных границ (ESLint & TypeScript)

1. **Расхождение `docs/ARCHITECTURE.md` и `eslint.config.mjs`**: таблица в [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#L52-L59) утверждает, что для `src/infrastructure/**`, `src/main/**` и `src/preload/**` запреты импортов контролируются ESLint. Однако в [eslint.config.mjs](eslint.config.mjs#L83-L87) для всех трёх слоёв задано только `globals: globals.node` **без единого правила `no-restricted-imports`**:
   - ничто не мешает `src/infrastructure/**` импортировать `electron`, `react` или `@main/*`;
   - ничто не мешает `src/preload/**` импортировать `node:fs` или `@core/*` (что сломает Electron `sandbox: true` в рантайме);
   - в `src/shared/**` ([строки 36–53](eslint.config.mjs#L36-L53)) заблокированы алиасы `@core/*`, но не заблокированы относительные пути `../core/*`.
2. **Утечка типов Node.js в `src/core` и `src/shared`**: [tsconfig.node.json](tsconfig.node.json#L7) включает `"types": ["node", "vitest/globals"]` одновременно для `main`, `infrastructure`, `core` и `shared`. В результате глобальные идентификаторы Node (`Buffer`, `process`, `__dirname`) доступны в `src/core` без ошибок компиляции. Кроме того, каталог `tests/unit/release/**/*` не включён ни в `tsconfig.node.json`, ни в `tsconfig.web.json`, выпадая из `npm run typecheck`.

- **Рекомендация**: добавить `no-restricted-imports` для `infrastructure`, `main` и `preload` в `eslint.config.mjs` (а для `preload` убрать `globals.node`); выделить отдельный `tsconfig.core.json` с `"types": []` и `"lib": ["ES2023"]` через TypeScript Project References; включить `tests/unit/release/**/*` в `tsconfig.node.json`.

### [ARCH-3] Шторм подпроцессов Git и отсутствие координации блокировок `.git/index.lock`

Один вызов `GetWorkspaceSnapshotUseCase.execute` ([GetWorkspaceSnapshotUseCase.ts](src/core/repository/application/GetWorkspaceSnapshotUseCase.ts#L54-L76)) порождает **от 9 до 29 процессов ОС `git`**:

1. `isValidRepository` -> `git rev-parse --is-inside-work-tree` (1 процесс).
2. Параллельный `Promise.all`:
   - `getRepositoryInfo` -> `git status --porcelain=v2 --branch -z` + `git rev-parse --git-path ...` + `git remote` (3 процесса).
   - `getWorkingTreeChanges` -> **повторно запускает тот же самый** `git status --porcelain=v2 --branch -z` (1 дублирующий процесс).
   - `getBranches` -> `git for-each-ref` (1 процесс).
   - `getTags` -> `git for-each-ref` (1 процесс).
   - `getCommitLog` -> `git rev-parse --verify HEAD` + `git log` (2 процесса).
   - `getShelfEntries` -> `git stash list` + **последовательный N+1 цикл до 20 вызовов `git stash show --name-status -z`** ([GitCliAdapter.ts](src/infrastructure/git/GitCliAdapter.ts#L403-L419)).
3. Затем в UI `refreshForRepo` / `runBranchMutation` сразу запускают ещё `getCommitDetails` (2 процесса) и `getFileDiff` (который внутри снова вызывает `getWorkingTreeChanges` -> `git status` + `git diff`, ещё 2 процесса).

На Windows создание процесса `CreateProcess` обычно дороже, чем на Linux, поэтому 15–30 запусков `git.exe` на каждый Stage Hunk или Create Branch создают риск заметной задержки. Конкретный бюджет здесь не подтверждён измерением: перед оптимизацией нужны трассировка количества/длительности процессов и benchmark на репозиториях разного размера в обеих ОС.

**Риск гонки `.git/index.lock`**:

- Read-команды (`git status`, `git diff`) выполняются **без `--no-optional-locks`** (или `GIT_OPTIONAL_LOCKS=0`), из-за чего параллельные `git status` конкурируют с мутирующими операциями (`git add`, `git commit`, `git apply`, `git checkout`) за `.git/index.lock`.
- В `GitCliAdapter` отсутствует **per-repository очередь/мьютекс** для сериализации мутирующих Git-команд одного репозитория. Sequence counters в `useWorkspaceStore` отбрасывают устаревшие ответы только на экране и никак не защищают `.git` от конкурентных мутаций.
- `RemoteProgressEvent` содержит `repoPath` и `operation`, но не уникальный `operationId`; при конкурентных одинаковых операциях устаревшее событие `finished` может очистить индикатор более новой операции.
- В `GitCliRunner.spawnOnce` ([GitCliRunner.ts](src/infrastructure/git/GitCliRunner.ts#L152-L215)) потоковые `stdout`/`stderr` накапливаются без лимита `maxBufferBytes` и без поддержки `AbortSignal` / таймаута (зависший сетевой `fetch`/`push` невозможно отменить из UI).

**Рекомендация**:

- Установить `GIT_OPTIONAL_LOCKS: '0'` в `GitCliRunner` для read-only запросов и ввести `PerRepoCommandQueue` (rw-lock или сериализацию мутаций на уровне `repoPath`).
- Объединить получение `RepositoryInfo` и `WorkingTreeChanges` из одного вызова `git status --porcelain=v2 --branch -z`.
- Загружать список файлов stash лениво (по клику на конкретную запись в `ShelfPanel`), убрав N+1 цикл из 20 вызовов `git stash show` при каждом снимке.
- Добавить `AbortSignal` и ограничение буфера в `spawnOnce`.

### [ARCH-4] Отсутствие наблюдения за внешними изменениями репозитория (Filesystem Watcher)

Приложение обновляет состояние только в ответ на собственные действия пользователя или ручную кнопку Refresh. Если разработчик переключает ветку, делает коммит или редактирует файлы во внешнем терминале или IDE, вкладка в GitAnvil остаётся устаревшей.

- **Рекомендация**: добавить в инфраструктурный слой `RepositoryWatcherAdapter` (дебаунс-наблюдение за `.git/HEAD`, `.git/index`, `.git/refs/` и рабочим деревом активной вкладки с автоматической отправкой события `git:repositoryChanged` в Renderer и приостановкой во время собственных мутаций GitAnvil).

### [ARCH-5] Точечные риски безопасности на границе CLI и навигации Electron

1. **Риск позиционной option-инъекции в read-методах Git CLI**:
   - Для файловых путей правило `--` соблюдается строго, однако для позиционных ревизий/веток защита непоследовательна:
   - В [container.ts](src/main/container.ts#L682-L684) метод `getCommitDetails` **обходит слой UseCase напрямую** (`gitAdapter.getCommitDetails(repoPath, commitHash)`), а Zod-схема `GetCommitDetailsRequestSchema` проверяет лишь `z.string().trim().min(4)`. Строка вида `--output=/tmp/file` проходит Zod и попадает позиционным аргументом в `git log` / `git diff-tree` ([GitCliAdapter.ts](src/infrastructure/git/GitCliAdapter.ts#L224-L246)).
   - Аналогично в `getCommitLog` ([строка 176](src/infrastructure/git/GitCliAdapter.ts#L176)) `filter.branch` не валидируется через `BranchRef` и передаётся без `--end-of-options`, а в `getFileDiff` ([строки 269, 284](src/infrastructure/git/GitCliAdapter.ts#L269-L287)) `stashRef` и `commitHash` не проверяются на ведущий дефис `-`.
   - **Рекомендация**: валидировать `commitHash` через `CommitHash` VO во всех точках входа, `filter.branch` — через `BranchRef`, а в самом `GitCliAdapter` реализовать защиту в глубину (`assertSafeGitRevision(ref)` с запретом ведущего `-` + использование `--end-of-options` для позиционных ревизий).
2. **Широкое правило `file://` в `will-navigate`**:
   - В [src/main/index.ts](src/main/index.ts#L30-L39) разрешена навигация на любой URL с префиксом `file://`, а для `ELECTRON_RENDERER_URL` используется `startsWith` вместо сравнения `origin`. Следует ограничить `file://` точным путём к собранному `renderer/index.html`.

---

## 5. Организация кода и модульность

### [CODE-1] Концентрация ответственности в «God Files» (Нарушение SRP)

По мере прохождения 15 итераций функциональность добавлялась вертикально в существующие центральные файлы, что привело к появлению крупных монолитов:

- [src/renderer/state/useWorkspaceStore.ts](src/renderer/state/useWorkspaceStore.ts) — **2 165 строк** (более 50% всей бизнес-логики UI в одном файле: мультитабовость, пагинация лога, 3 независимых diff-состояния, ветки, remote sync, changelists, stash, hunks, 3 модальных окна, сабмодули, worktrees и настройки шрифта/темы).
- [src/infrastructure/fixtures/DemoRepositoryAdapter.ts](src/infrastructure/fixtures/DemoRepositoryAdapter.ts) — **1 474 строки**.
- [src/infrastructure/git/GitCliAdapter.ts](src/infrastructure/git/GitCliAdapter.ts) — **1 449 строк**.
- [src/main/container.ts](src/main/container.ts) — **822 строки** (совмещает DI-контейнер, 250-строчный `RoutingGitRepositoryAdapter` и прикладную бизнес-логику стартовой валидации вкладок `getInitialState`, которая по сути относится к `ManageWorkspaceTabsUseCase`).
- [src/shared/ipc/schemas.ts](src/shared/ipc/schemas.ts) — **758 строк** (единый файл со всеми схемами всех контекстов + UI-константами шрифтов).
- [src/renderer/App.tsx](src/renderer/App.tsx) — **757 строк** (корневой layout, глобальные хоткеи, баннеры конфликтов и проброс десятков пропсов во все панели и модальные окна).

**Рекомендация**:

- Разбить `useWorkspaceStore` на доменные Zustand slices (`tabsSlice`, `logSlice`, `changesSlice`, `branchesSlice`, `inspectorModalsSlice`, `settingsSlice`).
- Декомпозировать `GitCliAdapter` и `DemoRepositoryAdapter` на специализированные делегаты/субадаптеры в соответствии с разделёнными портами (`GitHistoryCliAdapter`, `GitDiffCliAdapter`, `GitBranchCliAdapter`, `GitConflictCliAdapter`, `GitTopologyCliAdapter`).
- Разделить `src/shared/ipc/schemas/` по доменным модулям (`workspace.schemas.ts`, `history.schemas.ts`, `changes.schemas.ts`, `branches.schemas.ts`).

### [CODE-2] Эрозия Ubiquitous Language и дублирование логики между слоями

1. **Перегрузка `BranchOperationOutput` / `BranchOperationResultDto`**: тип [BranchOperationOutput](src/core/branches/application/BranchOperationOutput.ts), созданный для операций над ветками, стал универсальным возвращаемым типом для разрешения конфликтов (`changes`), стейджинга ханков (`changes`), инициализации сабмодулей и worktrees (`repository`). Его следует переименовать и поднять в нейтральный прикладной контракт `WorkspaceMutationOutput` (`@core/repository/application/`).
2. **Дублирование нормализации путей и отсутствие устойчивого Repository Identity**: функция `normalizeRepoKey` в [useWorkspaceStore.ts](src/renderer/state/useWorkspaceStore.ts#L107-L119) вручную повторяет регулярные выражения из доменного Value Object [RepoPath.ts](src/core/repository/domain/value-objects/RepoPath.ts#L17-L41) (с отличием для завершающих слэшей у `demo://`). При этом `RepoPath` выполняет лишь синтаксическую нормализацию: `realpath`, symlink, относительные сегменты и правила регистра Windows не учитываются, поэтому один репозиторий может получить разные ключи вкладок и `changelistsByRepo`. Чистую синтаксическую нормализацию можно вынести в общий чистый модуль, но каноническую FS-идентичность должен вычислять infrastructure-адаптер через отдельный `RepositoryIdentityPort` (`realpath` + платформенные правила). Linked worktrees при этом должны сохранять разные identity.
3. **IPC-контракты повторяют доменные структуры вручную**: `src/shared/ipc/schemas.ts`, доменные entities и `GitAnvilApi` поддерживаются отдельно; в `container.ts` есть приведения `snapshot as ...Dto`, а Zod в `registerHandlers` проверяет только входные запросы, не ответы и не event payloads. Structural typing полезен, но при расхождении домена и DTO такие cast'ы скроют ошибку. Рекомендуется оставить домен независимым от Zod, заменить небезопасные `as ...Dto` на compile-time проверку совместимости типов (`satisfies` / строгие возвращаемые сигнатуры без нулевых гарантий type assertions, что даёт нулевой оверхед в рантайме) и вводить явные мапперы там, где контракты расходятся. **Важное ограничение по производительности**: не следует включать runtime-валидацию `Zod.parse()` на исходящих ответах `Main -> Renderer` в production для тяжёлых структур (`WorkspaceSnapshotDto`, `CommitLogPageResultDto`, крупные `FileDiffDto` и `FileBlameResultDto`), чтобы не создавать заметный CPU/GC-оверхед поверх сериализации Structured Clone в IPC; проверку схем исходящих ответов и событий следует выполнять в contract/integration-тестах на границе Main ↔ Preload (и опционально только в `development`-режиме). Генерацию повторяющегося bridge boilerplate стоит рассматривать только после фиксации единого источника схем.

### [CODE-3] Сборка UI-бандла, CSS-масштабирование и конвейер качества

1. **Отсутствие Code Splitting в Renderer (`1 269 КБ` единым JS-чанком)**: ни вторичное окно настроек (`?window=settings` -> `SettingsWindowApp`), ни тяжёлые модальные редакторы (`MergeConflictResolverModal`, `InteractiveRebaseModal`, `FileHistoryBlameModal`), ни `SubmodulesWorktreesPanel` не используют `React.lazy()`. В результате компактное окно `Settings` загружает и парсит весь код основного воркбенча.
2. **Хрупкое переопределение утилитарных классов Tailwind**: в [src/renderer/styles/index.css](src/renderer/styles/index.css#L35-L45) глобально переопределены селекторы `.text-\[11px\]`, `.text-\[10px\]`, `.text-\[9px\]` через `calc(... * var(--ui-font-scale))`. Использование произвольного класса вроде `text-[12px]` в новом компоненте нарушит пропорциональное масштабирование. Надёжнее ввести семантические типографические токены (`--text-2xs`, `--text-xs`, `--text-sm` или `rem`-шкалу в `@theme` Tailwind v4).
3. **Пропуск `format:check` и неоптимальный `setupFiles` в тестах**:
   - Скрипт `npm run format:check` не включён в `npm run verify` и [.github/workflows/ci.yml](.github/workflows/ci.yml#L29), вследствие чего 7 файлов в `main` уже не соответствуют правилам Prettier.
   - В [vitest.config.ts](vitest.config.ts#L19-L25) `tests/setup/renderer.setup.ts` (`@testing-library/jest-dom/vitest`) подключается глобально ко всем 59 тестовым файлам (включая чистые Node-тесты ядра и инфраструктуры), а `src/main`, `src/preload` и `src/renderer` исключены из отчёта покрытия `coverage.include`; минимальные пороги (`thresholds`) не заданы.
   - Фактический запуск `npm run test:coverage` дал **91.25% statements/lines, 74.97% branches и 99% functions**, но эти числа относятся только к `core`, `shared` и `infrastructure`, а не ко всему приложению. Их нельзя интерпретировать как 91% сквозного покрытия GitAnvil.
   - В наборе есть сильные real-Git integration tests и React/jsdom tests, но нет end-to-end проверки упакованного Electron-приложения через реальную цепочку Renderer → Preload → IPC → Main. `registerIpcHandlers` и preload напрямую тестами не покрыты. Для критичных пользовательских сценариев нужен небольшой Electron E2E smoke-набор, а не раздувание jsdom-тестов.
   - При прохождении `App.spec.tsx` выводится предупреждение React об обновлении вне `act(...)`; тест зелёный, но его асинхронная синхронизация требует исправления, чтобы предупреждение не маскировало будущие сбои.
   - Проверка 100k commits в `DagLayoutService.spec.ts` подтверждает производительность чистого алгоритма (в этом запуске около 426 мс), но не всего пути Git CLI → IPC → Renderer. Нужен отдельный измеряемый benchmark сквозного log workflow без превращения wall-clock порога в нестабильный unit-test.

---

## 6. Организация данных, состояния и персистентности

### [DATA-1] Нарушение Command-Query Separation (CQS) и сброс активного фильтра при мутациях

1. **Скрытая запись на диск внутри Read-запроса**: `GetWorkspaceSnapshotUseCase.execute` ([строка 97](src/core/repository/application/GetWorkspaceSnapshotUseCase.ts#L97)) вызывает `await this.workspaceStore.saveChangelistState(...)` **при каждом чтении снимка** — в том числе при каждом вводе символа в строку поиска коммитов (`setCommitFilter` -> `git:getSnapshot`), даже если состав changelist'ов вообще не изменился.
2. **Баг рассинхронизации фильтра `GitLogView` после любой мутации**:
   - Хелпер `executeAndRefreshSnapshot` ([BranchOperationOutput.ts](src/core/branches/application/BranchOperationOutput.ts#L27)) всегда запрашивает `getWorkspaceSnapshot.execute(repoPath)` **без текущего `CommitFilter`**.
   - В `useWorkspaceStore.ts` метод `runBranchMutation` ([строки 640–670](src/renderer/state/useWorkspaceStore.ts#L640-L670)) сохраняет прежний объект `commitFilter` в состоянии вкладки (в UI остаётся активный бейдж `Branch: ...` или поисковый запрос), но подменяет `snapshot` нефильтрованным графом коммитов (`--all`).
   - **Рекомендация**: отделить мутации от перечитывания полного снимка (либо передавать контекст фильтрации / выполнять точечное обновление затронутых проекций: например, `applyHunk` и `resolveConflict` должны обновлять только `WorkingTreeChanges` и `FileDiff`, не перезапрашивая `tags`, `branches` и `commitLog`). В `GetWorkspaceSnapshotUseCase` сохранять `changelistState` только при фактическом изменении (`!deepEqual(persisted, next)`).

### [DATA-2] Целостность персистентных данных в `JsonWorkspaceStore` и гонки Read-Modify-Write

Аудит [JsonWorkspaceStore.ts](src/infrastructure/persistence/JsonWorkspaceStore.ts) и прикладных сценариев выявил три риска потери данных:

1. **Неатомарная запись файла и разрушительный `catch` при чтении**:
   - `saveState` ([строка 228](src/infrastructure/persistence/JsonWorkspaceStore.ts#L228)) вызывает `writeFile(this.filePath, ...)` напрямую (усечение файла `O_TRUNC` на месте). При аварийном завершении процесса или отключении питания во время записи файл окажется частично записанным.
   - При следующем запуске `loadState` ([строки 140–142](src/infrastructure/persistence/JsonWorkspaceStore.ts#L140-L142)) перехватывает любую ошибку `JSON.parse` пустым блоком `catch { return structuredClone(DEFAULT_STATE); }` без логирования и без сохранения резервной копии повреждённого файла, а следующая же запись (например, из `getSnapshot`) **безвозвратно перезапишет файл дефолтным состоянием**, уничтожив все вкладки, историю репозиториев и пользовательские changelists.
2. **Транзакционная гонка вне очереди записи (`ManageWorkspaceTabsUseCase`)**:
   - Хотя `JsonWorkspaceStore` сериализует отдельные вызовы `writeFile` через `writeQueue`, в [ManageWorkspaceTabsUseCase.ts](src/core/repository/application/ManageWorkspaceTabsUseCase.ts#L54-L80) чтение `const state = await this.workspaceStore.loadState()` выполняется **до** медленного `await this.getWorkspaceSnapshot.execute(...)`, после чего `saveTabs` сохраняет список вкладок, вычисленный на основе устаревшего `state.openTabs`.
3. **Отсутствие кэширования, версионирования схемы и очистки `changelistsByRepo`**:
   - В JSON отсутствует поле `schemaVersion` для управляемых миграций.
   - Нет in-memory кэша состояния: каждое чтение/запись заново читает и парсит весь `gitanvil-workspace.json` с диска.
   - Словарь `changelistsByRepo` никогда не очищается от давно удалённых репозиториев, а `RepoPath` на Windows не нормализует регистр буквы диска и тип слэша (`C:/Repo` vs `c:\Repo`), что допускает дублирование ключей.

**Рекомендация**: реализовать атомарную запись (`writeFile` во временный файл `*.tmp` в той же директории + атомарный `rename`), резервное копирование повреждённого файла (`*.corrupt-<timestamp>.json`) при `SyntaxError`, in-memory кэш состояния в `JsonWorkspaceStore`, атомарные методы обновления вкладок внутри `enqueueWrite` и поле `schemaVersion`.

### [DATA-3] Потоки состояния и производительность рендеринга в UI

1. **Отсутствие гранулярных селекторов Zustand в `<App />`**:
   - В [App.tsx](src/renderer/App.tsx#L30-L154) вызывается `useWorkspaceStore()` без селектора, подписывая корневой компонент на любое изменение любого поля стора. Каждое потоковое событие `git:remoteProgress` (десятки событий в секунду при `fetch`/`pull`/`push`) или фоновый ответ от неактивной вкладки вызывает полный ререндер корневого `<App />` и дочерних панелей.
2. **Двойное хранение состояния активной вкладки (денормализация)**:
   - `WorkspaceState` одновременно наследует `TabSessionState` на верхнем уровне и хранит копию каждой вкладки в `tabSessions: Record<string, TabSessionState>`, синхронизируя их вручную через `pickSessionFromState` и `patchTab`. Кроме того, счётчики защиты от гонок (`tabSeqs`, `tabActivationSeq`, `conflictSeq` и др.) хранятся в мутабельных переменных уровня модуля вне стора ([строки 121–164](src/renderer/state/useWorkspaceStore.ts#L121-L164)), что затрудняет изоляцию тестов.
   - **Рекомендация**: хранить состояние вкладок нормализованно только в `tabSessions[repoPath]`, предоставляя мемоизированные селекторы `useActiveTabSession(selector)`, а подписки на `remoteProgress`, модальные окна и `StatusBar` локализовать непосредственно в соответствующих дочерних компонентах.
3. **Отсутствие виртуализации в `DiffViewer`, `FileHistoryBlameModal` и `MergeConflictResolverModal`**:
   - В отличие от виртуализированного `GitLogView`, [DiffViewer.tsx](src/renderer/features/diff/DiffViewer.tsx#L356-L377) рендерит все строки всех ханков напрямую в DOM. Поскольку `selectCommitForRepo` при клике (или нажатии `ArrowDown`) на коммит автоматически запрашивает diff первого изменённого файла, попадание на коммит с крупным файлом (`package-lock.json`, сгенерированный бандл или дамп на 10 000+ строк) приведёт к созданию десятков тысяч DOM-узлов и фризу UI. Кроме того, в `SideCell` ([строка 475](src/renderer/features/diff/DiffViewer.tsx#L475)) `overflow-x-auto` задан каждой отдельной строке таблицы вместо общего горизонтального скролла колонки.
   - **Рекомендация**: внедрить виртуализацию строк в `DiffViewer` / `Blame` / `ConflictResolver` через `@tanstack/react-virtual` и добавить защитный порог предпросмотра для сверхбольших diff'ов (например, `> 3 000` строк или `> 512 КБ` с кнопкой _«Load full diff»_).

### [DATA-4] Точечные краевые случаи в доменных сервисах и парсерах

- **Потеря строк при незакрытом маркере конфликта**: в [ConflictParserService.ts](src/core/changes/domain/services/ConflictParserService.ts#L117-L120) при наличии в файле одиночной строки `<<<<<<<` без закрывающего `>>>>>>>` защитный fallback возвращает `oursLines` и `theirsLines`, но теряет саму строку `<<<<<<<` (и `=======`).
- **Неполная валидация `BranchRef`**: в [BranchRef.ts](src/core/branches/domain/value-objects/BranchRef.ts#L20-L43) не отклоняются одиночный символ `@`, сегменты пути вида `feature.lock/sub` (`\.lock/` в середине пути) и `feature./sub` (`\./`), запрещённые правилами `git check-ref-format`.
- **Ограниченный fallback поиска по хэшу и автору**: в [GitCliAdapter.ts](src/infrastructure/git/GitCliAdapter.ts#L196-L214) если `--grep=<query>` вернул 0 коммитов на первой странице (`skip === 0`), адаптер загружает только последние `limit` (200) коммитов `--all` и ищет подстроку хэша/автора в памяти — коммиты глубже первых 200 записей по короткому SHA найдены не будут (для префикса SHA `[0-9a-f]{4,40}` лучше адресно проверять `git rev-parse --verify <query>^{commit}`).

---

## 7. Приоритизированная дорожная карта улучшений (Actionable Roadmap)

| Приоритет | Инициатива                                                                                                                                                                                                                                                                                                                                                                                                    | Затрагиваемые артефакты                                                                 | Ожидаемый эффект                                                                                                           |
| :-------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- |
|  **P0**   | **Целостность персистентности и защита от потери данных**: атомарная запись (`tmp + rename`), бэкап `.corrupt` при ошибке JSON, in-memory кэш и перенос транзакций табов внутрь `enqueueWrite`.                                                                                                                                                                                                               | `JsonWorkspaceStore.ts`, `ManageWorkspaceTabsUseCase.ts`                                | Исключение риска потери вкладок и changelists при сбоях и конкурентных переключениях.                                      |
|  **P0**   | **Устранение рассинхронизации фильтра и нарушения CQS**: сохранение активного `CommitFilter` (или частичное обновление проекций) после мутаций; запись `changelistState` только при реальных изменениях.                                                                                                                                                                                                      | `GetWorkspaceSnapshotUseCase.ts`, `BranchOperationOutput.ts`, `useWorkspaceStore.ts`    | Предсказуемое поведение `GitLogView` при фильтрации и устранение лишних записей на диск.                                   |
|  **P0**   | **Защита в глубину для аргументов Git и Electron Navigation**: валидация `CommitHash`/`BranchRef` в `getCommitDetails`, `getCommitLog`, `getFileDiff` (`--end-of-options`), точная проверка `file://` URL в `will-navigate`, добавление `format:check` в `npm run verify`.                                                                                                                                    | `container.ts`, `GitCliAdapter.ts`, `src/main/index.ts`, `package.json`                 | Закрытие векторов Git option injection, усиление Electron-безопасности и единый стиль кода в CI.                           |
|  **P1**   | **Оптимизация Git-подпроцессов и блокировок индекса**: `GIT_OPTIONAL_LOCKS=0` для чтений, `PerRepoCommandQueue` для мутаций, слияние дублирующих `git status`, ленивая загрузка файлов `stash`, `AbortSignal` в `GitCliRunner`.                                                                                                                                                                               | `GitCliRunner.ts`, `GitCliAdapter.ts`, `GetWorkspaceSnapshotUseCase.ts`                 | Сокращение числа спавнов `git` с 9–29 до 4–5 на снимок; устранение гонок `.git/index.lock`.                                |
|  **P1**   | **Декомпозиция `GitRepositoryPort` (ISP) и усиление границ слоёв**: разбиение порта по 4 Bounded Contexts, разбиение `GitCliAdapter` / `DemoRepositoryAdapter`, добавление ESLint-правил для `infrastructure`/`main`/`preload` и `tsconfig.core.json` без `@types/node`.                                                                                                                                      | `src/core/**/ports/`, `src/infrastructure/`, `eslint.config.mjs`, `tsconfig*.json`      | Устранение циклических зависимостей между Bounded Contexts и строгая проверка чистоты ядра компилятором.                   |
|  **P1**   | **Эволюция инструментария SDD / OpenSpec**: внедрение строго закреплённой (`pinned`) версии официального strict CLI + проектных проверок (без ретроспективной перезаписи иммутабельного архива `001`–`015`), автоматизированное применение дельт при archive, стабильные scenario ID и acceptance traceability, устранение дрейфа в `commit-changelists`, `diff-viewer`, `openspec/project.md` и `README.md`. | `scripts/validate-openspec.mjs`, `openspec/specs/*`, `openspec/project.md`, `README.md` | Превращение OpenSpec из проверки наличия текста в проверяемый поведенческий контракт с управляемым архивом.                |
|  **P2**   | **Масштабирование Renderer-слоя**: разбиение `useWorkspaceStore` на нормализованные slices с гранулярными селекторами, виртуализация `DiffViewer` / `Blame` / `ConflictResolver` + поддержка выбора строк в `Side-by-Side`, `React.lazy` code-splitting для `Settings` и модалок, добавление `FilesystemWatcher`.                                                                                             | `src/renderer/state/`, `App.tsx`, `DiffViewer.tsx`, `src/infrastructure/`               | Плавный UI на больших файлах (10k+ строк diff), мгновенный старт окна `Settings` и автообновление при работе из терминала. |

Реализовывать дорожную карту следует не одним big-bang refactoring, а последовательными OpenSpec changes: сначала воспроизводящие тесты и исправления целостности/безопасности, затем координация Git-процессов, после этого разбиение портов и UI за сохранёнными acceptance-тестами. Каждое изменение должно независимо откатываться и проходить `npm run verify`.

---

## 8. Фактическая проверка и ограничения аудита

Аудит выполнен на состоянии `main` (`9aabf44`, версия пакета `0.4.0`) сочетанием статического анализа кода, specs/ADR, конфигурации CI и локальных запусков штатных команд.

| Проверка                | Результат                                                                                                                                               |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run verify`        | **Успешно**: TypeScript, ESLint, собственный OpenSpec validator, **59 test files / 226 tests**, production build                                        |
| `npm run test:coverage` | **Успешно**: 91.25% statements/lines, 74.97% branches, 99% functions **только для сконфигурированных `core` + `shared` + `infrastructure`**             |
| `npm run format:check`  | **Неуспешно**: 7 файлов не соответствуют Prettier; эта проверка отсутствует в обычном `verify` и CI                                                     |
| Production build        | Собраны Main, Preload и Renderer; основной Renderer JS chunk — около **1.27 МБ** до сжатия                                                              |
| Real Git integration    | Временные реальные репозитории: log/diff/commit, branch ops, remote sync, stash/hunks, conflicts, rebase, history/blame, submodules/worktrees — успешно |

Не выполнялись: ручной запуск Windows-сборки, Electron E2E через реальный preload/IPC, smoke-тест упакованного AppImage, подписанный release и нагрузочный benchmark всего приложения. Поэтому кроссплатформенность и release-gates оценены по коду, тестам и workflow, но не подтверждены этим аудитом на обеих ОС. Потенциальные задержки Git-подпроцессов и последствия гонок являются обоснованными рисками, а не измеренными инцидентами; найденные spec-to-code drift, неатомарная запись и неполные архитектурные правила подтверждены непосредственно исходным кодом.

Исходный код в рамках аудита не изменялся. Рекомендации являются предметом последующих OpenSpec proposals и не должны восприниматься как уже реализованные исправления.
