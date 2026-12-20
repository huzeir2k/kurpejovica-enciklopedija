# Kurpejovica Enciklopedija

A family encyclopedia that looks and works like a classic wiki: a page for every person,
with their biography, photos and relatives, plus general articles about the family.

- Available in 9 languages; biographies can be translated too
- References and page history
- Anyone can read; only people with an account can edit
- Light and dark mode, on computers and phones

Built with Vue 3, Express and PostgreSQL.

## Run it

You need [Docker](https://docs.docker.com/get-docker/).

1. Copy the settings file, then fill in `DB_PASSWORD` and `JWT_SECRET`:
   ```bash
   cp .env.example .env
   ```
2. Start everything:
   ```bash
   docker compose up -d --build
   ```
3. Create the first admin (password of at least 8 characters):
   ```bash
   docker compose exec -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD=your_password \
     backend node src/database/seed.js
   ```

Open http://localhost:5173 and log in.

To stop, run `docker compose down`. **Adding `-v` erases all data and photos.**

<details>
<summary>Running without Docker</summary>

You need Node.js 20.19+ or 22.12+, and PostgreSQL 12+. `./quickstart.sh` installs the packages,
sets up the database and offers to create the first admin. Then, in two terminals:

```bash
cd backend && npm run dev
cd frontend && npm run dev
```

Settings are in `backend/.env`.

</details>

## Who can do what

| Role | Can |
|------|-----|
| Visitor, no account | Read and search |
| Viewer | Also see page history |
| Editor | Also manage people, relationships and their photos |
| Admin | Also write biographies, articles and translations, and manage users |

## Problems?

| Problem | Try |
|---------|-----|
| "Failed to load the main page" | The backend isn't running. See why with `docker compose logs backend` |
| "password authentication failed" | `DB_PASSWORD` or `DB_USER` was changed after the first start. The database keeps its original login, so change the setting back |
| A file is "missing" after switching branches | `docker compose up -d --force-recreate frontend` |
| A photo is refused | Use JPEG, PNG, WebP or GIF, up to 10 MB, and at most 10 per person or article |

## Putting it online

`./deploy.sh` sets up the API and database on an Ubuntu 22.04 server. The website is built
separately: set `VITE_API_URL` in `frontend/.env.production`, run `npm run build` in `frontend/`,
and serve `frontend/dist`. Use HTTPS, strong passwords and regular backups.

## More

- [Writing guide](docs/WRITING.md): biographies, references, photos and translations
- [Backend](backend/README.md): database, settings and development
- [API reference](backend/API.md)

To run the API tests, which **wipe the database they use**, create a separate one first:

```bash
createdb kurpejovica_test
cd backend && DB_NAME=kurpejovica_test npm test
```

MIT License.
