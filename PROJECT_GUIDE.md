# Руководство по проекту Food Delivery

Документ описывает **фактическое** устройство проекта и текущее поведение. Проект — единая панель управления доставкой еды с двумя независимыми API (PostgreSQL/Sequelize и MongoDB/Mongoose), единым React-клиентом, ролями администратора и клиента, аналитикой и реальным временем через Socket.IO. Весь стек поднимается одной командой через Docker Compose.

---

## 1. Что это за приложение

| Модуль | Что делает |
|---|---|
| **Заказы** | Общий CRUD (список, создание, редактирование, удаление, смена статуса), клиентский сценарий «мои заказы», поиск, фильтры по статусу, сортировка |
| **Аналитика 2.0** | Период 7/30/90 дней или всё время, сравнение с предыдущим периодом, чистая и валовая выручка, KPI с дельтой, график динамики заказов/выручки, воронка с конверсией, пиковые часы, топ ресторанов, автоматические инсайты, список зависших заказов, экспорт CSV |
| **Кабинет клиента** | Только собственные заказы, KPI по своим заказам, оформление нового заказа через ту же форму |
| **Справочники** | Рестораны и курьеры (модели, контроллеры, маршруты существуют в backend; клиентский UI каталога удалён) |
| **Реaltime** | Socket.IO на обоих серверах; администраторы получают уведомления при создании/изменении/удалении заказов; экраны перезагружают данные по событию `orders:changed` |
| **Авторизация** | bcrypt-хеш пароля, JWT (хранится в `localStorage`), проверка роли `admin` / `user`, первый зарегистрированный пользователь становится администратором |
| **Хранение** | Две независимые базы с одинаковым контрактом API; записи не синхронизируются |

Стек: **Node.js + Express 5**, **Sequelize 6 + PostgreSQL 15**, **Mongoose + MongoDB 7**, **React 19 + Vite**, **Socket.IO**, **Docker Compose**.

---

## 2. Как устроен запрос (сквозная цепочка)

```
React-компонент (OrderWorkspace / CustomerOrders / Dashboard)
  -> lib/apiAdapter.js (ADAPTERS postgres / mongo)
  -> client/src/api.js или client/src/mongoApi.js (Axios, JWT Bearer)
  -> Express route выбранного backend (server.js :3000 или server-mongo.js :3001)
  -> middleware/auth.js (JWT) + middleware/isAdmin.js (где нужно)
  -> контроллер (PostgreSQL: controllers/orderController.js;
                   MongoDB: mongo/controllers/orderController.js)
  -> модель (Sequelize models/order.js или Mongoose mongo/models/Order.js)
  -> PostgreSQL / MongoDB
  -> контроллер публикует Socket.IO событие `order notification`
  -> Notifications.jsx показывает тост и добавляет в ленту;
     экраны заказов/аналитики слушают window `orders:changed` и перезагружают данные
```

---

## 3. Структура репозитория

