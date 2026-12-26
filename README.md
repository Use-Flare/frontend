# Flare — Frontend

Вебклієнт музичної стримінгової платформи Flare.

Проєкт розробляється в межах командного дипломного проєкту Kvit.

Frontend відповідає за користувацький інтерфейс, взаємодію
з Backend API, відтворення музики, керування бібліотекою,
особисті кабінети користувачів та аналітику.

## 1. Технологічний стек

| Технологія | Призначення |
|---|---|
| React 19 | Побудова інтерфейсу |
| TypeScript 7 | Статична типізація |
| Vite 8 | Збірка та запуск проєкту |
| Material UI 9 | UI-компоненти та темізація |
| Emotion | Стилізація компонентів |
| React Router 7 | Маршрутизація |
| Axios | HTTP-запити |
| TanStack Query 5 | Серверні дані та кешування |
| Zustand 5 | Клієнтський стан |
| Zod 4 | Валідація |
| i18next | Локалізація |
| Vitest | Модульне тестування |
| React Testing Library | Тестування компонентів |
| Oxlint | Статичний аналіз коду |
| Prettier | Форматування коду |

Точні версії залежностей зафіксовано у package-lock.json.

## 2. Вимоги до середовища

Рекомендоване середовище розробки:

- Node.js 24 LTS
- npm 11
- Git
- Visual Studio Code

Перевірка встановлених інструментів:

```bash
node -v
npm -v
git --version
```

## 3. Встановлення проєкту

Клонування репозиторію:

```bash
git clone https://github.com/Use-Kvit/frontend.git
cd frontend
git switch dev
```

Встановлення залежностей:

```bash
npm ci
```

## 4. Змінні середовища

Створити локальний файл .env на основі .env.example.

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Linux / macOS:

```bash
cp .env.example .env
```

Приклад конфігурації:

```env
VITE_API_URL=/api
```

| Змінна | Призначення | Обов'язкова |
|---|---|---|
| VITE_API_URL | Базова адреса Backend API | Так |

Адреса API має відповідати конфігурації Backend.

### FE-002: авторизація

Для локальної розробки запустіть Backend (гілка `dev`, див. README Backend)
та переконайтеся, що Auth доступний на `http://localhost:5101/health`.
Vite проксіює `/api/auth/*` до `http://127.0.0.1:5101/auth/*`
у dev та preview. Для production потрібен аналогічний reverse proxy;
сервер також має віддавати `index.html` для клієнтських маршрутів.
Якщо використовується інша адреса API, Backend має підтримувати її та CORS.

Маршрути: `/auth/register`, `/auth/login`, `/auth/resend`,
`/auth/forgot`, `/auth/confirm`, `/auth/reset`, `/profile`.
Посилання з листів підтримують `/#confirm=...` та `/#reset=...`.
Для локальних листів (`MAIL_MODE=local`) перевіряйте inbox Backend;
за потреби встановіть `PUBLIC_URL=http://localhost:5173` на Backend.

Access token зберігається у пам'яті, refresh token — у sessionStorage
(відновлення після оновлення сторінки, без довгострокового зберігання).
Це тимчасове рішення для поточного JSON-контракту: sessionStorage
доступний JavaScript, тому для production варто узгодити з Backend
перехід до HttpOnly Secure cookie та відповідний CSRF-захист.
Не зберігайте токени в логах або Git. Нові захищені запити слід
виконувати через `withSession(token => ...)` з Bearer-заголовком.
Оновлення токена виконується з ротацією та є одним для паралельних запитів.
Маршрути за ролями — лише клієнтська перевірка; Backend завжди перевіряє права.
Сторінки кабінетів є тимчасовими, до окремих функціональних задач та дизайну.

Перед інтеграцією перевірте реальний сценарій: реєстрація, заборона входу до
підтвердження, підтвердження, вхід, оновлення сторінки, заборона доступу
до чужої ролі, вихід, повторне надсилання листа та відновлення пароля.
Автоматичні тести з mock API не замінюють цей сценарій.

Конфігурація перевіряється через Zod під час запуску застосунку.

### M04: аудіоплеєр

Після входу відкрийте «Аудіоплеєр» у профілі або перейдіть на `/player`.
Для завантаження MP3/WAV та відтворення Preview/Full потрібні Auth (5101)
і Media (5102). З `VITE_API_URL=/api` Vite спрямовує `/api/audio` до Media.
Обидві версії треку доступні його власнику.

[Перевірка плеєра, Range, обмеження браузерів і модель подій для Backend/Mobile](docs/M04-audio.md)

### Безпека

- Заборонено завантажувати .env у Git.
- Заборонено зберігати паролі та приватні ключі в коді.
- Заборонено зберігати JWT_SECRET у Frontend.
- Заборонено зберігати приватні ключі платіжних систем у Frontend.
- Змінні VITE_ доступні клієнтському застосунку.

## 5. Запуск застосунку

Режим розробки:

```bash
npm run dev
```

Локальна адреса:

http://localhost:5173

Створення production-збірки:

```bash
npm run build
```

Результат збірки розміщується в директорії dist/.

Локальний перегляд production-збірки:

