# Что изменилось в этой версии

## Lecturers CRUD

- Добавлено временное хранилище `src/data/lecturers.js`.
- Добавлены пять маршрутов в `src/routes/lecturerRoutes.js`.
- Добавлен браузерный API-клиент `public/js/api/lecturersApi.js`.
- Подключён `/api/lecturers` в `server.js`.
- Раздел Admin → Lecturers загружает данные с Backend.
- Создание, просмотр, изменение и удаление преподавателей проходят через REST API.
- Добавлены проверки обязательных полей, формата и уникальности email, ID, статуса.
- Добавлены примеры запросов для REST Client и Postman.

## Проверки

- `node --check` выполнен для серверных и браузерных JavaScript-файлов.
- Выполнен smoke test обработчиков маршрутов: GET all, POST, конфликт email (409), PATCH, GET отсутствующей записи (404), DELETE.
- JSON Postman Collection успешно прочитан и проверен.
- Полный запуск Express не подтверждён: установка npm-зависимости в среде сборки завершилась по тайм-ауту.


## Smart Check-in 2.2 — интерфейс и анимации

- Добавлен отдельный `public/css/animations.css`: анимации появления страниц и карточек, hover/active-состояния, графики, прогресс-бары, модальные окна, уведомления, QR-дисплей и подтверждение check-in.
- Добавлен `public/js/animations.js`: отслеживает обновления интерфейса и запускает анимации для вновь созданных элементов.
- Добавлена поддержка системной настройки `prefers-reduced-motion`: при её включении анимации отключаются или сокращаются.
- Анимации вынесены отдельно от CRUD, REST API и серверных маршрутов. Поведение API не менялось.


## 2.3.0 — PostgreSQL persistence

- Added a PostgreSQL connection pool using the `pg` package and environment variables.
- Added relational tables for lecturers, groups and students, including foreign keys, unique indexes and status constraints.
- Replaced the three in-memory CRUD route modules with parameterized SQL queries.
- Added transactional lecturer creation and group assignment updates.
- Added database health check at `GET /api/health`.
- Added `npm run db:setup` to create the schema and insert starter records.
- Documented local PostgreSQL configuration in `.env.example` and `docs/database-setup.md`.
- Existing Classes, Attendance, Analytics and Audit Log views remain preview data.
