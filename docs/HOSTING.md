# Putting the encyclopedia online

One small server runs everything: the website, the API, the database and the photos.
Only people with an account can read it.

## What to get

- **A domain name.** Turn on WHOIS privacy and automatic renewal.
- **A server** with Ubuntu 24.04 and at least 1 GB of memory. On DigitalOcean this is a "Droplet";
  choose a region near most of the family, log in with an SSH key, and turn on **automatic backups**.
  The backups include the photos and the database.

## 1. Point the domain at the server

At the company you bought the domain from, add a DNS record:

| Type | Name | Value |
|------|------|-------|
| A | `@` | the server's IPv4 address |

This can take from a few minutes to a few hours to take effect. If there is already an `AAAA` record
for `@`, delete it, or set it to the server's IPv6 address.

## 2. Install

Connect with `ssh root@SERVER_ADDRESS`, then:

```bash
git clone https://github.com/huzeir2k/kurpejovica-enciklopedija.git /var/www/kurpejovica
cd /var/www/kurpejovica
./deploy.sh
```

If the repository is private, add a read-only
[deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys#deploy-keys)
first and clone `git@github.com:huzeir2k/kurpejovica-enciklopedija.git` instead.

The script asks for the domain at the start, and for the first admin's email and password near the end.
It creates the database password and other secrets itself, and gets the HTTPS certificate.

## 3. Add the family

Open the site, log in, and go to **Users** in the sidebar. Give each relative their own account:
**Viewer** to read, **Editor** to add people and photos. Send each password privately. They can choose
their own with **Change password**, at the top of every page.

Make a second person **Admin** too. If someone forgets their password, an admin can reset it, but
that needs an admin who can still log in.

## Updating

```bash
cd /var/www/kurpejovica && git pull && ./deploy.sh
```

Settings, accounts, pages and photos are kept.

## If something is wrong

| Problem | Look at |
|---------|---------|
| The site does not open, or the browser warns about HTTPS | `journalctl -u caddy -n 30`. Usually the domain does not point to the server yet |
| The site opens but logging in fails | `journalctl -u kurpejovica -n 50` |
| "Too many failed attempts" | Wait 15 minutes, or run `systemctl restart kurpejovica` |

To change the domain, edit `CORS_ORIGIN` in `backend/.env` and run `./deploy.sh` again.

## Where things are

| What | Where |
|------|-------|
| Settings and secrets | `/var/www/kurpejovica/backend/.env` |
| Photos | `/var/lib/kurpejovica/images` |
| Database | `kurpejovica_db` in PostgreSQL |
