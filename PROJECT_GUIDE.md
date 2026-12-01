# Руководство по проекту Food Delivery

Документ описывает фактическое устройство проекта и его текущее поведение, чтобы по нему можно было ориентироваться при дальнейшей разработке. В проекте есть два отдельных API заказов: PostgreSQL/Sequelize и MongoDB/Mongoose. Это описание существующего кода, а не список уже реализованных возможностей: отмеченные ниже ограничения и несовпадения пока присутствуют в проекте.

## 1. Что это за приложение

Food Delivery — веб-приложение для управления заказами доставки еды:

- **Клиент:** React 19, Vite, JavaScript и Axios. Администратор входит в систему, просматривает заказы, создаёт, редактирует и удаляет их.
- **Сервер PostgreSQL:** Node.js, Express 5 в `server.js`. Предоставляет API авторизации и заказов.
- **Сервер MongoDB:** отдельный Express-сервер в `server-mongo.js`, слушает порт `3001` и подключается через Mongoose.
- **Хранилище:** PostgreSQL через Sequelize 6 и MongoDB через Mongoose. Это разные базы с отдельными моделями, маршрутами и серверами; записи не синхронизируются между ними.
- **Realtime:** оба сервера создают Socket.IO на своём HTTP server. Администраторы в комнате соответствующей базы получают уведомления при изменениях заказов и события присутствия других администраторов.
- **Авторизация:** пароль хранится в виде bcrypt-хеша; после входа клиент получает JWT и сохраняет его в `localStorage`.

Основной путь запроса:

```text
React-компонент
  -> client/src/api.js или mongoApi.js (Axios)
  -> Express route выбранного backend
  -> middleware (если подключено к маршруту)
  -> controller / обработчик
  -> Sequelize model -> PostgreSQL
     либо
  -> Mongoose model -> MongoDB
  -> controller публикует Socket.IO event после CRUD
  -> Notifications.jsx обновляет историю и всплывающие уведомления
```

## 2. Структура репозитория

```text
food-delivery/
├── server.js                 # запуск Express API
├── package.json              # зависимости и команды backend
├── .sequelizerc              # пути для sequelize-cli
├── .env                      # локальная конфигурация, не коммитится
├── config/
│   └── config.json           # настройки Sequelize по средам
├── controllers/
│   └── orderController.js    # CRUD-логика заказов
├── middleware/
│   ├── auth.js               # проверка JWT
│   └── isAdmin.js            # проверка роли admin
├── migrations/               # создание/изменение таблиц
├── models/
│   ├── index.js              # подключение Sequelize и загрузка моделей
│   ├── order.js              # модель Order
│   └── user.js               # модель User
├── routes/
│   ├── auth.js               # регистрация, вход, профиль
│   └── orderRoutes.js        # HTTP-маршруты заказов
├── sockets/
│   └── postgresSocket.js     # Socket.IO для PostgreSQL
├── seeders/
│   └── 20260921210032-demo-orders.js
├── server-mongo.js           # отдельный API MongoDB, порт 3001
├── mongo/
│   ├── config/db.js          # подключение Mongoose по MONGO_URI
│   ├── models/Order.js       # схема Mongo-заказа и вложенных товаров
│   ├── routes/orderRoutes.js # маршруты /mongo/orders
│   ├── controllers/
│   │   └── orderController.js # Mongo CRUD и изменение количества товара
│   └── sockets/
│       └── mongoSocket.js    # Socket.IO для MongoDB
└── client/
    ├── package.json          # зависимости и команды frontend
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx          # точка входа React
        ├── App.jsx           # вход/регистрация и выбор БД
        ├── Orders.jsx        # список и форма заказов PostgreSQL
        ├── MongoOrders.jsx   # список и форма заказов MongoDB
        ├── Notifications.jsx # realtime-подписка и UI уведомлений
        ├── socket.js         # Socket.IO client factory для обоих серверов
        ├── api.js            # HTTP-функции PostgreSQL/auth
        ├── mongoApi.js       # HTTP-функции MongoDB
        ├── index.css
        ├── App.css
        ├── Orders.css
        ├── notification.css
        └── MongoOrders.css
```

`node_modules/` и `client/node_modules/` — установленные зависимости, не исходный код приложения. Файл `client/README.md` — оставшаяся стандартная инструкция шаблона React + Vite; актуальное описание проекта находится здесь.

## 3. Запуск и конфигурация

Для разработки PostgreSQL API, MongoDB API и клиент запускаются отдельно. Если тестируется только один вариант хранения заказов, нужен только соответствующий API; авторизация и PostgreSQL-часть используют сервер на 3000.
Socket.IO запускается вместе со своим backend на тех же портах — отдельных команд запуска Socket.IO нет.

```powershell
# Терминал 1, из корня: API PostgreSQL и авторизация, порт 3000
npm install
npm run dev

# Терминал 2, из корня: API MongoDB, порт 3001
node server-mongo.js

# Терминал 3, из client/: frontend Vite
cd client
npm install
npm run dev
```

Другие команды:

```powershell
# Backend из корня
npm start                 # node server.js

# Frontend из client/
npm run build             # production-сборка в client/dist
npm run preview           # локальный просмотр production-сборки
npm run lint               # ESLint
```

`server.js` слушает порт `3000`, а `server-mongo.js` — порт `3001`. PostgreSQL/auth-клиент использует `import.meta.env.VITE_API_URL` как Axios `baseURL`. Mongo-клиент в `client/src/mongoApi.js` пока жёстко настроен на `http://localhost:3001/mongo`; Vite proxy не настроен. Серверные переменные окружения: `DATABASE_URL`, `JWT_SECRET` и `MONGO_URI`. Для Vite переменная должна быть доступна самому клиенту, например через `client/.env.local`:

```dotenv
VITE_API_URL=http://localhost:3000
```

После изменения переменных Vite нужно перезапустить. Не помещайте секреты в переменные с префиксом `VITE_`: такие значения встраиваются в frontend-сборку и доступны браузеру. Сервер MongoDB подключается к базе до запуска HTTP listener; без корректной `MONGO_URI` его API не стартует.

