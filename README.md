# Smart Check-in — учебный REST CRUD

В проекте есть интерфейс Smart Check-in и простой Backend на Node.js + Express. База данных **не используется**: записи хранятся в JavaScript-массивах и сбрасываются после перезапуска сервера.

## Запуск на Ubuntu

```bash
npm install
npm start
```

Открой `http://localhost:3000`. Для разработки с автоматическим перезапуском используй `npm run dev`.

## Структура проекта

```text
smart_checkin_lecturers_crud/
├── public/
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── app.js
│       └── api/
│           ├── studentsApi.js
│           ├── groupsApi.js
│           └── lecturersApi.js
├── src/
│   ├── data/
│   │   ├── students.js
│   │   ├── groups.js
│   │   └── lecturers.js
│   └── routes/
│       ├── studentRoutes.js
│       ├── groupRoutes.js
│       └── lecturerRoutes.js
├── docs/
│   ├── students-api.http
│   ├── groups-api.http
│   ├── lecturers-api.http
│   └── Smart Check-in CRUD.postman_collection.json
├── server.js
└── package.json
```

## Как читать код

Чтобы понять, как работает один ресурс, проследи его путь в таком порядке:

1. `src/data/lecturers.js` — обычный массив с начальными данными.
2. `src/routes/lecturerRoutes.js` — пять REST-маршрутов. Здесь читаем и меняем массив.
3. `server.js` — подключает маршруты к адресу `/api/lecturers`.
4. `public/js/api/lecturersApi.js` — браузер отправляет HTTP-запросы через `fetch`.
5. `public/js/app.js` — связывает форму и таблицу с методами `LecturerApi`.

Пример потока создания: форма Admin → `LecturerApi.create()` → `POST /api/lecturers` → маршрут Express → `lecturers.push()` → JSON-ответ → обновление таблицы.

## REST API

### Students

| Метод | Endpoint | Действие |
|---|---|---|
| GET | `/api/students` | Все студенты |
| GET | `/api/students/:id` | Один студент |
| POST | `/api/students` | Создать студента |
| PATCH | `/api/students/:id` | Изменить поля |
| DELETE | `/api/students/:id` | Удалить студента |

### Groups

| Метод | Endpoint | Действие |
|---|---|---|
| GET | `/api/groups` | Все группы |
| GET | `/api/groups/:id` | Одна группа |
| POST | `/api/groups` | Создать группу |
| PATCH | `/api/groups/:id` | Изменить поля |
| DELETE | `/api/groups/:id` | Удалить группу |

### Lecturers

| Метод | Endpoint | Действие |
|---|---|---|
| GET | `/api/lecturers` | Все преподаватели |
| GET | `/api/lecturers/:id` | Один преподаватель |
| POST | `/api/lecturers` | Создать преподавателя |
| PATCH | `/api/lecturers/:id` | Изменить поля |
| DELETE | `/api/lecturers/:id` | Удалить преподавателя |

Пример `POST /api/lecturers`:

```json
{
  "name": "Maria Green",
  "email": "maria@academy.edu",
  "groups": "WD-01, JS-04"
}
```

Пример `PATCH /api/lecturers/1`:

```json
{
  "status": "Inactive"
}
```

Для преподавателей проверяются обязательные имя и email, формат email, уникальность email и допустимые статусы `Active` / `Inactive`.

## Проверка запросов

- Импортируй `docs/Smart Check-in CRUD.postman_collection.json` в Postman.
- Или открой `docs/lecturers-api.http` в VS Code с расширением REST Client.

Для проверки ошибок попробуй создать двух преподавателей с одним email (ожидается `409 Conflict`), запросить ID `999` (ожидается `404 Not Found`) или отправить пустое имя (ожидается `400 Bad Request`).

## HTTP-статусы

- `200 OK` — чтение, изменение или удаление выполнено.
- `201 Created` — запись создана.
- `400 Bad Request` — неверные данные или ID.
- `404 Not Found` — запись не найдена.
- `409 Conflict` — email уже используется.

## Важные ограничения учебной версии

- Данные существуют только в памяти процесса Node.js и сбрасываются при перезапуске.
- Авторизация и права доступа пока не реализованы.
- Удаление преподавателя пока не проверяет, назначен ли он на существующие группы или занятия.
- Это учебный CRUD, а не production-система посещаемости.


## Анимации интерфейса

Визуальные эффекты находятся отдельно от бизнес-логики:

- `public/css/animations.css` — анимации, плавные переходы, состояния наведения и нажатия.
- `public/js/animations.js` — добавляет анимации к новым элементам после переключения разделов и открытия окон.

Анимированы появление содержимого, карточки статистики, кнопки и навигация, графики и прогресс-бары, таблицы, модальные окна, уведомления, QR-дисплей и экран успешной отметки. Учитывается системная настройка уменьшения движения (`prefers-reduced-motion`).
# Smart-Check-in-Demo