```bash
npm run preview
```

Адреса:

http://localhost:4273

## 6. Команди проєкту

| Команда | Призначення |
|---|---|
| npm run dev | Запуск сервера розробки |
| npm run build | Production-збірка |
| npm run preview | Перегляд production-збірки |
| npm run lint | Перевірка коду |
| npm run lint:fix | Автоматичне виправлення помилок |
| npm run typecheck | Перевірка типів |
| npm run format | Форматування коду |
| npm run format:check | Перевірка форматування |
| npm run test | Тестування у watch-режимі |
| npm run test:run | Одноразовий запуск тестів |
| npm run test:coverage | Тестування з аналізом покриття |

## 7. Архітектура проєкту

Використовується модульна архітектура на основі
принципів Feature-Sliced Design.

```text
src/
├── app/
│   ├── providers/
│   ├── router/
│   └── theme/
├── pages/
├── widgets/
├── features/
├── entities/
├── shared/
│   ├── api/
│   ├── config/
│   ├── constants/
│   ├── hooks/
│   ├── lib/
│   ├── store/
│   ├── types/
│   └── ui/
├── locales/
│   ├── uk/
│   └── en/
├── tests/
└── main.tsx
```

Частина директорій створюється в міру реалізації
відповідних функціональних модулів.

### Призначення шарів

| Шар | Відповідальність |
|---|---|
| app | Ініціалізація застосунку |
| pages | Сторінки |
| widgets | Великі блоки інтерфейсу |
| features | Користувацькі дії |
| entities | Бізнес-сутності |
| shared | Спільні компоненти та утиліти |
| locales | Файли перекладів |
| tests | Тестове середовище |

Для абсолютних імпортів використовується аліас @/.

```ts
import { apiClient } from '@/shared/api/apiClient';
```

## 8. Взаємодія з Backend

Основний HTTP-клієнт:

`src/shared/api/apiClient.ts`

Конфігурація запитів та кешування:

`src/shared/api/queryClient.ts`

Централізована обробка помилок:

`src/shared/api/apiError.ts`

Валідація змінних середовища:

`src/shared/config/env.schema.ts`

HTTP-клієнт використовує Axios.

TanStack Query відповідає за керування серверними даними.

Zustand відповідає за глобальний клієнтський стан.

## 9. Локалізація

Підтримувані мови:

- Українська (uk)
- Англійська (en)

Файли перекладів:

- src/locales/uk/translation.json
- src/locales/en/translation.json

Вибрана мова зберігається в localStorage.

Ключ збереження: `flare-language`.

Назви музичних композицій та авторські тексти
не перекладаються автоматично.

## 10. Тестування

Проєкт використовує Vitest, jsdom та React Testing Library.

Запуск тестів:

```bash
npm run test:run
```

Перевірка покриття:

```bash
npm run test:coverage
```

HTML-звіт:

`coverage/index.html`

Тестування охоплює:

- маршрутизацію;
- локалізацію;
- глобальні Providers;
- конфігурацію HTTP-клієнта;
- обробку HTTP-помилок;
- валідацію конфігурації;
- кешування та параметри QueryClient;
- глобальний стан Zustand;
- компоненти Loading, Error та Empty;
- системні повідомлення.

Тести додаються разом із реалізацією нового функціоналу.

## 11. Правила роботи з Git та Pull Request

1. Гілка main — стабільна продакшн-версія.
   Прямий git push заборонено.

2. Гілка dev — основна гілка розробки та інтеграції фіч.

3. Для кожної нової задачі створюється окрема гілка від dev:

   - feat/назва-задачі — новий функціонал;
   - fix/назва-помилки — виправлення помилок.

4. Злиття в dev та main відбувається виключно
   через Pull Request після Code Review.

### Приклад створення робочої гілки

```bash
git switch dev
git pull --ff-only origin dev
git switch -c feat/fe-002-auth
```

### Формат комітів

Рекомендовано використовувати Conventional Commits.

```text
feat: implement authentication
fix: resolve session refresh issue
test: add authentication tests
refactor: improve API client
docs: update project documentation
chore: update dependencies
```

## 12. CI/CD

Рекомендований порядок перевірок для GitHub Actions:

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run test:coverage
npm run build
```

Середовище виконання: Node.js 24.

Для збірки необхідно передати VITE_API_URL,
що відповідає цільовому середовищу.

Тестове середовище Vitest має окрему конфігурацію API.

Рекомендовані артефакти:

- dist/ — production-збірка;
- coverage/ — звіт покриття тестами.

## 13. Стан реалізації

У межах FE-001 реалізовано:

- базову структуру React-застосунку;
- TypeScript та абсолютні імпорти;
- базову маршрутизацію;
- тему Material UI;
- глобальні Providers;
- конфігурацію Axios;
- TanStack Query;
- Zustand;
- валідацію через Zod;
- локалізацію UA/EN;
- спільні компоненти станів інтерфейсу;
- систему повідомлень;
- автоматизоване тестування;
- розділення production-збірки на окремі чанки.

Фінальні UI-макети та інтеграція функціональних
модулів виконуються на наступних етапах розробки.