`config/config.json` выбирает `DATABASE_URL` для development, test и production; во всех трёх случаях диалект — PostgreSQL. `models/index.js` выбирает среду по `NODE_ENV` (по умолчанию `development`) и инициализирует Sequelize. `.sequelizerc` задаёт CLI пути к конфигурации, моделям, миграциям и seed-файлам.

Команды миграций/seed запускаются из корня:

```powershell
npx sequelize-cli db:migrate
npx sequelize-cli db:migrate:undo
npx sequelize-cli db:seed:all
npx sequelize-cli db:seed:undo:all
```

Для начала работы БД должна быть создана и доступна через `DATABASE_URL`; примените миграции до запуска сценариев, которые читают или записывают данные. Не запускайте `db:seed:undo:all` на базе, где нужно сохранить заказы: `down` демо-seed удаляет все строки таблицы `orders`.

## 4. Backend: сервер и маршрутизация

`server.js` загружает переменные окружения, создаёт Express-приложение, включает CORS и JSON-разбор тела запроса, подключает роутеры и запускает сервер:

```js
app.use(cors());
app.use(express.json());
app.use('/orders', orderRoutes);
app.use('/auth', authRoutes);
app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});
```

После роутеров зарегистрированы два обработчика:

- неизвестный URL возвращает `404` и JSON `{ "error": "Маршрут не найден" }`;
- обработчик ошибок Express логирует stack и возвращает `500` с общим сообщением.

JSON middleware подключён в `server.js` дважды. На работу приложения это не добавляет отдельной функции; если будете менять цепочку middleware, оставьте одно подключение.

### API заказов

Префикс всех маршрутов — `/orders`.

| Метод и путь | Что делает | Доступ сейчас |
|---|---|---|
| `GET /orders` | Возвращает все заказы (`Order.findAll`) | Требуются JWT и роль `admin` |
| `GET /orders/:id` | Возвращает один заказ по первичному ключу | Маршрут не подключён к auth middleware |
| `POST /orders` | Создаёт заказ | Маршрут не подключён к auth middleware |
| `PUT /orders/:id` | Полностью обновляет заказ | Маршрут не подключён к auth middleware |
| `DELETE /orders/:id` | Удаляет заказ | Маршрут не подключён к auth middleware |

Маршруты объявлены в `routes/orderRoutes.js`. Только список обёрнут в `authMiddleware` и `isAdmin`. Это важно учитывать при дальнейшей работе с правами и клиентом: наличие JWT в запросе само по себе не защищает маршрут, если middleware не добавлено в маршрут.

### Формат заказа и проверки

Поля модели `Order` (`models/order.js`):

| Поле | Тип Sequelize | Обязательное | Примечание |
|---|---|---:|---|
| `id` | автоматически создаваемый integer PK | — | Добавляется Sequelize/миграцией |
| `customerName` | `STRING` | да | Имя клиента |
| `phone` | `STRING` | да | Телефон |
| `address` | `STRING` | да | Адрес доставки |
| `deliveryComment` | `STRING` | нет | Комментарий курьеру |
| `restaurant` | `STRING` | да | Название ресторана |
| `items` | `JSON` | да | В интерфейсе ожидается массив названий |
| `totalPrice` | `DECIMAL(10, 2)` | да | Клиент отправляет неотрицательное число |
| `status` | `STRING` | да | По умолчанию `В обработке` |
| `createdAt`, `updatedAt` | `DATE` | да | Автоматические timestamp Sequelize |

`controllers/orderController.js` экспортирует пять обработчиков:

- `getAllOrders(req, res)` — запрашивает `Order.findAll()`, возвращает массив с кодом `200`; при ошибке пишет её в лог и возвращает `500`.
- `getOrderById(req, res)` — приводит `req.params.id` к `Number`, ищет `findByPk`; если записи нет — `404`, иначе `200`; прочие ошибки — `500`.
- `createOrder(req, res)` — извлекает данные из тела, проверяет наличие обязательных полей, что `items` — массив, а `totalPrice` — неотрицательное число; создаёт запись и возвращает её с `201`. Если `status` не передан, использует `В обработке`.
- `updateOrder(req, res)` — сначала ищет заказ, затем требует полный набор полей, валидирует `items` и `totalPrice`, вызывает `order.update()` и возвращает обновлённую запись с `200`. Это полное обновление, а не частичное.
- `deleteOrder(req, res)` — ищет запись, возвращает `404`, если её нет; иначе вызывает `destroy()` и отвечает `200` с сообщением и удалённым объектом.

Типичный запрос создания:

```json
{
  "customerName": "Анна Иванова",
  "phone": "+375291234567",
  "address": "Минск, ул. Ленина, 10",
  "restaurant": "Pizza House",
  "items": ["Пицца Маргарита", "Кола"],
  "totalPrice": 28.5,
  "status": "В обработке"
}
```

Текущие нюансы контракта:

- `createOrder` не извлекает и не сохраняет `deliveryComment`, хотя поле есть в модели и принимается при `updateOrder`.
- `updateOrder` требует все поля, включая `status`; отправить только одно изменяемое поле нельзя.
- Проверка цены в контроллере требует JavaScript `number`. Значения из обычного JSON должны быть числом, не строкой.
- `items` хранится как JSON и в UI представляется строкой через запятую, которая преобразуется в массив.
- допустимые статусы жёстко представлены в форме тремя вариантами, но сервер отдельно не проверяет список допустимых значений.

## 5. Регистрация, вход и JWT

Auth API описан в `routes/auth.js`:

| Метод и путь | Назначение |
|---|---|
| `POST /auth/register` | Создать пользователя |
| `POST /auth/login` | Проверить пароль и выдать JWT |
| `GET /auth/profile` | Получить id, email и роль текущего пользователя; требует JWT |

`POST /auth/register`:

