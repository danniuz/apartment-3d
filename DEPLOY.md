# Публикация на GitHub Pages

## Первая публикация

1. Откройте [github.com/new](https://github.com/new), создайте пустой **публичный** репозиторий `apartment-3d` в аккаунте `danniuz`. Не добавляйте README, лицензию или `.gitignore`.
2. Если доступно, до первого push откройте **Settings → Pages → Build and deployment → Source: GitHub Actions**. Если выбора ещё нет, вернитесь к настройке после push.
3. В Terminal перейдите в папку проекта. Если путь отличается, укажите свой:

   ```sh
   cd ~/work/pulse
   ```

4. Инициализируйте Git и добавьте только перечисленные файлы:

   ```sh
   git init -b main
   git add .gitignore .github/workflows/deploy.yml DEPLOY.md vite.config.js index.html walk-04.html favicon.svg package.json package-lock.json src
   git diff --cached --name-only
   ```

   Проверьте список: там должны быть только ожидаемые файлы сайта и workflow, без личных документов, секретов и приватных заметок. Не используйте `git add .`.

5. Создайте коммит, добавьте URL репозитория и отправьте `main`. Скопируйте HTTPS clone URL со страницы репозитория; используйте SSH URL, только если SSH у вас уже настроен:

   ```sh
   git commit -m "Set up GitHub Pages deployment"
   git remote add origin https://github.com/danniuz/apartment-3d.git
   git push -u origin main
   ```

   Для отправки используйте уже настроенные Git credentials/credential manager либо настроенный SSH. Не вводите пароль аккаунта GitHub как Git-пароль и никогда не отправляйте пароли, ключи или коды авторизации в чат или URL.

6. Проверьте вкладку **Actions**. Если Source не удалось выбрать до push, выберите **GitHub Actions** в **Settings → Pages** после push; если публикация не стартовала или завершилась до настройки Pages, вручную запустите workflow через **Actions → Deploy to GitHub Pages → Run workflow**, выбрав `main`.

Адрес сайта: `https://danniuz.github.io/apartment-3d/`. Walkthrough варианта 04: `https://danniuz.github.io/apartment-3d/walk-04.html`; возврат ведёт к `#04`.

## Последующие изменения

После локальной проверки добавляйте только нужные пути, просмотрите `git diff --cached --name-only`, затем создайте коммит и отправьте изменения в `main`. Каждый push в `main` запускает публикацию.

## Публичный репозиторий

В публичном репозитории видны исходный код, все отслеживаемые файлы и история. Размеры и другие сведения о квартире тоже будут публичны, даже без фотографий. `.gitignore` не убирает уже добавленные в Git файлы. Не публикуйте секреты, личные данные, приватные заметки или материалы без права распространения; не делитесь credentials, ключами или кодами авторизации. Если секрет уже попал в репозиторий, отзовите/замените его и проверьте историю.