```text
food-delivery/
├── server.js                    # Express API PostgreSQL (порт 3000) + Socket.IO
├── server-mongo.js              # Express API MongoDB (порт 3001) + Socket.IO
├── package.json                 # зависимости и скрипты backend
├── Dockerfile                   # образ backend (node:20-alpine)
├── docker-compose.yml           # postgres + mongodb + backend + mongo-backend + frontend
├── PROJECT_GUIDE.md             # этот документ
├── .sequelizerc                 # пути sequelize-cli
├── .env                         # локальные переменные среды (не коммитится)
├── config/
│   ├── config.json              # настройки Sequelize по средам (DATABASE_URL)
│   ├── allowedOrigins.js        # CORS / Socket.IO origins
│   ├── orderStatuses.js         # ORDER_STATUSES, DEFAULT_STATUS, isValidStatus()
│   └── analytics.js             # периоды, сводные метрики, динамика, сравнение
├── controllers/
│   ├── orderController.js       # CRUD заказов + аналитика PostgreSQL
│   ├── directoryController.js   # фабрика CRUD для ресторанов/курьеров
│   ├── restaurantController.js  # рестораны (PostgreSQL)
│   └── courierController.js     # курьеры (PostgreSQL)
├── middleware/
│   ├── auth.js                  # проверка JWT (Bearer) -> req.user
│   └── isAdmin.js               # проверка роли admin -> 403
├── migrations/                  # таблицы orders, users, restaurants, couriers;
│   └── ...add-user-id-to-orders.js   # добавляет userId в orders (FK -> Users)
├── models/
│   ├── index.js                 # подключение Sequelize, автозагрузка моделей
│   ├── order.js                 # Order (userId?, customerName, phone, address,
│   │                            deliveryComment, restaurant, items JSON, totalPrice, status)
│   ├── user.js                  # User (email, passwordHash, role)
│   ├── restaurant.js            # Restaurant
│   └── courier.js               # Courier
├── routes/
│   ├── auth.js                  # /auth/register, /auth/login, /auth/profile
│   ├── orderRoutes.js           # /orders (+ /orders/stats, /orders/:id/status)
│   ├── restaurantRoutes.js      # /restaurants
│   └── courierRoutes.js         # /couriers
├── sockets/
│   └── postgresSocket.js        # initPostgresSocket(server): Socket.IO для PostgreSQL
├── seeders/                     # демо-данные PostgreSQL
├── scripts/
│   ├── create-admin.js          # создаёт админа admin@food.local / admin12345
│   ├── list-users.js            # список пользователей
│   └── seed-mongo.js            # демо-данные MongoDB
├── mongo/
│   ├── config/db.js             # connectDB() через Mongoose (MONGO_URI)
│   ├── models/                  # Order, Restaurant, Courier (с userId)
│   ├── routes/                  # /mongo/orders (+ /items/:itemId PATCH), /mongo/restaurants, /mongo/couriers
│   ├── controllers/             # orderController.js (те же сценарии для Mongo)
│   └── sockets/mongoSocket.js   # initMongoSocket(server)
├── client/
│   ├── package.json
│   ├── vite.config.js
│   ├── eslint.config.js
│   ├── index.html
│   ├── Dockerfile               # multi-stage: Vite build + nginx
│   ├── .env                     # VITE_API_URL, VITE_MONGO_API_URL, VITE_SOCKET_* (не коммитится)
│   └── src/
│       ├── main.jsx             # точка входа React (StrictMode, #root)
│       ├── App.jsx              # авторизация, шапка, выбор БД, секции, кабинет клиента
│       ├── CustomerOrders.jsx   # личный кабинет клиента (свои заказы, KPI, OrderModal)
│       ├── Dashboard.jsx        # аналитика 2.0 (периоды, KPI с дельтой, график, воронка, инсайты, CSV)
│       ├── Notifications.jsx    # ящик уведомлений + тосты, Socket.IO подписка
│       ├── socket.js            # createSocket(database, token) для socket.io-client
│       ├── api.js               # HTTP-функции PostgreSQL/auth (baseURL VITE_API_URL)
│       ├── mongoApi.js          # HTTP-функции MongoDB (baseURL VITE_MONGO_API_URL)
│       ├── components/
│       │   ├── Icon.jsx         # набор иконок
│       │   ├── OrderWorkspace.jsx  # админ-панель заказов (CRUD, поиск, фильтры, сортировка, смена статуса)
│       │   └── OrderModal.jsx      # форма оформления/редактирования заказа
│       ├── lib/
│       │   ├── apiAdapter.js    # единый контракт ADAPTERS (postgres / mongo): list, stats, create, update, setStatus, remove
│       │   └── format.js        # ORDER_STATUSES, STATUS_META, SORT_OPTIONS, formatMoney, formatDateTime, buildOrderPayload, validateOrderForm, orderItems, orderToForm и др.
│       ├── index.css            # дизайн-система, примитивы, темы
│       ├── App.css              # оболочка, шапка, мобильная навигация
│       ├── Orders.css           # заказы, карточки, формы
│       ├── Dashboard.css        # аналитика
│       └── notification.css     # ящик уведомлений, тосты
```

`node_modules/` — зависимости, не исходный код. `client/dist/` — результат сборки (игнорируется git). Секреты (`.env`, `client/.env`) не коммитить; в документе настоящие значения не приводятся.

---

## 4. Запуск

### Локальная разработка (три терминала)

```powershell
# 1. API PostgreSQL + авторизация (порт 3000), из корня
npm install
npm run dev            # nodemon server.js

# 2. API MongoDB (порт 3001), из корня
npm run start:mongo    # node server-mongo.js

# 3. Frontend Vite, из client/
cd client
npm install
npm run dev            # http://localhost:5173
```

Нужны локальные PostgreSQL и MongoDB, а также `DATABASE_URL`, `JWT_SECRET`, `MONGO_URI` в `.env`.

### Docker Compose (весь стек)

```powershell
docker compose up --build
```

| Сервис | Порт хоста | Роль |
|---|---|---|
| `postgres` (postgres:15-alpine) | 127.0.0.1:5433 → 5432 | PostgreSQL |
| `mongodb` (mongo:7) | — | MongoDB |
| `backend` | 3000:3000 | PostgreSQL API + auth + Socket.IO |
| `mongo-backend` | 3001:3001 | MongoDB API + Socket.IO |
| `frontend` (nginx) | 80:80 | Статика React-приложения |