1. читает `email` и `password`;
2. возвращает `400`, если одного из них нет;
3. проверяет существование email (`409`, если занят);
4. вычисляет bcrypt-хеш с cost factor `10`;
5. создаёт пользователя с ролью `user`;
6. отвечает `201`, возвращая безопасные поля пользователя, но не хеш.

`POST /auth/login` проверяет наличие данных (`400`), ищет пользователя по email, сравнивает пароль с `passwordHash` через `bcrypt.compare`. При неверных данных отвечает `401`; при успехе формирует JWT сроком на один час:

```js
const token = jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: '1h' }
);
```

`GET /auth/profile` пропускает запрос через `authMiddleware`, затем загружает пользователя по `req.user.id` и ограничивает набор возвращаемых полей `id`, `email`, `role`. Если запись удалена — `404`.

`middleware/auth.js` извлекает заголовок `Authorization` и ожидает в нём схему `Bearer`, за которой передан JWT. Он проверяет наличие заголовка и формат, вызывает `jwt.verify` с `JWT_SECRET`, кладёт декодированные данные в `req.user` и вызывает `next()`. Отсутствующий, неверно оформленный, недействительный или просроченный токен приводит к `401`.

`middleware/isAdmin.js` должен выполняться после `authMiddleware`: без `req.user` вернёт `401`, с ролью не `admin` — `403`, иначе продолжит обработку. Регистрация всегда создаёт роль `user`; назначение администратора в текущем API отсутствует.

Ошибки в auth-роутах обрабатываются локально: ответ `500` содержит `error.message`. При изменении API учитывайте, что это поведение отличается от общих обработчиков ошибок `server.js`.

## 6. Модели, миграции и начальные данные

`models/index.js`:

1. читает конфигурацию среды из `config/config.json`;
2. создаёт экземпляр Sequelize на основе `DATABASE_URL`;
3. находит JavaScript-файлы моделей в `models/`;
4. вызывает экспорт каждой модели с Sequelize и `DataTypes`;
5. вызывает `associate`, если модель его объявляет;
6. экспортирует модели и объекты `sequelize`/`Sequelize`.

`models/user.js` описывает таблицу `Users` с полями `email`, `passwordHash` и `role`. Email обязателен и уникален на уровне модели, парольный хеш обязателен, роль обязательна и по умолчанию `user`. Ассоциаций у `User` сейчас нет.

`models/order.js` описывает таблицу `orders`; ассоциаций и связи заказа с пользователем сейчас нет.

Миграции выполняются по временным именам в порядке:

1. `20260921205135-create-order.js` создаёт `orders` и основные поля заказа;
2. `20260921210256-add-delivery-comment-to-orders.js` добавляет nullable `deliveryComment`;
3. `20261005200502-create-user.js` создаёт `Users`.

У каждой миграции есть `up` для применения и `down` для отката. Перед изменением модели БД создайте соответствующую миграцию: правка только модели не меняет уже существующую таблицу.

`seeders/20260921210032-demo-orders.js` добавляет три демонстрационных заказа. Его `down` удаляет все записи из `orders`, а не только конкретные демо-записи.

Есть важное расхождение схемы: миграция `Users` не объявляет `email`, `passwordHash` и `role` как `NOT NULL`, не задаёт уникальность email и не задаёт default для роли, хотя модель объявляет эти ограничения. Если база уже создана этой миграцией, свойства модели не исправят ограничения базы автоматически. Согласуйте схему миграцией при необходимости.

## 7. Frontend: точка входа, сессия и страницы

`client/src/main.jsx` находит `<div id="root">` из `client/index.html` и монтирует `<App />` внутри React `StrictMode`. Общие CSS-правила находятся в `index.css`.

`App.jsx` управляет входом и экраном заказов. Его состояния:

- `user` — профиль текущего пользователя или `null`;
- `showOrders` — показывать ли компонент заказов;
- `checking` — идёт ли первичная проверка сохранённой сессии;
- `mode` — `login` либо `register`;
- `email`, `password` — значения формы;
- `error`, `message` — обратная связь;
- `loading` — отправляется форма.

Логика и функции `App`:

- `useEffect` один раз при загрузке читает `token` из `localStorage`. Если он есть, запрашивает профиль через `fetchProfile`; при ошибке удаляет токен; затем завершает состояние `checking`.
- `handleSubmit(event)` отменяет браузерную отправку формы. В режиме входа вызывает `loginUser`, сохраняет полученный токен и загружает профиль. В режиме регистрации вызывает `registerUser`, переключает экран на вход и показывает сообщение. Ошибку API показывает пользователю; `loading` сбрасывает в `finally`.
- `handleLogout()` удаляет токен, очищает пользователя и поля формы.
- Пока проверяется сессия, показывается сообщение о проверке.
- Для пользователя с ролью не `admin` показывается экран «Доступ ограничен» с кнопкой выхода.
- Для администратора показывается верхняя панель с email, кнопками скрытия/показа заказов и выхода; список монтируется условно.
- Если пользователя нет, показывается форма входа/регистрации.

Пример ветвления после получения профиля:

```jsx
if (user) {
  if (user.role !== 'admin') {
    return <AccessDenied onLogout={handleLogout} />;
  }
  return showOrders ? <Orders /> : null;
}
return <LoginOrRegisterForm />;
```

Это упрощённый фрагмент для объяснения, не буквальная разметка файла: в самом `App.jsx` разметка и стили написаны непосредственно внутри компонента.

`Orders.jsx` отвечает за CRUD-интерфейс. Его основные состояния — массив `orders`, состояния загрузки/ошибки/уведомления, значения `form`, `editingId` и `saving`.

