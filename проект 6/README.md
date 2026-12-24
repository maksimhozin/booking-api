# API бронирования переговорных комнат

Сотрудники бронируют переговорные, администратор управляет комнатами. Пересекающиеся брони запрещены.

Стек: Node.js, Express, PostgreSQL, Sequelize, JWT, Swagger, Jest, Supertest, Docker Compose.

## Запуск
    docker compose up --build

API: http://localhost:3000, Swagger: http://localhost:3000/api/docs.
Администратор для локальной демонстрации: admin@example.com / admin12345.

## Тесты
    npm ci
    npm test

Тесты используют SQLite в памяти, отдельная база не нужна.

## Модели
- User 1:N Booking
- Room 1:N Booking
- User 1:N RefreshToken

## Роли
- Гость: регистрация, вход, просмотр комнат.
- USER: CRUD только своих броней.
- ADMIN: CRUD комнат и любых броней.

## Эндпоинты
| Метод | Путь | Доступ |
|---|---|---|
| POST | /api/auth/register, /login | все |
| POST | /api/auth/refresh, /logout | по refresh-токену |
| GET | /api/rooms?minCapacity&floor&page&limit | все |
| GET | /api/rooms/:id | все |
| POST | /api/rooms | ADMIN |
| PUT, DELETE | /api/rooms/:id | ADMIN |
| GET | /api/bookings?roomId&date&page&limit | свои; ADMIN все |
| POST | /api/bookings | авторизованные |
| GET, PUT, DELETE | /api/bookings/:id | владелец или ADMIN |

Фильтр date считается по суткам UTC.

## Деплой на Render
1. Загрузить проект в репозиторий GitHub.
2. В Render: New → Blueprint → выбрать репозиторий (используется render.yaml).
3. Ввести ADMIN_EMAIL и ADMIN_PASSWORD (пароль 8+ символов).
4. Открыть https://<адрес-сервиса>/api/docs.
