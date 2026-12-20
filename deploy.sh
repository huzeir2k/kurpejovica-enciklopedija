#!/bin/bash

# Puts the whole encyclopedia online: website, API, database and HTTPS.
# For a fresh Ubuntu 22.04 or 24.04 server. Run it again to update the site.
# Step by step: docs/HOSTING.md

set -euo pipefail

APP_DIR=/var/www/kurpejovica
ENV_FILE="$APP_DIR/backend/.env"
DB=kurpejovica_db

step() { echo; echo "==> $*"; }
fail() { echo "❌ $*" >&2; exit 1; }
apt_get() { sudo DEBIAN_FRONTEND=noninteractive apt-get "$@"; }

# The web server and the app run as their own users, which cannot read /root or /home
if [ "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)" != "$APP_DIR" ]; then
    fail "This project must be in $APP_DIR. See docs/HOSTING.md."
fi

# Ask first, so the rest can run unattended. The address is remembered in .env.
if sudo test -f "$ENV_FILE"; then
    DOMAIN="$(sudo sed -n 's#^CORS_ORIGIN=https://##p' "$ENV_FILE")"
else
    read -r -p "Domain of the site (e.g. example.com): " DOMAIN
    DOMAIN="${DOMAIN#*://}"
    DOMAIN="${DOMAIN%%/*}"
    DOMAIN="${DOMAIN,,}"
fi
[[ "$DOMAIN" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || fail "'$DOMAIN' is not a domain name"

step "Updating the system"
apt_get update
apt_get upgrade -y
apt_get install -y curl gnupg openssl

# Building the website needs more memory than the smallest servers have
if [ "$(awk '/^MemTotal/ {print $2}' /proc/meminfo)" -lt 2000000 ] && [ -z "$(swapon --show)" ]; then
    step "Adding 2 GB of swap"
    sudo fallocate -l 2G /swapfile
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab > /dev/null
fi

step "Installing Node.js, PostgreSQL and Caddy"
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
    sudo gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt |
    sudo tee /etc/apt/sources.list.d/caddy-stable.list > /dev/null
sudo chmod a+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt_get update
apt_get install -y nodejs postgresql caddy

step "Building the website"
sudo chown -R "$(id -un):$(id -gn)" "$APP_DIR"
cd "$APP_DIR/frontend"
npm ci --include=dev
npm run build

step "Installing the API"
cd "$APP_DIR/backend"
npm ci --omit=dev

# .env is written last, so a failed run can simply be repeated
if [ -f "$ENV_FILE" ]; then
    step "Keeping the settings in backend/.env, and the database they point to"
else
    step "Creating the database and backend/.env"
    DB_PASSWORD="$(openssl rand -hex 24)"
    # Sent on stdin so the password does not show up in the process list
    sudo -u postgres psql -v ON_ERROR_STOP=1 -q <<EOF
SELECT 'CREATE ROLE kurpejovica LOGIN'
  WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'kurpejovica') \gexec
ALTER ROLE kurpejovica WITH LOGIN PASSWORD '$DB_PASSWORD';
SELECT 'CREATE DATABASE $DB OWNER kurpejovica'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$DB') \gexec
ALTER DATABASE $DB OWNER TO kurpejovica;
EOF
    (
        umask 077
        cat > "$ENV_FILE" <<EOF
DB_HOST=localhost
DB_PORT=5432
DB_NAME=$DB
DB_USER=kurpejovica
DB_PASSWORD=$DB_PASSWORD

HOST=127.0.0.1
PORT=3000
NODE_ENV=production
CORS_ORIGIN=https://$DOMAIN
UPLOAD_DIR=/var/lib/kurpejovica/images

JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRE=7d
EOF
    )
fi

step "Preparing the database"
npm run migrate

ADMINS="$(cd / && sudo -u postgres psql -tA -d "$DB" -c "SELECT count(*) FROM users WHERE role = 'admin'")"
if [ "$ADMINS" = 0 ]; then
    step "Creating the first admin account"
    read -r -p "Your email: " ADMIN_EMAIL
    read -r -s -p "Choose a password (at least 8 characters): " ADMIN_PASSWORD
    echo
    ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" npm run seed ||
        echo "⚠️  Admin account not created. Run this script again to retry."
fi

step "Starting the API"
# Its own user, which can change nothing on the server except the photos
id kurpejovica > /dev/null 2>&1 || sudo useradd --system --shell /usr/sbin/nologin kurpejovica
sudo tee /etc/systemd/system/kurpejovica.service > /dev/null <<EOF
[Unit]
Description=Kurpejovica Enciklopedija API
After=network.target postgresql.service
Wants=postgresql.service

[Service]
User=kurpejovica
WorkingDirectory=$APP_DIR/backend
EnvironmentFile=$ENV_FILE
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=10
# Creates /var/lib/kurpejovica for the photos
StateDirectory=kurpejovica
StateDirectoryMode=0750
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable kurpejovica
sudo systemctl restart kurpejovica

step "Setting up the web server"
# Caddy gets and renews the HTTPS certificate by itself
sudo tee /etc/caddy/Caddyfile > /dev/null <<EOF
# Written by deploy.sh, which replaces this file on every run
$DOMAIN {
	encode gzip
	header {
		Strict-Transport-Security "max-age=31536000"
		X-Content-Type-Options nosniff
		X-Frame-Options DENY
		X-Robots-Tag "noindex, nofollow"
		Referrer-Policy same-origin
	}

	# Photos can be up to 10 MB
	request_body {
		max_size 11MB
	}

	handle /api/* {
		reverse_proxy 127.0.0.1:3000
	}
	handle /images/* {
		reverse_proxy 127.0.0.1:3000
	}

	# These file names change with their content, so browsers can keep them
	handle /assets/* {
		root * $APP_DIR/frontend/dist
		header Cache-Control "public, max-age=31536000, immutable"
		file_server
	}
	handle {
		root * $APP_DIR/frontend/dist
		header Cache-Control no-cache
		try_files {path} /index.html
		file_server
	}
}
EOF
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl enable caddy
sudo systemctl reload-or-restart caddy

step "Checking that the API answers"
for attempt in {1..15}; do
    if curl -fsS http://127.0.0.1:3000/health > /dev/null 2>&1; then
        echo
        echo "✅ Done. Open https://$DOMAIN"
        echo "   Not loading? The domain must point to this server. Once it does, HTTPS"
        echo "   can take a few minutes. See what it is doing with: sudo journalctl -u caddy -n 30"
        exit 0
    fi
    sleep 2
done
fail "The API did not start. See why with: sudo journalctl -u kurpejovica -n 50"
