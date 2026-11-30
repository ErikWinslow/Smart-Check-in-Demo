# Настройка PostgreSQL

## Проверить, что сервер работает

```bash
pg_lsclusters
```

В колонке Status должен быть статус `online`.

## Создать отдельную базу проекта

Не будем использовать `ecommerce`, чтобы не смешивать данные разных проектов. Один раз выполни:

```bash
sudo -u postgres createdb -O student smart_checkin
```

Если PostgreSQL сообщает, что база уже существует, повторно создавать её не нужно.

## Проверить подключение

```bash
psql -h 127.0.0.1 -p 5432 -U student -d smart_checkin
```

После ввода пароля ожидается приглашение `smart_checkin=>`.

## Подготовить Smart Check-in

В корне проекта:

```bash
cp .env.example .env
nano .env
npm install
npm run db:setup
npm start
```

Используй локальный пароль PostgreSQL в `DB_PASSWORD`. Не помещай его в исходники и не коммить `.env`.

## Проверить таблицы вручную

```bash
psql -h 127.0.0.1 -p 5432 -U student -d smart_checkin
```

Внутри psql:

```sql
\dt
SELECT * FROM lecturers;
SELECT * FROM groups;
SELECT * FROM students;
```

Завершить psql:

```sql
\q
```

Скрипт `npm run db:setup` выполняет `db/schema.sql` и `db/seed.sql`. Он не удаляет существующие таблицы и не очищает существующие записи.
