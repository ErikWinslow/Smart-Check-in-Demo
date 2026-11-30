# Smart Check-in — PostgreSQL CRUD

Smart Check-in — учебный проект на Node.js, Express и PostgreSQL. Основные записи Students, Groups и Lecturers теперь сохраняются в настоящей базе данных и не пропадают после перезапуска сервера.

## Что подключено к PostgreSQL

- **Students** — создание, просмотр списка и одной записи, частичное обновление и удаление.
- **Groups** — полный CRUD. Количество студентов вычисляется запросом к базе данных.
- **Lecturers** — полный CRUD. Назначенные группы хранятся через связь с таблицей Groups.

Ключевые правила проверяются на двух уровнях: в Express и ограничениями самой базы данных. Email и Student ID уникальны без учёта регистра. Нельзя удалить группу, пока в ней есть студенты. При удалении преподавателя его группы сохраняются, но становятся неназначенными.

## Запуск на Ubuntu

### 1. Перейди на ветку с PostgreSQL

Если проект уже клонирован и подключён к GitHub:

```bash
git fetch origin
git switch --track origin/feature/postgresql-crud
```

Если локальная ветка уже создана:

```bash
git pull
```

### 2. Установи зависимости

```bash
npm install
```

### 3. Создай файл настроек

```bash
cp .env.example .env
nano .env
```

Укажи пароль пользователя PostgreSQL `student` — тот, который ты только что установил:

```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=smart_checkin
DB_USER=student
DB_PASSWORD=ТВОЙ_ЛОКАЛЬНЫЙ_ПАРОЛЬ
```

Не добавляй кавычки вокруг значений и не отправляй файл `.env` в GitHub. Он уже исключён через `.gitignore`.

### 4. Создай отдельную базу данных\n\nОставим базу `ecommerce` для другого проекта. Создай отдельную базу Smart Check-in, владельцем будет пользователь `student`:\n\n```bash\nsudo -u postgres createdb -O student smart_checkin\n```\n\nЕсли база уже существует, повторно создавать её не нужно.\n\n### 5. Создай таблицы и начальные записи

```bash
npm run db:setup
```

Команда выполняет:

1. `db/schema.sql` — создаёт таблицы, внешние ключи, ограничения и индексы.
2. `db/seed.sql` — добавляет демонстрационных студентов, группы и преподавателей.

Начальные данные можно добавлять повторно: существующие записи не дублируются.

### 6. Запусти сервер

```bash
npm start
```

Открой сайт: http://localhost:3000

Проверка подключения к БД: http://localhost:3000/api/health

Ожидаемый ответ:

```json
{
  "status": "ok",
  "database": "connected"
}
```

## Структура backend

```text
src/
├── db/
│   └── pool.js                # Пул подключений PostgreSQL
├── routes/
│   ├── studentRoutes.js       # Students CRUD
│   ├── groupRoutes.js         # Groups CRUD
│   └── lecturerRoutes.js      # Lecturers CRUD
└── utils/
    └── databaseErrors.js      # Преобразование ошибок БД в HTTP-ответы

db/
├── schema.sql                 # Структура таблиц
└── seed.sql                   # Начальные данные

scripts/
└── setupDatabase.js           # npm run db:setup

public/
├── css/
└── js/
    ├── api/                   # Fetch-клиенты для REST API
    └── app.js                 # Существующий интерфейс
```

## Связи таблиц

- Один преподаватель может вести несколько групп.
- У одной группы может быть один преподаватель.
- Одна группа может содержать много студентов.
- У студента может быть одна группа или статус Unassigned.

`students.group_id` ссылается на `groups.id`.
`groups.lecturer_id` ссылается на `lecturers.id`.

## REST API

Для каждого из трёх ресурсов доступны пять маршрутов:

| Метод | Endpoint | Действие |
|---|---|---|
| GET | `/api/students` | Получить всех студентов |
| GET | `/api/students/:id` | Получить одного студента |
| POST | `/api/students` | Создать студента |
| PATCH | `/api/students/:id` | Обновить поля студента |
| DELETE | `/api/students/:id` | Удалить студента |
| GET | `/api/groups` | Получить все группы |
| GET | `/api/groups/:id` | Получить одну группу |
| POST | `/api/groups` | Создать группу |
| PATCH | `/api/groups/:id` | Обновить группу |
| DELETE | `/api/groups/:id` | Удалить группу |
| GET | `/api/lecturers` | Получить всех преподавателей |
| GET | `/api/lecturers/:id` | Получить преподавателя |
| POST | `/api/lecturers` | Создать преподавателя |
| PATCH | `/api/lecturers/:id` | Обновить преподавателя |
| DELETE | `/api/lecturers/:id` | Удалить преподавателя |

### Пример создания студента

`POST /api/students`

```json
{
  "name": "Robert Taylor",
  "studentId": "ST-250",
  "group": "JS-02",
  "email": "robert.taylor@student.academy"
}
```

### Пример обновления студента

`PATCH /api/students/1`

```json
{
  "group": "JS-03",
  "status": "Inactive"
}
```

### Пример создания группы

`POST /api/groups`

```json
{
  "groupId": "WD-01",
  "program": "Web Development",
  "lecturer": "John Doe"
}
```

### Пример создания преподавателя

`POST /api/lecturers`

```json
{
  "name": "Maria Green",
  "email": "maria@academy.edu",
  "groups": "Unassigned"
}
```

Чтобы назначить преподавателю несколько существующих групп, передай их коды через запятую, например `"groups": "WD-01, JS-04"`. Группа не может быть одновременно назначена двум преподавателям.

## HTTP-статусы

- `200 OK` — чтение, обновление или удаление успешно.
- `201 Created` — запись создана.
- `400 Bad Request` — неверные данные или ID.
- `404 Not Found` — запись не найдена.
- `409 Conflict` — дубликат или нарушение связи между записями.
- `500 Internal Server Error` — внутренняя ошибка сервера или базы данных.

## Важно

PostgreSQL сейчас используется для Students, Groups и Lecturers. Разделы Classes, Attendance, Analytics и Audit Log пока содержат демонстрационные данные интерфейса и ещё не являются полноценными DB-backed модулями.

Анимации находятся отдельно: `public/css/animations.css` и `public/js/animations.js`.