- `loadOrders(signal)` запрашивает `GET /orders`, сохраняет массив и выставляет ошибку при сбое. Отменённый Axios-запрос не показывается как ошибка.
- `useEffect` создаёт `AbortController`, загружает список при монтировании и отменяет запрос при размонтировании.
- `handleChange(event)` обновляет поле формы по `name`.
- `resetForm()` возвращает форму к `emptyForm` и выходит из режима редактирования.
- `prepareOrder()` разбивает `items` по запятым, обрезает пробелы, удаляет пустые позиции и превращает цену в `Number`.
- `handleSubmit(event)` предотвращает отправку браузером и блокирует повторную отправку во время сохранения. Для нового заказа временно добавляет запись с временным id (optimistic UI), затем заменяет её ответом сервера или удаляет при ошибке. Для редактирования сначала оптимистично обновляет запись, затем сохраняет ответ сервера либо восстанавливает прежнее значение.
- `handleEdit(order)` заполняет форму выбранным заказом и переключает её в режим редактирования.
- `handleDelete(id)` оптимистично убирает заказ, вызывает DELETE; в случае ошибки добавляет сохранённую запись обратно.

Форма принимает имя, телефон, адрес, ресторан, строку товаров через запятую, цену и статус. Данные заказа выводятся карточками; для каждой карточки доступны редактирование и удаление. Ошибку загрузки можно повторить кнопкой.

`client/src/api.js` создаёт общий Axios-инстанс с `baseURL: import.meta.env.VITE_API_URL`. Request interceptor читает токен из `localStorage` и добавляет его как Bearer-токен. Экспортируемые функции — тонкие соответствия API:

```js
fetchOrders(config)       // GET    /orders
addOrder(order)           // POST   /orders
updateOrder(id, order)    // PUT    /orders/:id
deleteOrder(id)           // DELETE /orders/:id
loginUser(data)           // POST   /auth/login
registerUser(data)        // POST   /auth/register
fetchProfile()            // GET    /auth/profile
```

`Orders.css` задаёт стили формы, карточек, уведомлений и индикатора загрузки. `App.css` присутствует, но текущая разметка `App.jsx` использует объект `styles` непосредственно и не импортирует этот файл. В `client/src/assets/` находятся ресурсы шаблона Vite/React и `hero.png`; логика приложения от них не зависит.

## 8. Практические сценарии развития

### Добавить поле заказа

Для полноценного изменения нужно пройти весь поток данных:

1. Добавить поле в модель `models/order.js`.
2. Создать migration с `addColumn` и обратным `removeColumn` в `down`.
3. При необходимости включить поле в create/update проверки и payload в `controllers/orderController.js`.
4. Добавить его в `emptyForm`, `handleEdit`, `prepareOrder` и JSX-форму/карточку в `client/src/Orders.jsx`.
5. Проверить обе стороны API: создание и полное обновление.

### Добавить новый API endpoint

1. Определить HTTP-метод, путь, формат запроса/ответа и статус-коды.
2. Реализовать обработчик в `controllers/` (для заказов — там же) или в auth-router.
3. Подключить его в `routes/`; явно решить, нужны ли `authMiddleware` и `isAdmin`.
4. Добавить клиентскую функцию в `client/src/api.js`.
5. Вызвать её из React-компонента и обработать загрузку, успешный ответ и ошибку.

### Добавить роль или администраторский сценарий

Проверьте одновременно регистрацию, модель и миграцию пользователя, содержимое JWT, middleware доступа и ветвление UI в `App.jsx`. Сейчас регистрация не может назначить роль `admin`.

## 9. Текущие пробелы, которые важно не принять за реализованное поведение

- В проекте не обнаружены скрипты тестирования в `package.json`; backend-манифест содержит только `start`/`dev`, frontend — `dev`/`build`/`lint`/`preview`.
- В Vite-конфигурации не настроен proxy на backend. Если `VITE_API_URL` не задан, нужно проверить, куда Axios отправляет относительные URL; для локальной разработки задайте переменную явно.
- Список заказов требует администратора, но остальные маршруты заказов не включают авторизационные middleware.
- Пользовательская регистрация создаёт только роль `user`; UI заказов доступен только с ролью `admin`.
- Создание заказа пока не сохраняет `deliveryComment`; форма также не содержит этого поля.
- Модель User и миграция User имеют различающиеся ограничения, перечисленные выше.
- В `server.js` `express.json()` установлен дважды.
- Frontend показывает цену в `BYN`; валюта сервером не хранится отдельно, только сумма `totalPrice`.
- При ошибках сетевых операций создания/изменения/удаления компонент использует уведомление, а не общий блок `error`. Удаление выполняется без подтверждения.

При продолжении разработки сначала сверяйте фактический код и миграционную историю с этим документом: руководство фиксирует текущее состояние и должно обновляться, когда меняются API, схема или сценарии интерфейса.

## 10. Второй backend: MongoDB

MongoDB — не режим Sequelize и не дополнительная таблица PostgreSQL. Это отдельное приложение Node.js с отдельным соединением, портом, Mongoose-схемой, контроллерами и HTTP-маршрутами. Frontend переключается между двумя наборами компонентов и отправляет запросы разным серверам.

### Запуск Mongo-сервера и подключение

`server-mongo.js` выполняет последовательность: загрузить `.env` → создать Express app → подключить CORS и `express.json()` → зарегистрировать Mongo-router → подключиться к базе → начать слушать порт `3001`.

```js
app.use(cors());
app.use(express.json());
app.use("/mongo/orders", orderRoutes);

const startServer = async () => {
  try {
    await connectDB();
    app.listen(3001, () => {
      console.log("MongoDB server running on port 3001");
    });
  } catch (error) {
    console.error("Server startup error:", error.message);
    process.exit(1);
  }
};
```

Файл `mongo/config/db.js` экспортирует `connectDB()`:

1. Проверяет, что `process.env.MONGO_URI` задана.
2. Вызывает `mongoose.connect(MONGO_URI)`.
3. При успешном соединении пишет `MongoDB connected`.
4. При ошибке пишет сообщение и завершает процесс с кодом `1`.

Маршрут `GET http://localhost:3001/` в `server-mongo.js` — простая проверка доступности процесса; он не проверяет содержимое коллекции.