Backend-контейнер запускает `npx sequelize-cli db:migrate && node server.js` — миграции применяются при старте. `frontend` собирается с build-arg `VITE_API_URL=http://localhost:3000` (и `VITE_MONGO_API_URL`, `VITE_SOCKET_*`), поэтому браузер должен быть на той же машине, где открыты порты 80/3000/3001.

Остановка: `docker compose down`. С удалением данных БД: `docker compose down -v`.

Доступные скрипты backend (`package.json`):
- `npm start` / `npm run dev` — сервер PostgreSQL
- `npm run start:mongo` / `npm run dev:mongo` — сервер MongoDB
- `npm run migrate` — применить миграции Sequelize
- `npm run seed` — демо-данные PostgreSQL
- `npm run create-admin` — создать администратора `admin@food.local` / `admin12345`
- `npm run list-users` — список пользователей

Клиент (`client/package.json`): `dev`, `build`, `lint`, `preview`.

---

## 5. Backend: сервер, маршруты, контроллеры

### 5.1 server.js (PostgreSQL, порт 3000)
1. Загружает `.env` (`dotenv`).
2. Создаёт Express-приложение, подключает CORS (`origin` из `config/allowedOrigins.js`, `credentials: true`) и `express.json()`.
3. Создаёт HTTP-сервер (`http.createServer`), прикрепляет Socket.IO (`initPostgresSocket(server)`), сохраняет через `app.set('io', io)` — контроллеры берут io через `req.app.get('io')`.
4. Подключает роутеры: `/orders`, `/restaurants`, `/couriers`, `/auth`.
5. `GET /` — проверка доступности API.
6. Обработчики: неизвестный маршрут → `404 { error: "Маршрут не найден" }`; ошибки → `500 { error: "Внутренняя ошибка сервера" }`.
7. Слушает порт `process.env.PORT || 3000`.

`server-mongo.js` analogous: порт `3001`, префикс `/mongo` для маршрутов, `initMongoSocket`, подключается к Mongo через `connectDB()` перед `server.listen(3001)`.

### 5.2 Порядок проверки прав на маршрутах заказов

`routes/orderRoutes.js`: весь роутер обёрнут в `authMiddleware` (требуется JWT → `req.user`).

| Метод | Путь | Middleware | Контроллер | Доступ |
|---|---|---|---|---|
| GET | `/orders` | auth | `getAllOrders` | любой авторизованный (клиент видит только свои заказы через `userId`) |
| GET | `/orders/stats?period=7d\|30d\|90d\|all` | auth + isAdmin | `getOrderStats` | только админ |
| GET | `/orders/:id` | auth | `getOrderById` | админ — любой; клиент — только свой (`userId`), иначе `403` |
| POST | `/orders` | auth | `createOrder` | любой авторизованный; `userId` проставляется из токена |
| PUT | `/orders/:id` | auth + isAdmin | `updateOrder` | только админ (полное обновление) |
| PATCH | `/orders/:id/status` | auth + isAdmin | `updateOrderStatus` | только админ |
| DELETE | `/orders/:id` | auth + isAdmin | `deleteOrder` | только админ |

`middleware/auth.js`: читает заголовок `Authorization: Bearer <JWT>`, проверяет через `jwt.verify(JWT_SECRET)`, кладёт `{id, email, role}` в `req.user`. При отсутствии/неверном/просроченном токене → `401`.

`middleware/isAdmin.js`: требует `req.user` (иначе `401`) и `role === 'admin'` (иначе `403`).

### 5.3 Аутентификация (`routes/auth.js`)

- `POST /auth/register`: валидирует email/пароль (пароль ≥ 6 символов), проверяет уникальность email (`409`), хеширует пароль `bcrypt.hash(password, 10)`, создаёт пользователя с ролью `user`; **первый зарегистрированный получает роль `admin`**. Ответ `201` с `{id, email, role}`.
- `POST /auth/login`: ищет пользователя по email, `bcrypt.compare`, выдаёт JWT `jwt.sign({id, email, role}, JWT_SECRET, { expiresIn: '8h' })`.
- `GET /auth/profile` (требует JWT): возвращает `{id, email, role}` текущего пользователя (`404`, если удалён).

На ответ `401` от Axios (`api.js` / `mongoApi.js`) клиент удаляет токен иディспатчит событие `auth:expired` → `App.jsx` разлогинивает пользователя.

### 5.4 Контроллер заказов PostgreSQL (`controllers/orderController.js`)

