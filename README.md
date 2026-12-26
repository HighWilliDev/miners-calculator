# SC Miners Calculator — веб-версия (PWA) для iPhone

Веб-приложение с тем же функционалом и оформлением, что Android-приложение
[SC Miners Calculator](https://github.com/HiWilli/MinersCalculator): подбор лазера, модулей и гаджета под корабль,
руды и экипаж, таблица сигнатур и проверка числа со скана, обратный подбор по камню, локации и справочник
с ценами, крафтом и чертежами. Данные — Star Citizen Alpha 5.0.

Адрес: **https://highwillidev.github.io/miners-calculator/**

## Установка на iPhone

1. Откройте ссылку https://highwillidev.github.io/miners-calculator/ в **Safari**. Из Chrome, Telegram и других
   приложений иконку на экран не добавить: если ссылка открылась внутри мессенджера, нажмите «Открыть в Safari».
2. Внизу нажмите **«Поделиться»** (квадрат со стрелкой вверх).
3. Выберите **«На экран "Домой"»**, затем **«Добавить»**.
4. Запускайте **с новой иконки**: приложение откроется на весь экран и работает без интернета.

Обновления приходят сами: откройте приложение, когда есть интернет, новая версия — со следующего запуска.
Настройки хранятся только на телефоне. «Не гасить экран» работает на iOS 16.4 и новее.

## Разработка

```bash
npm ci
npm test        # сверка расчётов с Android-версией (vectors.json) и поиск руд
npm run dev     # локальный сервер
npm run build   # сборка в dist/
```

Данные и эталонные расчёты выгружаются из Android-версии тестом `WebExport`:

```bash
MINERS_EXPORT_DIR=/path/to/miners-calculator-web/src/data ./gradlew testDebugUnitTest --tests '*WebExport*'
```

`src/data/catalog.json` — справочник, `src/data/vectors.json` — результаты подбора и обратного режима Kotlin-версии;
`npm test` проверяет, что TypeScript-перенос формул даёт те же сборки.

Каждый push в `main` → GitHub Actions: тесты, сборка, публикация на GitHub Pages.

Фанатский проект, не связан с Cloud Imperium Games. Star Citizen® — товарный знак Cloud Imperium Rights LLC.