Для локального запуска в корневом `.env` должна быть строка подключения MongoDB:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/food_delivery
```

Используйте фактический URI своей базы и не публикуйте его, если он содержит пароль. Для Mongo-сервера нет отдельного npm script: запускайте `node server-mongo.js` из корня проекта.

### Mongo-схема заказа

`mongo/models/Order.js` создаёт Mongoose-модель `Order`. В отличие от PostgreSQL, id документа — строковый Mongo ObjectId (`_id`), а товары — вложенные документы с собственными `_id`.

| Поле | Тип/ограничение | Назначение |
|---|---|---|
| `customerName` | String, required, trim | Имя клиента |
| `phone` | String, required, trim | Телефон |
| `address` | String, required, trim | Адрес доставки |
| `deliveryComment` | String, default `""` | Инструкция курьеру |
| `restaurant` | String, required, trim | Ресторан |
| `items` | массив вложенных `itemSchema`, минимум 1 элемент | Позиции заказа |
| `items[].name` | String, required, trim | Название товара |
| `items[].quantity` | Number, required, минимум 1 | Количество |
| `items[].price` | Number, required, минимум 0 | Цена за одну единицу |
| `totalPrice` | Number, required, минимум 0 | Сумма, передаваемая клиентом |
| `status` | enum из четырёх вариантов | Статус, по умолчанию `В обработке` |
| `createdAt` | Date, default `Date.now` | Дата создания |

Допустимые статусы Mongo-схемы: `В обработке`, `Доставляется`, `Доставлен`, `Отменён`. Mongoose создаёт поля `_id` автоматически; для каждого вложенного товара также создаётся `_id`, используемый PATCH-маршрутом.

Пример документа:

```json
{
  "_id": "665f1a2b3c4d5e6f7890abcd",
  "customerName": "Анна Иванова",
  "phone": "+375291234567",
  "address": "Минск, ул. Ленина, 10",
  "deliveryComment": "Позвонить у подъезда",
  "restaurant": "Pizza House",
  "items": [
    {
      "_id": "665f1a2b3c4d5e6f7890abce",
      "name": "Пицца",
      "quantity": 2,
      "price": 14.25
    }
  ],
  "totalPrice": 28.5,
  "status": "В обработке"
}
```

Сумма на клиенте вычисляется как сумма `quantity * price` для каждого товара. Mongo-схема проверяет, что `totalPrice` — неотрицательное число, но сама не сверяет его с суммой позиций.

### Mongo-маршруты и контроллеры

`mongo/routes/orderRoutes.js` присоединяет обработчики из `mongo/controllers/orderController.js` под префиксом `/mongo/orders`:

| Метод и путь | Функция контроллера | Успех |
|---|---|---|
| `GET /mongo/orders` | `getAllOrders` | `200`, массив документов |
| `GET /mongo/orders/:id` | `getOrderById` | `200`, документ |
| `POST /mongo/orders` | `createOrder` | `201`, `{ message, order }` |
| `PUT /mongo/orders/:id` | `updateOrder` | `200`, `{ message, order }` |
| `DELETE /mongo/orders/:id` | `deleteOrder` | `200`, `{ message, order }` |
| `PATCH /mongo/orders/:id/items/:itemId` | `updateOrderItem` | `200`, `{ message, order }` |

Функции контроллера работают так:

- `getAllOrders(req, res)` делает `Order.find().sort({ createdAt: -1 })`: новые заказы идут первыми. При ошибке возвращает `500` с `message` и текстом ошибки.
- `getOrderById(req, res)` сперва проверяет `mongoose.isValidObjectId(id)`. Неверный формат — `400`, валидный, но отсутствующий документ — `404`, найденный документ — `200`.
- `createOrder(req, res)` передаёт всё тело `req.body` в `Order.create()`. Проверки `required`, `enum`, `min`, trim и массива товаров выполняет Mongoose-схема. Успех — `201`; ошибка валидации/записи — `400`.
- `updateOrder(req, res)` проверяет ObjectId, затем вызывает `findByIdAndUpdate(id, req.body, { new: true, runValidators: true })`. `new: true` просит вернуть уже обновлённый документ; `runValidators` включает schema validators. Не найден — `404`, успех — `200`, ошибка — `400`. Это обновление по содержимому тела; frontend отправляет полную форму заказа.
- `deleteOrder(req, res)` проверяет ObjectId и вызывает `findByIdAndDelete`. Невалидный id — `400`, отсутствующая запись — `404`, удалённая запись возвращается в JSON с кодом `200`.
- `updateOrderItem(req, res)` получает id заказа и товара из URL и `quantity` из тела. Проверяет оба ObjectId и что количество — целое число больше нуля. Затем `findOneAndUpdate` ищет заказ вместе с вложенным `items._id` и меняет только `"items.$.quantity"`. Если заказ/позиция не найдены — `404`; результат с обновлённым заказом — `200`.

Пример частичного обновления количества:

```http
PATCH /mongo/orders/665f1a2b3c4d5e6f7890abcd/items/665f1a2b3c4d5e6f7890abce
Content-Type: application/json
```

```json
{ "quantity": 3 }
```

Особенность текущего PATCH: он меняет только quantity и **не пересчитывает `totalPrice`**. После этого итог заказа может перестать соответствовать позициям; если используете этот endpoint в интерфейсе, согласованно обновляйте сумму либо пересчитывайте её на backend.

На Mongo-маршрутах сейчас нет `authMiddleware` или другой проверки роли. Наличие авторизации в React не защищает эти endpoints от прямого HTTP-запроса. Не выставляйте такой API в недоверенную сеть без серверной авторизации.

### Mongo-клиентский API

`client/src/mongoApi.js` создаёт отдельный Axios-инстанс:

```js
const mongoApi = axios.create({
  baseURL: "http://localhost:3001/mongo"
});
```

Экспортированные функции и используемые адреса:

```js
fetchMongoOrders()                    // GET    /orders
fetchMongoOrderById(id)               // GET    /orders/:id
addMongoOrder(order)                  // POST   /orders
updateMongoOrder(id, order)           // PUT    /orders/:id
deleteMongoOrder(id)                  // DELETE /orders/:id
updateMongoOrderItem(orderId, itemId, quantity) // PATCH /orders/:id/items/:itemId
```

Поскольку base URL содержит `/mongo`, запрос `fetchMongoOrders()` приходит на `GET http://localhost:3001/mongo/orders`. Эти функции возвращают `response.data`, а не Axios response. В частности, create/update возвращают объект-обёртку `{ message, order }`; Mongo-форма после записи не полагается на него, а повторно загружает весь список.