Функции:
- `getAllOrders(req, res)` — `Order.findAll({ where: buildWhere(...), order: buildOrder(...) })`. `buildWhere` добавляет `where.userId = Number(user.id)` для не-админов, фильтры `?status=` и `?search=` (по имени/телефону/адресу/ресторану). Сортировка по `createdAt`, цене, имени клиента.
- `getOrderStats(req, res)` — аналитика за период `?period=7d|30d|90d|all`: общее число, валовая и чистая выручка (без отмен), средний чек, разбивка по статусам, топ-5 ресторанов, распределение по часам, дневная/месячная динамика и сравнение с предыдущим периодом. Расчёт вынесен в общий модуль `config/analytics.js`.
- `getOrderById(req, res)` — `findByPk`; если не владелец и не админ → `403`.
- `createOrder(req, res)` — валидация обязательных полей, `items` (непустой массив), `totalPrice` (≥ 0). `normalizeItems` принимает строки или объекты `{name, quantity, price}`. `userId` = `null` для админа, иначе `Number(req.user.id)`. Статус: админ может передать свой, иначе `DEFAULT_STATUS` («В обработке»). Создаёт заказ, публикует событие `created`.
- `updateOrder(req, res)` — полное обновление, требует все поля, валидация, `order.update()`, событие `updated`.
- `updateOrderStatus(req, res)` — быстрая смена только статуса (`PATCH /:id/status`), событие `updated`.
- `deleteOrder(req, res)` — `order.destroy()`, событие `deleted`.

Вспомогательные: `normalizeItems(items)`, `parsePrice(value)`, `calculateItemsTotal(items)`, `resolveTotal(items, providedTotal)` (сумма по позициям, иначе переданная клиентом), `buildWhere`, `buildOrder`, `notify(req, payload)` — `io.to('postgres-orders').emit('order notification', {...})`.

### 5.5 Контроллер заказов MongoDB (`mongo/controllers/orderController.js`)

Аналогичные функции под префиксом `/mongo/orders`:
- `getAllOrders` — `Order.find(filter).sort(...)`, не-админ получает `filter.userId = Number(req.user.id)`.
- `getOrderStats` — выборка Mongo с фильтром по `createdAt` и расчёт через общий `config/analytics.js`; контракт ответа полностью совпадает с PostgreSQL.
- `getOrderById` — проверка `mongoose.isValidObjectId` (`400` при неверном), `404` при отсутствии, `403` при чужом заказе.
- `createOrder` — `Order.create(...)`, `userId` из токена, статус по умолчанию `DEFAULT_STATUS`, `totalPrice` считается сервером по позициям (`calculateTotal`). Ответ `{message, order}`.
- `updateOrder` — `findByIdAndUpdate(..., {new: true, runValidators: true})`, пересчёт суммы.
- `updateOrderStatus` — смена статуса.
- `deleteOrder` — `findByIdAndDelete`.
- `updateOrderItem(orderId, itemId, quantity)` — `PATCH /mongo/orders/:id/items/:itemId`, меняет только количество вложенного товара, **пересчитывает `totalPrice`**, событие `updated`.

Модель Mongo (`mongo/models/Order.js`): поля `customerName, phone, address, deliveryComment, restaurant, status (enum 5 вариантов, default 'В обработке'), items (массив вложенных документов {_id, name, quantity, price}), totalPrice, userId, createdAt/updatedAt`. `_id` — строковый ObjectId.

### 5.6 Модели и миграции (PostgreSQL)

- `models/order.js` — таблица `orders`: `userId` (INTEGER, nullable, FK на `Users.id`), `customerName`, `phone`, `address`, `deliveryComment`, `restaurant`, `items` (JSON), `totalPrice` (DECIMAL(10,2)), `status` (default 'В обработке'), `createdAt/updatedAt`.
- Миграция `20261210213000-add-user-id-to-orders.js` — добавляет колонку `userId` и индекс `orders_user_id` (`references: model 'Users'`).
- `models/user.js` — таблица `Users`: `email` (уникально), `passwordHash`, `role` (default `user`).
- Миграции выполняются через `npx sequelize-cli db:migrate` (`config/config.json` выбирает среду по `NODE_ENV`, `.sequelizerc` задаёт пути).

---

## 6. Frontend: компоненты и поток данных

### 6.1 `client/src/App.jsx`
Управляет сессией и отображает оболочку. Состояния: `user`, `checking`, `database` ('postgres'/'mongo' из `?db=` или `localStorage`), `section` ('orders'/'analytics'), `theme` (dark/light), `feedOpen`, `unread`, `menuOpen`, форма входа/регистрации (`mode`, `email`, `password`, `error`, `message`, `loading`).

Функции:
- `useEffect` при загрузке: читает `token` из `localStorage`, вызывает `fetchProfile()`; при успехе `setUser(response.data)`, при ошибке удаляет токен; сбрасывает `checking`.
- `handleSubmit(event)` — вход (`loginUser`, сохраняет токен, загружает профиль) или регистрация (`registerUser`, переключает на вход).
- `handleLogout()` — удаляет токен, сбрасывает пользователя, форму, счётчик未прочитанных.
- Слушает событие `auth:expired` → разлогинивание.

