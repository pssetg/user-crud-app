# User CRUD App

Небольшое production-quality Angular-приложение для управления списком пользователей
(создание, редактирование, удаление) с поиском, сортировкой и обработкой всех состояний
загрузки. Данные приходят через generic-интерфейс «сервера» и внедряются через Angular DI
(Injection Token) — реальный backend подключается заменой одной строки.

## Стек

- **Angular 22** (standalone-компоненты, без NgModule), **zoneless** change detection
- **TypeScript** (strict mode, 0 `any`)
- **Angular Signals** (`signal` / `computed`) для состояния — не RxJS
- **Angular Reactive Forms** для валидации
- Кастомный адаптивный UI без сторонних UI-библиотек
- **ESLint** + **Prettier** (проходят без warning'ов)
- Тесты на **Vitest** (встроенный `@angular/build:unit-test`)

> Примечание по версии: ТЗ требует «Angular 18+»; проект собран на актуальной на момент
> разработки версии **22**. Отличия от эпохи Angular 18, о которых стоит знать проверяющему:
> Angular 20+ по умолчанию **zoneless** (нет `zone.js`) и использует Vitest вместо Karma.
> Имена файлов намеренно оставлены в «классическом» стиле (`*.service.ts`, `*.component.ts`),
> как в структуре из ТЗ, хотя CLI 22 по умолчанию генерирует их без суффиксов.

## Запуск

```bash
npm install
npm start          # ng serve → http://localhost:4200
```

Production-сборка:

```bash
npm run build      # результат в dist/user-crud-app/browser
```

## Тесты, линт, формат

```bash
npm test               # Vitest (watch); один прогон: npm test -- --watch=false
npm run lint           # ESLint (ng lint)
npm run format:check   # проверка форматирования Prettier
npm run format         # автоформатирование
```

Покрыто тестами:

- `UsersStateService` — загрузка (success/error), `addUser`/`updateUser`, `isEmailTaken`
  (регистронезависимость, исключение текущего пользователя), optimistic-delete + Undo,
  финализация по таймеру.
- `UserFormComponent` — невалидный email блокирует Save, дубликат email даёт понятную ошибку,
  валидная форма эмитит очищенный (trim) draft.

## Возможности

- Таблица пользователей (ID, Имя, Email, действия) с `@for` + `track user.id`
- **Inline-редактирование**: клик Edit → строка превращается в форму (Enter — сохранить,
  Esc — отмена, автофокус на первом поле)
- **Добавление** через ту же форму над списком
- **Удаление** через кастомный доступный диалог подтверждения (focus-trap, Esc) +
  **Undo-снекбар на 3 секунды** (optimistic update)
- **Поиск** по имени/email с debounce 300 мс
- **Сортировка** по клику на заголовок Имя/Email (с `aria-sort`)
- Состояния **Loading** (скелетон), **Error** (сообщение + Retry), **Empty**
  (пусто / «ничего не найдено»)
- Валидация: `name` — required + maxLength(50); `email` — required + формат + уникальность
- Доступность: `aria-label` на иконочных кнопках, связка `label/for`, focus-trap в диалоге
- Адаптивность: на мобильном таблица превращается в карточки (CSS media query)
- Демо-переключатель «Симулировать ошибку загрузки» — чтобы увидеть Error-состояние
  (показывается только в dev-сборке, `isDevMode()`; в production-билде скрыт)

## Архитектурные решения

### Зачем Injection Token (`SERVERCOMM_TOKEN`)

Мы внедряем зависимость **по интерфейсу** (`Servercomm`), а не по конкретному классу.
Интерфейсы TypeScript стираются при компиляции, поэтому Angular DI не может найти их в рантайме
по имени. `InjectionToken` — это реальный рантайм-объект, играющий роль идентификатора.
Бонус: переход mock → реальный API — это одна строка в
[`app.config.ts`](src/app/app.config.ts) (`useExisting`/`useClass`), компоненты не трогаем.

### Зачем отдельный Repository-слой

[`UsersRepositoryService`](src/app/services/users-repository.service.ts) — единственное место,
которое знает про `Servercomm` и про `UsersResponse`. State-сервис оперирует только `User[]`.
Это Single Responsibility: изменится контракт транспорта — правки затронут только один файл.

### Зачем Signals вместо RxJS

Приложение zoneless, и сигналы напрямую интегрированы с change detection: чтение сигнала
в шаблоне подписывает представление, а `.set()`/`.update()` перерисовывает ровно те view,
которые его читают. Нет ручных подписок, `async`-пайпов и отписок. `computed` (например,
`userCount`, отфильтрованный/отсортированный список) пересчитывается автоматически.

### Generic `LoadData<TRes extends Response>()`

[`servercomm.interface.ts`](src/app/core/servercomm.interface.ts) описывает загрузку данных
как generic-метод, ограниченный маркерным интерфейсом `Response`. Это даёт типобезопасность:
метод может вернуть только объявленные типы ответов. В mock-реализации приведение идёт через
`unknown` (компилятор не может доказать соответствие произвольному `TRes`) — в реальном сервере
этот cast заменяется валидацией/парсингом ответа (например, zod-схемой).

### Smart / Dumb компоненты

- [`UsersListComponent`](src/app/components/users-list/users-list.component.ts) — smart:
  держит состояние UI (что редактируется, поиск, сортировка), вызывает state-сервис.
- [`UserRowComponent`](src/app/components/user-row/user-row.component.ts),
  [`UserFormComponent`](src/app/components/user-form/user-form.component.ts),
  [`ConfirmDialogComponent`](src/app/components/confirm-dialog/confirm-dialog.component.ts) —
  dumb (`OnPush`, signal-inputs/outputs): только отображают и эмитят события.

## Структура проекта

```
src/app/
  core/
    servercomm.interface.ts   # Response (marker) + Servercomm (generic LoadData)
    tokens.ts                 # SERVERCOMM_TOKEN
  models/
    user.model.ts             # User + UserDraft
    users-response.model.ts   # UsersResponse implements Response
  services/
    mock-servercomm.service.ts    # мок с задержкой + simulateError
    users-repository.service.ts   # единственный, кто знает про Servercomm
    users-state.service.ts        # состояние на сигналах + CRUD + Undo
  components/
    users-list/               # smart-контейнер
    user-row/                 # dumb-строка (+ inline-форма)
    user-form/                # dumb-форма add/edit
    confirm-dialog/           # dumb-диалог с focus-trap
  shared/
    autofocus.directive.ts    # автофокус при входе в редактирование
  app.component.ts            # тонкий root-shell
  app.config.ts               # провайдер SERVERCOMM_TOKEN
```

## Деплой на Vercel

В корне уже есть [`vercel.json`](vercel.json) (build-команда, output-директория и SPA-rewrites).

```bash
npm install -g vercel   # если ещё не установлен
vercel --prod           # первый запуск попросит логин через браузер (GitHub/email)
```

Output directory: `dist/user-crud-app/browser` (Angular 22 кладёт билд в подпапку `browser`).

## Что можно добавить при расширении

- Реальный backend: новый `HttpServercommService implements Servercomm` + смена провайдера
  в `app.config.ts` (остальной код не меняется)
- Пагинация / серверные поиск и сортировка (перенести из `computed` в repository)
- Роли и права доступа, guard'ы и роутинг
- Персистентность правок (сейчас данные живут в памяти сессии)
- e2e-тест (Playwright) на сценарий add → edit → delete