`fetchMongoOrderById` и `updateMongoOrderItem` сейчас экспортированы как API helpers, но компонент `MongoOrders.jsx` их не импортирует. PATCH-функция на текущем экране не вызывается.

## 11. Как работает выбор базы и Mongo-экран

### Переключение в `App.jsx`

Состояние `database` начинается со значения `'postgres'`. В панели администратора находятся две кнопки:

- `PostgreSQL` ставит `database` в `'postgres'`;
- `MongoDB` ставит `database` в `'mongo'`;
- обе также устанавливают `showOrders` в `true`, чтобы после переключения снова показать экран;
- кнопка показа/скрытия переключает `showOrders`;
- внутри условного рендера выбирается `<Orders />` или `<MongoOrders />`.

Упрощённый фрагмент фактической схемы переключения:

```jsx
{showOrders && (
  database === 'postgres'
    ? <Orders />
    : <MongoOrders />
)}
```

Компоненты монтируются по одному. Поэтому каждый загружает список при собственном монтировании; переключение базы размонтирует текущий экран и монтирует другой. Переключатель виден только прошедшему frontend-проверку роли `admin`.

### Состояние и вычисления в `MongoOrders.jsx`

Mongo-форма использует документную структуру, отличную от PostgreSQL-формы. `emptyForm` содержит клиента, телефон, адрес, комментарий, ресторан, статус и массив `items`; в начальном массиве одна пустая позиция товара. Состояние компонента:

- `orders` — документы Mongo, ключ документа `_id`;
- `form` — редактируемые поля формы и строки товаров;
- `editingId` — `_id` документа при редактировании, иначе `null`;
- `loading`, `saving` — загрузка списка и сохранение формы;
- `error`, `message` — сообщения пользователю.

Вычисляемое значение `totalPrice` пересчитывается на каждом рендере:

```js
const totalPrice = form.items.reduce(
  (sum, item) =>
    sum + Number(item.quantity || 0) * Number(item.price || 0),
  0
);
```

Основные функции компонента:

- `loadOrders()` включает индикатор загрузки, очищает ошибку, вызывает `fetchMongoOrders()` и записывает результат в `orders`. Принимает либо массив, либо объект с массивом `orders`; при сбое выводит серверное `message` или текст о недоступности MongoDB. В `finally` выключает загрузку. Вызывается при первом mount, по кнопке «Обновить» и после успешной записи/удаления.
- `useEffect(() => loadOrders(), [])` загружает начальный список один раз при монтировании. В отличие от PostgreSQL-компонента, AbortController здесь не используется.
- `handleFieldChange(event)` обновляет поле верхнего уровня по `event.target.name` и `value`.
- `handleItemChange(index, field, value)` заменяет указанное поле только в товаре с соответствующим индексом; состояние обновляется иммутабельно через `map`.
- `addItemField()` добавляет пустую товарную позицию с quantity `1` и price `0`.
- `removeItemField(index)` удаляет позицию по индексу. Кнопка в разметке заблокирована, если в форме остался один товар.
- `resetForm()` возвращает `emptyForm`, сбрасывает `editingId` и очищает сообщения.
- `handleEdit(order)` переносит все поля документа в форму, сохраняет вложенные `_id` товаров, задаёт дефолты для отсутствующих значений и прокручивает страницу к форме. Сохраняемые `_id` позволяют React сохранить ключ товара, а серверу — адресовать конкретный subdocument при PATCH.
- `handleSubmit(event)` отменяет браузерную отправку; преобразует/обрезает поля и числовые значения товаров; выполняет проверки обязательных текстовых полей и списка товаров; формирует `orderData` вместе с вычисленным `totalPrice`. Если есть `editingId`, отправляет PUT, иначе POST. При успехе сбрасывает форму и обновляет список через `loadOrders`; ошибки отображает, а `saving` сбрасывает в `finally`.
- `handleDelete(id)` спрашивает подтверждение через `window.confirm`; при согласии вызывает DELETE и затем перечитывает список. Если удалялся редактируемый заказ, сбрасывает форму. Ошибку показывает в alert-компоненте.

Валидация frontend-перед сохранением:

1. `customerName`, `phone`, `address`, `restaurant` после `trim()` не должны быть пустыми.
2. После подготовки должен оставаться хотя бы один товар.
3. У каждого товара нужно название, конечное количество не меньше 1 и конечная неотрицательная цена. В интерфейсе поле quantity имеет `type="number"`, `min="1"`, `step="1"`; в JS-обработчике отдельно проверяются конечность и нижняя граница.
4. Значения quantity и price приводятся к `Number`, строковые `_id` сохраняются для существующих товаров.

Сумма показывается в футере формы и передаётся в `totalPrice`. В карточках список товаров отображает `name × quantity`, а сумму конкретной строки вычисляет как `price * quantity`. Отображение валюты на Mongo-экране не задано.

При загрузке Mongo-экрана показывается текст загрузки; при пустом массиве — пустое состояние; иначе отображаются карточки. Каждая карточка использует Mongo `_id`, показывает статус с CSS-классом, контактные данные, адрес, строки состава, комментарий (если есть), сумму и кнопки edit/delete.

`MongoOrders.css` отвечает только за внешний вид Mongo-экрана: сетку полей/карточек, кнопки, статусы и responsive-поведение. В нём нет бизнес-логики.

## 12. Realtime: Socket.IO и уведомления

