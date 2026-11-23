# Модуль Б: как устроен код и как с ним работать

Путеводитель по коду: что в каком файле, как это написано, как запустить и добавить новую функцию. Описание задания, функций контракта и демонстрации — в [INSTRUCTION.md](INSTRUCTION.md).

## 1. Как всё связано

```
Браузер                       API                                Сеть Fabric
front/  ── POST /register ───► backend/api.js  ── fabric-ca-client ──► CA организации
(порт 3005)  POST /login        (порт 8091)
        ── GET и POST ────────►               ── gRPC ──► пир организации ──► backend/contract.js
           /contract/<функция>                                           (канал blockchain2026)
                 │
                 └─ заголовок Authorization: токен сессии
```

1. Регистрация партнёра: API создаёт сотрудника в Fabric CA организации Partners и одним вызовом создаёт организацию/сотрудника в контракте (`RegisterEmployee`).
2. Вход по имени и паролю: CA проверяет пароль и выдаёт сертификат и ключ. API держит их в памяти и возвращает токен сессии.
3. Фронт отправляет запросы с токеном: `GET` — читать, `POST` — писать.
4. API подписывает транзакцию ключом пользователя, а контракт по сертификату узнаёт, кто его вызвал, и проверяет права.

## 2. Где что лежит

```
2026_B1/
├── Start1                          запуск всего: сеть, контракт, CA-учётки, API, фронт
├── INSTRUCTION.md                  задание, функции контракта, демонстрация
├── README.md                       этот файл
├── backend/
│   ├── contract.js                 смарт-контракт
│   ├── api.js                      REST API
│   └── package.json                dependencies — для контракта, devDependencies — для API
└── front/src/
    ├── main.jsx, App.jsx           точка входа: подключает контекст, маршрут, base.css
    ├── core/context.jsx            AtlantContext: сессия, identity, get/post
    ├── core/routing.jsx            единственный маршрут / → Dashboard
    ├── core/useLoad.js             загрузка списка с состояниями загрузки/ошибки/пусто
    ├── styles/tokens.css           палитра «Сталь», шкалы текста и отступов
    ├── styles/base.css             каркас кабинета, карточки, формы, таблицы, бейджи
    ├── ui/icons/Icon.jsx           инлайн-SVG иконки (без веб-шрифтов и CDN)
    ├── ui/component/               Auth, CompleteRegistration, Shell, StatusBadge, LoadState
    ├── ui/sections/                OrganizationsSection, ProductsSection, OrdersSection
    └── ui/pages/Dashboard.jsx      вход → завершение регистрации → кабинет
```

Сеть лежит вне `2026_B1`: в `fabric-samples/test-network-2026`. Сертификат и ключ вошедшего — в памяти API на время сессии.

## 3. Как написан контракт: `backend/contract.js`

1. **Константы:** `OPERATOR_MSP`, `PARTNERS_MSP`, допустимые типы организаций и этапы партии.
2. **Вспомогательные функции** вне класса: `read`/`write` (JSON через `getState`/`putState`), `callerLogin` (поле `CN` сертификата), `isOperator`, `currentEmployee`, `isSeller`/`isBuyer` (продавец/покупатель конкретного заказа — либо сам Оператор, либо сотрудник организации с совпадающим `orgId`).
3. **Класс `DistributionContract`** — методы перечислены с параметрами в разделе 5 [INSTRUCTION.md](INSTRUCTION.md).

### Что хранится в реестре

| Ключ | Значение |
| --- | --- |
| `org:<id>` | Организация-партнёр: тип, название, регионы, сотрудники, блокировка |
| `employee:<логин>` | Сотрудник: к какой организации относится, ФИО, должность, контакт |
| `product:<id>` | Товар: чей, подтверждён ли, регионы, для операторских — мин/макс заказа и список дистрибьюторов |
| `order:<id>` | Заказ целиком: стороны, условия, статус, партии с этапами, рекламация |

### Как устроена типичная функция