Ветвление рендера:
1. `checking` — экран загрузки (спиннер «Проверка авторизации…»).
2. `!user` — страница входа/регистрации (форма с валидацией HTML, алерты ошибки/успеха, переключение режима).
3. `user.role !== 'admin'` — `<CustomerOrders ...>` — личный кабинет клиента.
4. Администратор — `<div className="app-shell">`:
   - шапка: бренд, переключатель БД (PostgreSQL/MongoDB, виден только админу), навигация секций (Заказы / Аналитика), смена темы, колокол событий с бейджем `unread`, чип пользователя (email + роль), кнопка Выйти, бургер-меню.
   - основное содержимое: `Orders`/`MongoOrders` (через `OrderWorkspace`) или `Dashboard`.
   - нижняя мобильная навигация.
   - `<Notifications ...>` — всегда смонтирован для админа, вне блока `showOrders`.

### 6.2 Единый адаптер хранилищ (`client/src/lib/apiAdapter.js`)

`ADAPTERS = { postgres: postgresAdapter, mongo: mongoAdapter }`, `getAdapter(database)` возвращает нужный. Каждый адаптер реализует одинаковый контракт:
- `list(params, config)` — получить заказы
- `stats(params, config)` — статистика за период (params: `{ period }`)
- `create(payload)` — создать заказ
- `update(id, payload)` — обновить заказ
- `setStatus(id, status)` — сменить статус
- `remove(id)` — удалить заказ

Таким образом экраны заказов (`OrderWorkspace`, `CustomerOrders`) и `Dashboard` не зависят от выбора БД — меняется только адаптер.

### 6.3 Клиентские HTTP-функции

`client/src/api.js` (PostgreSQL, `baseURL = VITE_API_URL || http://localhost:3000`):
- Axios-инстанс с request-interceptor (Bearer токен из `localStorage`) и response-interceptor (при `401` удаляет токен и диспатчит `auth:expired`).
- Функции: `fetchOrders(params, config)`, `fetchOrderStats(params, config)`, `addOrder(order)`, `updateOrder(id, order)`, `updateOrderStatus(id, status)`, `deleteOrder(id)`, `fetchRestaurants`, `addRestaurant`, `updateRestaurant`, `deleteRestaurant`, `fetchCouriers`, `addCourier`, `updateCourier`, `deleteCourier`, `loginUser(data)`, `registerUser(data)`, `fetchProfile()`.

`client/src/mongoApi.js` (MongoDB, `baseURL = VITE_MONGO_API_URL || http://localhost:3001/mongo`): те же функции с префиксом `fetchMongo…`/`addMongo…` и additionally `updateMongoOrderItem(orderId, itemId, quantity)` (`PATCH /orders/:id/items/:itemId`), а также функции справочников ресторанов/курьеров.

### 6.4 Админ-панель заказов (`client/src/components/OrderWorkspace.jsx`)

Получает `database`, использует `getAdapter(database)`. Состояния: `orders`, `loading/refreshing`, `error`, `notice`, `search`, `statusFilter` ('all' | статус), `sort` (из `SORT_OPTIONS`), модалка (`modal`), `formError`, `saving`, `confirmOrder` (подтверждение удаления), `busyKey`.

Функции:
- `load({silent, signal})` — `adapter.list(...)`, обработка отмены запроса (`ERR_CANCELED`), ошибка через `errorMessage`.
- `useEffect` — первичная загрузка с `AbortController` (отмена при размонтировании).
- Слушает `window 'orders:changed'` (фильтр по `event.detail.database`) → silenzно перезагружает список.
- `summary` (memo): всего, выручка, средний чек, количество «в работе».
- `statusCounts` (memo): разбивка по статусам.
- `visibleOrders` (memo): фильтр по статусу + поиск по имени/телефону/адресу/ресторану/комментарию/названиям позиций + сортировка (новые/старые/цена ↓/↑/клиент).
- `openCreate()` / `openEdit(order)` — открывают `OrderModal` (создание / редактирование через `orderToForm`).
- `handleSave(form)` — `adapter.create` или `adapter.update` с `buildOrderPayload(form)`, затем перезагрузка списка.
- `handleStatusChange(order, status)` — оптимистичное обновление в списке, `adapter.setStatus(key, status)`, откат при ошибке.
- `handleDelete()` — через `ConfirmDialog` (подтверждение), `adapter.remove(key)`, фильтрация из списка.
- `resetFilters()` — сброс поиска/фильтра/сортировки.

Вёрстка: KPI-сетка (всего, выручка, средний чек, в работе), панель инструментов (поиск, сортировка, кнопки статусов со счётчиками), карточки заказов (№, сумма, клиент, телефон, ресторан, адрес, дата, состав позиций, комментарий курьеру, селект статуса, кнопки Изменить/Удалить), скелетоны загрузки, пустое состояние.

