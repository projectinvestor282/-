Участник 2 — сервисы/адаптеры данных

Коммит: feat(providers): harden market, news and FX adapters

Содержимое: адаптеры MOEX, Alpha Vantage, GDELT, ЦБ РФ, защищённые секреты и тесты. Это in-process provider adapters Electron, не отдельно запускаемые микросервисы. Не редактировать маршруты electron/main.cjs без согласования с интегратором.

Контракт: provider factory + async fetchCandles/fetchLatest/fetchRates, нормализованный результат, ошибки не раскрывают секреты. Проверка: npm test.