```js
async ProposeOrderTerms(ctx, orderId, price, deliveryDate, deliveryTerms, paymentTerms, prepay) {
    const order = await read(ctx, 'order:' + orderId);
    if (!order) throw new Error('Заказ не найден');               // некорректные данные — исключение
    if (!(await isSeller(ctx, order))) throw new Error('Доступ только для продавца');
    if (order.status !== 'pending') {
        return JSON.stringify({ ok: false, message: 'Отказ: ...' }); // бизнес-отказ — транзакция проходит
    }
    order.price = Number(price);
    order.status = 'awaiting_confirmation';
    await write(ctx, 'order:' + orderId, order);
    return JSON.stringify({ ok: true, message: 'Условия предложены' });
}
```

Два вида неудачи: **исключение** (нет прав, нет такой сущности, некорректное число) — транзакция отменяется; **`{ok: false}`** (неверный статус, заблокированная организация) — транзакция проходит, фронт просто показывает сообщение.

## 4. Как написан API: `backend/api.js`

Три части, как и в прошлогоднем модуле: Fabric CA (`runCaClient`, `registerPartnerEmployee`/`registerOperatorEmployee`, `login`), вызов контракта (`grpcClient`, `callContract`), REST (`/register`, `/login`, `/register-operator-employee`, `/contract/:method`). Новую функцию контракта в API добавлять не нужно — её имя приходит в адресе. Пароли, ключи и токены никуда не логируются.

## 5. Как написан фронт: `front/src`

### Контекст: `core/context.jsx`

| Что | Для чего |
| --- | --- |
| `identity`, `isOperator`, `org` | Результат `GetMyIdentity`: по нему `Dashboard` решает, что показать |
| `login`, `register`, `addOperatorEmployee`, `logout` | Сессия |
| `refreshIdentity()` | Перечитать `GetMyIdentity` — нужно после `RegisterEmployee` для уже вошедшего, но ещё не привязанного к организации сотрудника |
| `get(метод, [аргументы])`, `post(метод, [аргументы])` | Чтение и запись в контракт |

### Разделы: `ui/sections/*`

Один раздел — одна роль неважно: видимость данных и доступные действия определяет сам контракт (`ListProducts`, `ListOrders` возвращают только то, что положено) и простые проверки `isOperator`/`org?.kind` на фронте для показа форм. Это позволяет не плодить четыре похожих кабинета под каждую роль.

### Страницы: `ui/pages/Dashboard.jsx`

```
не вошёл              → Auth (вход и регистрация партнёра)
вошёл, нет организации → CompleteRegistration (RegisterEmployee для уже существующего логина)
вошёл, есть организация → Shell + выбранный раздел (Организации — только Оператору)
```

## 6. Запуск

Один раз установите окружение по разделу 1 [INSTRUCTION.md](INSTRUCTION.md). Затем из корня репозитория:

```bash
./2026_B1/Start1
```

Откройте http://localhost:3005. Остановка: `Ctrl+C`, затем `./network.sh down` в `fabric-samples/test-network-2026`.

По частям, если нужно перезапустить что-то одно:

```bash
cd 2026_B1/backend && node api.js           # только API
cd 2026_B1/front && npx vite --port 3005    # только фронт
```

## 7. Как добавить новую функцию

Например, «Оператор добавляет комментарий к организации»:

1. **Контракт.** Метод в `DistributionContract` в `backend/contract.js`, с JSDoc на параметры и ответ (это требование задания, раздел 5 INSTRUCTION.md).
2. **Деплой новой версии** из `fabric-samples/test-network-2026`, без `-cci` (`InitLedger` уже выполнен), с увеличением версии и sequence:

```bash
./network.sh deployCC -c blockchain2026 -ccn distribution -ccp ../../2026_B1/backend -ccl javascript -ccv 2 -ccs 2
```

3. **API** менять не нужно — имя функции приходит в адресе запроса.
4. **Фронт.** Добавьте форму/кнопку в подходящий раздел (`ui/sections/*`), вызывающую `post("ИмяФункции", [аргументы])`, и при необходимости — поле в карточке, которая показывает результат.