Socket.IO добавлен поверх обычного HTTP API; он не заменяет CRUD-запросы Axios и не хранит данные. HTTP создаёт/читает/обновляет/удаляет заказ, а Socket.IO сообщает другим подключённым администраторам, что изменение произошло. Для PostgreSQL и MongoDB создаются отдельные Socket.IO servers и отдельные комнаты.

### Инициализация на backend

Оба backend создают Node HTTP server из Express app и прикрепляют к нему Socket.IO до вызова `listen()`:

```js
const server = http.createServer(app);
const io = initPostgresSocket(server); // либо initMongoSocket(server)
app.set('io', io);
server.listen(PORT);
```

Это находится в `server.js` и `server-mongo.js` соответственно. `app.set('io', io)` сохраняет экземпляр в Express app; HTTP-контроллер получает его через `req.app.get('io')`, чтобы отправить событие после успешного изменения БД.

`sockets/postgresSocket.js` экспортирует `initPostgresSocket(server)`, а `mongo/sockets/mongoSocket.js` — `initMongoSocket(server)`. Каждая функция:

1. Создаёт Socket.IO `Server` на переданном HTTP server.
2. Разрешает Socket.IO CORS origin `http://localhost:5173` и методы handshake `GET`/`POST`.
3. Регистрирует `io.use(...)` middleware авторизации соединения.
4. При подключении слушает `join room`, `leave room`, `disconnecting` и `disconnect`.
5. Возвращает экземпляр `io` вызывающему `server*.js`.

Socket middleware читает JWT из `socket.handshake.auth.token`, проверяет подпись `JWT_SECRET` через `jwt.verify` и требует `user.role === 'admin'`. Успешный payload сохраняется в `socket.user`. Отсутствующий токен или не-admin отклоняется через `next(new Error(...))`; истёкший/невалидный токен также отклоняется. Это отдельная проверка от Express middleware: Socket соединение не проходит через `middleware/auth.js`.

Комната ограничена на сервере проверкой точного имени:

| Backend | Разрешённая Socket.IO room |
|---|---|
| PostgreSQL | `postgres-orders` |
| MongoDB | `mongo-orders` |

Клиент не может через `join room` присоединиться к произвольной комнате: обработчик игнорирует все имена, кроме соответствующей серверу комнаты. После входа в комнату сервер извещает **других** участников этой комнаты через `socket.to(room).emit('user presence', ...)`; сам подключившийся не получает собственное событие присутствия.

### События заказов от HTTP-контроллеров

PostgreSQL-события отправляет `controllers/orderController.js`. Mongo-события отправляет `mongo/controllers/orderController.js`. Во всех случаях сначала операция Sequelize/Mongoose завершается успешно, затем вызывается `io.to(room).emit(...)`; следовательно, уведомление сообщает о состоявшемся изменении, а не инициирует его.

Имя события — `order notification`. Payload содержит:

```js
{
  action: 'created' | 'updated' | 'deleted',
  orderId: 123, // PostgreSQL integer; Mongo ObjectId передаётся строкой
  message: 'Человекочитаемое описание изменения',
  timestamp: new Date()
}
```

Для Mongo `updateOrderItem` также публикует `action: 'updated'` и сообщение об изменении количества позиции. Запросы чтения не создают уведомлений. Если обработчик завершился ошибкой до успешной записи, событие об изменении не отправляется.

Текущая небольшая разница реализаций: PostgreSQL controller ожидает, что `req.app.get('io')` уже настроен, и вызывает `io.to(...)` без проверки. Mongo controller проверяет `if (io)` перед emit.

### Клиентское соединение и поток событий

`client/src/socket.js` экспортирует `createSocket(database, token)`. Он выбирает адрес `http://localhost:3000` для `postgres` либо `http://localhost:3001` для `mongo` и создаёт `socket.io-client` с `autoConnect: false`, JWT в `auth.token`, включённым reconnect и максимум пятью попытками с интервалом 1000 мс. Эта функция создаёт объект, но сама соединение не открывает.

`App.jsx` всегда отображает `<Notifications database={database} />` внутри admin-ветки, вне условного блока `showOrders`. Поэтому отключение списка заказов не останавливает realtime-подписку. При смене вкладки меняется prop `database`, и effect компонента Notifications очищает старый socket и соединяет новый backend.

`client/src/Notifications.jsx` выполняет подписку в `useEffect([database])`:

1. Читает токен из `localStorage`; без токена выставляет `Нет авторизации` и не подключается.
2. Выбирает room `postgres-orders` или `mongo-orders`.
3. Создаёт socket функцией `createSocket`.
4. Назначает обработчики `connect`, `connect_error`, `disconnect`, `order notification`, `user presence`.
5. Вызывает `socket.connect()`.
6. После события `connect` выставляет статус `Подключено` и отправляет `socket.emit('join room', room)`.
7. В cleanup отправляет `leave room`, снимает listeners, отключает socket и очищает таймеры toast.

Состояния индикатора: `Подключение`, `Подключено`, `Нет соединения`, `Отключено`; CSS-класс индикатора вычисляется из текущего текста статуса. `connect_error` обновляет статус соединения, но подробная ошибка не выводится в интерфейс.

`addNotification(data)` нормализует payload: генерирует локальный id, подставляет тип/сообщение/время по умолчанию, помещает событие в начало истории и ограничивает историю 10 последними событиями. Одновременно добавляет toast (не более 4 на экране), который автоматически удаляется через 5 секунд. `handlePresence` преобразует событие присутствия в уведомление типа `presence`; наличие email/connected в серверном payload в отображаемую запись не переносится — выводится его `message`.

Вспомогательные функции UI:

- `formatTime(value)` безопасно преобразует время в локальное `ru-RU` отображение `HH:mm`; пустое или невалидное время даёт пустую строку.
- `getNotificationType(action)` выбирает заголовок, значок и CSS-класс для created, updated, deleted, presence и неизвестного типа.
- `dismissToast(id)` закрывает одну всплывающую карточку.
- `clearNotifications()` очищает локальную историю, не удаляя события на сервере и не влияя на БД.