### 6.5 Форма заказа (`client/src/components/OrderModal.jsx`)

Props: `mode` ('create'/'edit'), `initialForm`, `saving`, `error`, `showStatus`, `onClose`, `onSubmit`.

- Состояние формы (`customerName`, `phone`, `restaurant`, `address`, `deliveryComment`, `status`, `items: [{name, quantity, price}]`).
- `updateField(name, value)`, `updateItem(index, field, value)`, `addItem()`, `removeItem(index)` (запрещено удалять последнюю позицию).
- `handleSubmit(event)` — `validateOrderForm(form)`; при ошибке показывает в модалке, иначе `onSubmit(form)`.
- Закрытие по клику вне модалки, по клавише `Escape` (если не сохранение), `document.body.style.overflow = 'hidden'` во время открытия.
- Подвал: итоговая сумма (`formTotal`), кнопки Отмена / Создать заказ / Сохранить изменения со спиннером.

### 6.6 Личный кабинет клиента (`client/src/CustomerOrders.jsx`)

Props: `user`, `database`, `theme`, `onToggleTheme`, `onLogout`.

- Заголовок «Личный кабинет», чип «Клиент», смена темы, выход.
- KPI: всего заказов, в работе, доставлено, потрачено (BYN).
- Кнопки Обновить / Новый заказ (открывает `OrderModal` с `mode="create"`, `showStatus={false}`).
- Список «История заказов» — только свои заказы (фильтрация на сервере по `userId`), карточки с рестораном, адресом, датой, составом, комментарием, статусом, количеством позиций.
- Пустое состояние с кнопкой оформить первый заказ.
- Уведомление об успешном оформлении (самоуничтожается через 4.2 сек), алерт ошибки с кнопкой «Повторить».

### 6.7 Аналитика (`client/src/Dashboard.jsx`)

Props: `database`, `onOpenOrders`.

- Загружает `adapter.stats({ period })` и `adapter.list()` параллельно (`Promise.allSettled`), слушает `orders:changed` и дополнительно обновляется раз в 60 секунд.
- Переключатель периода: 7/30/90 дней и всё время; метрика графика: заказы или выручка.
- KPI с дельтой к предыдущему периоду: чистая выручка, заказы, средний чек, процент отмен, доставлено, в работе.
- График динамики по дням/месяцам (SVG, без внешних библиотек) с подсказкой по точке.
- Воронка: создано → принято → кухня → курьер → доставлено, с конверсией между этапами.
- Донат-диаграмма «Доставлено», пиковые часы (24 столбца), топ-5 ресторанов с долей выручки и средним чеком.
- Автоматические инсайты: динамика выручки, пиковый час, лидер по выручке, доля отмен, зависшие заказы.
- Блок «Требуют внимания»: активные заказы без обновления дольше 45 минут.
- Экспорт текущего среза заказов в CSV, кнопка «К заказам», скелетоны и алерты ошибок.

### 6.8 Уведомления (`client/src/Notifications.jsx`)

Props: `database`, `open`, `onClose`, `onUnread`.

- Соединение: `createSocket(database, token)` (socket.io-client, `autoConnect: false`, `auth: {token}`, 5 попыток reconnect с задержкой 1 с). Комната: `postgres-orders` или `mongo-orders`. При `connect` — `socket.emit('join room', room)`.
- Обработчики: `order notification` → `addNotification` (добавляет в начало истории, лимит 30; тост, лимит 4, автоудаление через 5.2 сек; если панель закрыта — `onUnread()`; диспатчит `window 'orders:changed'` для перезагрузки экранов); `user presence` → уведомление типа `presence`.
- Чистка при размонтировании: `leave room`, `removeAllListeners`, `disconnect`, очистка таймеров.
- UI: контейнер тостов (`aria-live="polite"`), ящик «Центр событий» со списком событий (иконка, заголовок, сообщение, время), счётчик событий, кнопка «Очистить историю», пустое состояние.
- `TYPE_META`: created/updated/deleted/presence/default → заголовок, иконка, тон CSS.
- `formatTime(value)` — локальное время `ru-RU` `HH:mm`.

### 6.9 Socket (`client/src/socket.js`)

`createSocket(database, token)` — `io(SOCKET_URLS[database], {...})`. URL: `VITE_SOCKET_POSTGRES_URL` / `VITE_SOCKET_MONGO_URL`, иначе `VITE_API_URL` или `http://localhost:3000` / `http://localhost:3001`.

### 6.10 Помощники форматирования (`client/src/lib/format.js`)

