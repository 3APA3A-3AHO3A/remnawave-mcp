<p align="center">
  <img src="docs/banner.svg" alt="remnawave-mcp — управляйте панелью Remnawave разговором с ИИ" width="100%">
</p>

<p align="center">
  <a href="https://github.com/3APA3A-3AHO3A/remnawave-mcp/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/3APA3A-3AHO3A/remnawave-mcp?label=release&color=1f6feb"></a>
  <a href="https://github.com/3APA3A-3AHO3A/remnawave-mcp/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/3APA3A-3AHO3A/remnawave-mcp/ci.yml?branch=main&label=CI"></a>
  <a href="https://github.com/remnawave"><img alt="Remnawave" src="https://img.shields.io/badge/Remnawave-3.0%20%E2%80%93%203.4.11-0e8a9e"></a>
  <a href="https://modelcontextprotocol.io"><img alt="MCP" src="https://img.shields.io/badge/MCP-Claude%20%C2%B7%20Cursor%20%C2%B7%20VS%20Code%20%C2%B7%20any%20client-8957e5"></a>
  <a href="https://github.com/3APA3A-3AHO3A/remnawave-mcp/actions/workflows/ci.yml"><img alt="tests" src="https://img.shields.io/badge/tests-98%20passed-3fb950"></a>
  <a href="https://github.com/3APA3A-3AHO3A/remnawave-mcp/pkgs/container/remnawave-mcp"><img alt="docker" src="https://img.shields.io/badge/docker-ghcr.io%20%C2%B7%20amd64%20%7C%20arm64-1f6feb"></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/github/license/3APA3A-3AHO3A/remnawave-mcp?color=6e7681"></a>
</p>

<p align="center">
  <a href="#быстрый-старт">🚀 Быстрый старт</a> &nbsp;·&nbsp; <a href="https://rw-tools.gitbook.io/remnawave-mcp/">📘 Документация</a> &nbsp;·&nbsp; <a href="docs/ru/troubleshooting.md">🩺 Если не работает</a> &nbsp;·&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

MCP-сервер для панели [Remnawave](https://github.com/remnawave) 3.x. Подключите его к Claude, Cursor, VS Code или другому ИИ-ассистенту и спрашивайте о панели обычным текстом: кто онлайн, какие ноды не отвечают, у кого заканчивается подписка.

<p align="center">
  <img src="docs/demo.svg" alt="Пример: вопрос об истекающих подписках и ответ ИИ с псевдонимом вместо имени клиента" width="100%">
</p>

## Возможности

- **Только чтение по умолчанию.** В панели ничего не меняется, пока вы сами не включите запись.
- **Приватность.** Ключи, пароли и ссылки подписок скрываются у вас на компьютере, до отправки в чат. Имена, почта и IP клиентов заменяются псевдонимами вроде `user~3fa2c1`. [Что именно скрывается](docs/ru/privacy.md)
- **Готовые отчёты:** сводка по панели, разбор клиента, кто делится подпиской, проверка нод.
- **Несколько панелей** в одном сервере. [Как настроить](docs/ru/multi-panel.md)
- **Под вашу версию панели.** Команды собираются из официального пакета Remnawave, поддерживаются версии 3.0–3.4. [Совместимость](docs/ru/README.md#совместимость)
- **Любой MCP-клиент:** Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Zed, LM Studio, Codex, Gemini CLI.

## Быстрый старт

Сначала создайте в панели [API-токен](docs/ru/token.md) с правами только `read`.

**Claude Desktop, в один клик.** Скачайте `remnawave-3.4.mcpb` из [последнего релиза](https://github.com/3APA3A-3AHO3A/remnawave-mcp/releases/latest) (для панели 3.0–3.3 там есть свои файлы), откройте его, нажмите «Установить» и впишите адрес панели и токен.

**Claude Code, через Docker:**

```bash
claude mcp add remnawave --scope user \
  -e REMNAWAVE_BASE_URL=https://panel.example.com \
  -e REMNAWAVE_API_TOKEN=ВАШ_ТОКЕН \
  -- docker run -i --rm -e REMNAWAVE_BASE_URL -e REMNAWAVE_API_TOKEN ghcr.io/3apa3a-3aho3a/remnawave-mcp:3.4
```

**Другой клиент.** Возьмите готовый блок настроек на странице [«Подключение к клиентам»](docs/ru/clients.md).

Для проверки спросите в чате: «Сделай сводку по панели».

## Документация

Удобнее читать на сайте, там меню и поиск: **[rw-tools.gitbook.io/remnawave-mcp](https://rw-tools.gitbook.io/remnawave-mcp/)**. Те же страницы в репозитории:

| Страница | О чём |
|---|---|
| [Установка](docs/ru/install.md) | Из исходников или через Docker |
| [API-токен](docs/ru/token.md) | Какие права выдать |
| [Подключение к клиентам](docs/ru/clients.md) | Блок настроек для каждого клиента |
| [Что можно спросить](docs/ru/usage.md) | Примеры вопросов |
| [Настройки](docs/ru/configuration.md) | Все переменные окружения |
| [Несколько панелей](docs/ru/multi-panel.md) | Одна установка на две панели и больше |
| [Удалённые клиенты](docs/ru/http.md) | Режим Streamable HTTP |
| [Приватность](docs/ru/privacy.md) | Что скрывается в каждом режиме |
| [Если не работает](docs/ru/troubleshooting.md) | Частые ошибки и логи |
| [Обновление](docs/ru/update.md) | Как поставить новую версию |
| [Для разработчиков](docs/ru/development.md) | Устройство, сборка, релиз |

История версий: [CHANGELOG.md](CHANGELOG.md).

## Благодарности

Идея: [TrackLine/mcp-remnawave](https://github.com/TrackLine/mcp-remnawave) (под Remnawave 2.x).

Режим Streamable HTTP: [Иван Зорин (@localzet)](https://github.com/localzet), [#24](https://github.com/3APA3A-3AHO3A/remnawave-mcp/pull/24).

## Лицензия

[MIT](LICENSE)