История и toast существуют только в React state текущей вкладки браузера; после перезагрузки страницы история не восстанавливается. При смене `database` эффект пересоздаёт socket, но компонент Notifications остаётся смонтированным и `notifications` state не сбрасывается: история может содержать события из обеих БД, пока подключение слушает только текущую.

`client/src/notification.css` оформляет ленту, счётчик, статус соединения, типы событий, пустое состояние и toast-контейнер; бизнес-логики в этом файле нет.

Важно: Socket auth ограничивает только подключение к Socket.IO. HTTP-маршруты Mongo и часть PostgreSQL CRUD всё ещё не используют auth middleware; защищённая Socket-комната не делает эти HTTP endpoints защищёнными. Кроме того, адреса Socket серверов и разрешённый origin сейчас указаны как localhost, поэтому их нужно согласованно конфигурировать при публикации приложения не на localhost.

## 13. Сквозная карта функций: где менять код

| Что требуется изменить | Начинать с файла | Где продолжить поток |
|---|---|---|
| HTTP-порт или middleware PostgreSQL API | `server.js` | `routes/`, затем controller |
| PostgreSQL регистрация/вход/профиль | `routes/auth.js` | `models/user.js`, `middleware/auth.js`, затем `App.jsx` |
| Проверку JWT | `middleware/auth.js` | роуты, где подключён middleware |
| Проверку роли | `middleware/isAdmin.js` | `routes/orderRoutes.js` и frontend-условие в `App.jsx` |
| PostgreSQL маршрут заказов | `routes/orderRoutes.js` | обработчик в `controllers/orderController.js` |
| Бизнес-логику PostgreSQL-заказа | `controllers/orderController.js` | `models/order.js`, migration, `client/src/Orders.jsx` |
| PostgreSQL структуру таблицы | новая migration в `migrations/` | модель `models/order.js`; не редактировать только старую уже применённую миграцию |
| Заполнение тестовыми PostgreSQL-данными | файл в `seeders/` | схема таблицы и обратная операция `down` |
| Mongo HTTP endpoint | `mongo/routes/orderRoutes.js` | функция `mongo/controllers/orderController.js` |
| Mongo правила/поля заказа | `mongo/models/Order.js` | контроллер при необходимости, форма `MongoOrders.jsx` |
| Mongo DB connection | `mongo/config/db.js` | `server-mongo.js`, переменная `MONGO_URI` |
| Mongo порт, CORS или JSON middleware | `server-mongo.js` | клиентский адрес `client/src/mongoApi.js` |
| Вызов Mongo endpoint из браузера | `client/src/mongoApi.js` | `client/src/MongoOrders.jsx` |
| Форму и карточки PostgreSQL | `client/src/Orders.jsx` | `client/src/Orders.css`, API `client/src/api.js` |
| Форму/позиции/карточки Mongo | `client/src/MongoOrders.jsx` | `client/src/MongoOrders.css`, API `client/src/mongoApi.js` |
| Экран входа и переключение БД | `client/src/App.jsx` | `client/src/api.js`, `Orders.jsx`, `MongoOrders.jsx` |
| Авторизацию realtime-соединения PostgreSQL | `sockets/postgresSocket.js` | JWT, admin-role check, room и presence events |
| Авторизацию realtime-соединения MongoDB | `mongo/sockets/mongoSocket.js` | JWT, admin-role check, room и presence events |
| Генерацию realtime-событий при CRUD | соответствующий backend controller заказов | `req.app.get('io')`, room name и event payload |
| Подключение/переподключение Socket.IO в браузере | `client/src/socket.js` | socket server URL и auth options |
| Ленту уведомлений, toast и соединение | `client/src/Notifications.jsx` | event handlers, state, timers, `notification.css` |

Для любого поля заказа проследите цепочку целиком: **UI state → подготовка payload → клиентская API-функция → route → controller → валидация модели → БД → ответ API → обновление React state → отображение**. Для Mongo-поля это `MongoOrders.jsx → mongoApi.js → server-mongo.js → mongo/routes → mongo/controllers → mongo/models/Order.js`; для PostgreSQL-поля — `Orders.jsx → api.js → server.js → routes/orderRoutes.js → controllers/orderController.js → models/order.js + migration`.

## 14. Обновлённые ограничения и неиспользуемые части

- Mongo API доступен отдельно на порту `3001`; PostgreSQL/auth API — на `3000`. Клиент Mongo обращается по фиксированному localhost URL, поэтому для другого хоста/контейнера адрес нужно вынести в настройку и согласованно изменить конфигурацию.
- Mongo-маршруты не проверяют авторизацию. Frontend показывает Mongo-переключатель только администратору, но прямые HTTP-запросы к серверу этим не блокируются.
- В `mongoApi.js` объявлен PATCH helper количества товара, но он не подключён к интерфейсу. Сам PATCH не пересчитывает `totalPrice`.
- Mongo `totalPrice` передаётся из браузера. Backend schema не проверяет арифметическое соответствие суммы товарам.
- Socket.IO используется для уведомлений о событиях заказов и присутствии администраторов; при этом уведомления не обновляют автоматически содержимое списка заказов — `Orders`/`MongoOrders` не подписаны на эти события для повторной загрузки данных.
- В проекте не обнаружены скрипты тестирования в `package.json`; frontend lint/build доступны, backend test script отсутствует.
- PostgreSQL-форма не включает `deliveryComment` и create-обработчик его не сохраняет; Mongo-форма это поле поддерживает.
- Регистрация создаёт пользователя `user`; административную роль нужно выдавать отдельно. Список PostgreSQL-заказов защищён middleware, другие PostgreSQL CRUD маршруты сейчас открыты.
- `express.json()` подключён дважды в `server.js`; Mongo-сервер подключает его один раз.

При изменении backend API обновляйте этот справочник вместе с контрактом запроса/ответа и соответствующим клиентом. Если добавляется новая БД или новый сервер, обновите дерево, команды запуска и сквозную карту функций, чтобы следующий разработчик не перепутал два независимых потока.