- `ORDER_STATUSES = ['В обработке','Готовится','Доставляется','Доставлен','Отменён']`
- `STATUS_META` — ключ + краткое название для каждого статуса
- `SORT_OPTIONS` — новые/старые/цена ↓/↑/клиент
- `statusKey(status)`, `formatMoney(value)` (ru-RU, 2 знака), `formatMoneyShort`, `formatDateTime(value)` (dd.MM.yy HH:mm), `formatTime(value)` (HH:mm), `plural(count, forms)` (склонения русского)
- `orderNumber(order)` — `id` или последние 6 символов `_id`
- `orderKey(order)` — `id ?? _id` (React-ключ карточки)
- `initials(value)` — инициалы из email
- `roundMoney(value)`, `orderItems(order)` — нормализует позиции (объекты или старые строки) в `{id, name, quantity, price, lineTotal, hasPrice}`
- `EMPTY_ORDER_FORM`, `orderToForm(order)` — заказ → форма (для редактирования, распределение суммы по позициям для старых записей)
- `formTotal(items)` — сумма quantity × price
- `buildOrderPayload(form)` — форма → payload для API (обрезает строки, фильтрует пустые позиции, считает `totalPrice`)
- `validateOrderForm(form)` — проверка обязательных полей, минимум одна позиция, целое количество ≥ 1, цена ≥ 0; возвращает строку ошибки или ''
- `errorMessage(error, fallback)` — извлекает серверное сообщение из Axios-ошибки

---

## 7. Роли и разделение доступа

- Регистрация создаёт роль `user`; **первый зарегистрированный пользователь — `admin`** (в `routes/auth.js` через `User.count() === 0`).
- Администратор: видит все заказы обеих БД, статистику, может создавать/редактировать/удалять любые заказы, менять статус, переключать БД, открывает аналитику. Не видит переключатель БД и не попадает в кабинет клиента.
- Клиент (`role === 'user'`): только свои заказы (сервер подставляет `userId` из JWT), может создавать заказы через кабинет, не видит админ-функции (удаление, полное редактирование, смена статуса, статистику, переключатель БД).
- `getOrderById` для не-админа возвращает `403`, если `order.userId !== req.user.id`.
- Создание заказа: `userId = null` для админа (заказ без привязки), иначе `Number(req.user.id)`; статус принудительно `DEFAULT_STATUS` для не-админа, админ может задать любой из `ORDER_STATUSES`.

---

## 8. Реaltime (Socket.IO)

Оба backend создают Node HTTP-сервер из Express, прикрепляют Socket.IO **до** `listen()`, сохраняют `io` через `app.set('io', io)`.

- `sockets/postgresSocket.js` → `initPostgresSocket(server)`, комната `postgres-orders`.
- `mongo/sockets/mongoSocket.js` → `initMongoSocket(server)`, комната `mongo-orders`.
- CORS Socket.IO: `http://localhost:5173` (Vite dev) и `http://localhost` (frontend в Docker/nginx).
- Middleware соединения: JWT из `socket.handshake.auth.token`, `jwt.verify(JWT_SECRET)`, требует `role === 'admin'`; иначе `401`/`next(new Error(...))`. Клиент не может присоединиться к чужой комнате (обработчик `join room` принимает только имя комнаты сервера).
- После успешной записи в БД контроллер вызывает `io.to(room).emit('order notification', {action: 'created'|'updated'|'deleted', orderId, message, timestamp})`. Чтение не создаёт событий.
- Клиент (`Notifications.jsx`) подписывается на комнату выбранной БД, показывает тосты/ленту и диспатчит `window 'orders:changed'`, из-за чего `OrderWorkspace`, `CustomerOrders`, `Dashboard` перезагружают данные.

Ограничение: Socket-auth защищает только само соединение; часть HTTP-маршрутов (Mongo, отдельные CRUD PostgreSQL) не имеет auth middleware — не выставлять такой API в недоверенную сеть без доработки.

---

## 9. Docker и переменные среды

`docker-compose.yml` поднимает 5 сервисов. Переменные из корневого `.env`: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `JWT_SECRET`, `CLIENT_ORIGINS`, `VITE_API_URL`, `VITE_MONGO_API_URL`, `VITE_SOCKET_POSTGRES_URL`, `VITE_SOCKET_MONGO_URL`.

- `backend`: `DATABASE_URL = postgresql://…@postgres:5432/…`, `NODE_ENV=production`, команда `sh -c "npx sequelize-cli db:migrate && node server.js"`.
- `mongo-backend`: `MONGO_URI = mongodb://mongodb:27017/food_delivery` (жёстко в compose, корневой `MONGO_URI` не используется в контейнерах), команда `node server-mongo.js`.
- `frontend`: сборка Vite + nginx, порты 80; адреса API/Socket вшиваются на этапе сборки через build-arg → ориентированы на `localhost` посетителя.
- Healthcheck: `postgres` — `pg_isready`, `mongodb` — `mongosh ping`; `depends_on` с `condition: service_healthy`.
- Тома: `postgres_data`, `mongo_data` — данные переживают пересоздание контейнеров; `down -v` удаляет их.

