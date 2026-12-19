# Каталог виджетов Prosto Space

Источник данных для импортируемого виджета магазина Prosto Space. Магазин читает список из [widgets.json](https://prostodot.github.io/space-catalog/widgets.json). Каждая запись открывает предпросмотр одной конфигурации виджетов. Сам магазин описан в [store.widgets.json](store.widgets.json).

## Опубликовать виджеты

Добавьте конфигурацию в `widgets/<id>.widgets.json` и её название и описание в `entries.json`. Проверьте конфигурацию командой `node ../space-widgets/bin/prosto-manifest.mjs validate widgets/<id>.widgets.json` из корня каталога после сборки `space-widgets`.

```sh
node --test
node scripts/build.mjs
```

Сборка создаёт `dist/widgets.json` со ссылками обмена и `dist/store.widgets.json` с конфигурацией магазина. GitHub Pages публикует эти файлы при обновлении `main`. Команда сборки печатает ссылку для импорта магазина. При изменении самого `store.widgets.json` обновите ссылку на странице Prosto Space. При изменении списка записей магазин получает их при следующей загрузке коллекции.

Виджеты погоды используют данные Open-Meteo. [Условия использования](https://open-meteo.com/en/terms)

Виджет «Фильмы» загружает отдельную [подборку](data/films.json) из официальных публикаций «Мосфильма» на RUTUBE. Сборка публикует её как `films.json`. [Канал «Мосфильма»](https://rutube.ru/u/mosfilmofficial/)

Каталог также принимает готовый пакет `prosto-app` версии 1 в `widgets/<id>.widgets.json`. Сначала выполните полную проверку через `prosto-manifest validate` в Widgets. Сборщик каталога проверяет наличие экранов и версии зависимостей, затем передаёт исходный пакет в ссылке. Контрольные суммы и совместимость проверяет клиент.
