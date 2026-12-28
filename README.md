# Jawnsite

Front page for all my projects, constantly a work in progress depending on what I am working on

## Deploying

**Site:** Netlify builds it on every push to `main`. It needs a `NETLIFY_SIGNING_KEY` environment variable, set in the Netlify site settings.

**API:** pushing does not update it. On the droplet, set the values from `server/.env.example` in `~/books/.env`, copy `server/` to `~/books`, then run `docker compose up -d --build`. `NETLIFY_SIGNING_KEY` must match the one in Netlify; make one with `openssl rand -hex 32`.

Test the API with `npm ci && npm test` in `server/`.

## Covers

`src/lib/covers.json` holds the Open Library cover id of every book, so browsers do not have to search for them. Books missing from it are looked up in the browser instead, which is slower. After adding many books, run `node scripts/build-covers.mjs` and commit the file.

## Backups

`backup.sh` keeps 14 days of dumps in `~/books/backups`. Run it nightly from `crontab -e` on the droplet:

    0 3 * * * $HOME/books/backup.sh

Those dumps are on the same machine as the database, so also keep copies elsewhere: turn on the hosting provider's droplet backups.

To restore a dump, replacing the current books (run in `~/books`):

    gunzip -c backups/books-YYYY-MM-DD.sql.gz | docker compose exec -T postgres psql -U books -d books -1 -v ON_ERROR_STOP=1