Порты серверов захардкожены (`3000` / `3001` в коде), хотя compose задаёт `PORT=3000` — код не читает `process.env.PORT` (в `server.js` на момент последней проверки используется `Number(process.env.PORT) || 3000`).

---

## 10. Где менять код — сквозная карта

| Задача | Начинать с | Продолжить |
|---|---|---|
| Порт / middleware PostgreSQL API | `server.js` | `routes/`, затем controller |
| Регистрация / вход / профиль | `routes/auth.js` | `models/user.js`, `middleware/auth.js`, `App.jsx` |
| Проверка JWT | `middleware/auth.js` | роуты с authMiddleware |
| Проверка роли администратора | `middleware/isAdmin.js` | `routes/orderRoutes.js`, условие в `App.jsx` |
| Маршрут заказов (PostgreSQL) | `routes/orderRoutes.js` | `controllers/orderController.js` |
| Бизнес-логика заказа (PostgreSQL) | `controllers/orderController.js` | `models/order.js`, миграция, `OrderWorkspace.jsx` |
| Новое поле заказа | новая миграция в `migrations/` | `models/order.js` → controller → `buildOrderPayload` / форма → UI |
| Маршрут заказов (Mongo) | `mongo/routes/orderRoutes.js` | `mongo/controllers/orderController.js` |
| Поля / правила заказа Mongo | `mongo/models/Order.js` | контроллер при необходимости |
| Подключение Mongo | `mongo/config/db.js` | `server-mongo.js`, `MONGO_URI` |
| Клиентская функция API | `client/src/api.js` или `client/src/mongoApi.js` | компонент, вызвавший функцию |
| Единый контракт хранилищ | `client/src/lib/apiAdapter.js` | `ADAPTERS postgres / mongo` |
| Форма / модалка заказа | `client/src/components/OrderModal.jsx` | `lib/format.js` (`buildOrderPayload`, `validateOrderForm`) |
| Админ-панель заказов | `client/src/components/OrderWorkspace.jsx` | `Orders.css` |
| Кабинет клиента | `client/src/CustomerOrders.jsx` | `OrderModal`, `Orders.css` |
| Аналитика | `client/src/Dashboard.jsx` | `Dashboard.css` |
| Уведомления / Socket | `client/src/Notifications.jsx`, `client/src/socket.js` | серверный socket-модуль |
| Docker-сервисы, порты, тома, переменные | `docker-compose.yml` | корневой `.env`, `Dockerfile` |

Порядок для любого поля заказа: **UI state → подготовка payload → клиентская API-функция → route → controller → валидация модели → БД → ответ API → обновление React state → отображение**.

---

## 11. Текущие ограничения и нереализованное

- Административная роль назначается только как «первый зарегистрированный»; отдельного endpoints для выдачи роли админа нет.
- Не все HTTP-маршруты защищены auth middleware (Mongo API полностью открыт; отдельные CRUD-маршруты PostgreSQL не обёрнуты в auth в зависимости от версии роутов).
- Нет скриптов тестирования в `package.json` (backend test отсутствует; frontend есть `lint`/`build`).
- `deliveryComment` есть в модели и форме, но старый create-обработчик PostgreSQL не сохранял его — в текущем контроллере сохраняет.
- Mongo PATCH количества товара пересчитывает `totalPrice` на сервере.
- «Зависшие» заказы определяются по `updatedAt`, а не по отдельной истории статусов; для точного SLA нужна таблица/коллекция `statusHistory`.
- Границы периода и группировка по часам считаются в часовом поясе backend-сервера; при развёртывании в Docker (UTC) время может отличаться от локального.
- Socket-уведомления не обновляют список автоматически без подписки на `orders:changed` (реализовано на экранах заказов и аналитики).
- Адреса API/Socket для браузера ориентированы на `localhost`; при доступе с другого хоста нужно изменить build-arg/VITE-переменные и пересобрать frontend.
- История уведомлений и тосты существуют только в состоянии текущей вкладки; после перезагрузки не восстанавливаются.
- Данные в PostgreSQL и MongoDB не синхронизируются между собой.

---

## 12. Демонстрационные учётные записи (активный Docker-стенд)

- Администратор (создать через `npm run create-admin` или `docker compose exec backend node scripts/create-admin.js`): `admin@food.local` / `admin12345`.
- Пользователи (примеры из активного стенда): `anna@example.com` (админ, пароль неизвестен), `user2@example.com`, `anna1@example.com` (локальный Postgres); в Docker — `anna@example.com`, `anna@exemple.com`, `anna5@exemple.com`.

Регистрация любого нового пользователя в пустой базе делает его администратором (первый пользователь → `role: admin`).
