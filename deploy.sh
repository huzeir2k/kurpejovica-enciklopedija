#!/bin/bash

# Kurpejovica Enciklopedija Deployment Script for DigitalOcean
# This script sets up the application on a fresh Ubuntu server

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "================================"
echo "Setting up Kurpejovica Backend"
echo "================================"

# Update system packages
echo "Updating system packages..."
sudo apt-get update
sudo apt-get upgrade -y

# Install Node.js
echo "Installing Node.js..."
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL
echo "Installing PostgreSQL..."
sudo apt-get install -y postgresql postgresql-contrib

# Create application directory
echo "Setting up application directory..."
sudo mkdir -p /var/www/kurpejovica
sudo chown -R $USER:$USER /var/www/kurpejovica

# Clone repository (if not already present)
# Defaults to wherever this copy of the script was cloned from
if [ ! -d "/var/www/kurpejovica/.git" ]; then
    REPO_URL="${REPO_URL:-$(git -C "$SCRIPT_DIR" remote get-url origin 2>/dev/null || true)}"
    if [ -z "$REPO_URL" ]; then
        echo "❌ Set REPO_URL to the address of your git repository and run this again."
        exit 1
    fi
    echo "Cloning repository..."
    git clone "$REPO_URL" /var/www/kurpejovica
fi

cd /var/www/kurpejovica/backend

# Install dependencies
echo "Installing npm dependencies..."
npm ci --omit=dev

# Setup database and environment file
# .env is written last, so a failed run can simply be repeated
if [ -f ".env" ]; then
    echo "backend/.env exists: keeping it, and the database it points to"
else
    echo "Setting up PostgreSQL database..."
    read -r -p "Address of the website (e.g. https://your-domain.com): " SITE_URL
    DB_PASSWORD="$(openssl rand -hex 24)"

    # Sent on stdin so the password does not show up in the process list
    sudo -u postgres psql -v ON_ERROR_STOP=1 -q <<EOF
SELECT 'CREATE ROLE kurpejovica LOGIN'
  WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'kurpejovica') \gexec
ALTER ROLE kurpejovica WITH LOGIN PASSWORD '$DB_PASSWORD';
SELECT 'CREATE DATABASE kurpejovica_db OWNER kurpejovica'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'kurpejovica_db') \gexec
ALTER DATABASE kurpejovica_db OWNER TO kurpejovica;
EOF

    echo "Writing backend/.env..."
    (
        umask 077
        cat > .env <<EOF
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kurpejovica_db
DB_USER=kurpejovica
DB_PASSWORD=$DB_PASSWORD

PORT=3000
NODE_ENV=production
CORS_ORIGIN=${SITE_URL%/}
UPLOAD_DIR=uploads/images

JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRE=7d
EOF
    )
fi

# Run migrations
echo "Running database migrations..."
npm run migrate

# (Optional) Create the first administrator
read -p "Do you want to create the first admin account? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    read -r -p "Admin email: " ADMIN_EMAIL
    read -r -s -p "Admin password (at least 8 characters): " ADMIN_PASSWORD
    echo
    export ADMIN_EMAIL ADMIN_PASSWORD
    npm run seed || echo "⚠️  Admin account not created. Fix the problem above, then run: npm run seed"
fi

# Create systemd service for auto-start
echo "Creating systemd service..."
sudo tee /etc/systemd/system/kurpejovica.service > /dev/null <<EOF
[Unit]
Description=Kurpejovica Enciklopedija Backend
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=$USER
WorkingDirectory=/var/www/kurpejovica/backend
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=10

# Environment variables
EnvironmentFile=/var/www/kurpejovica/backend/.env

[Install]
WantedBy=multi-user.target
EOF

# Enable and start service
sudo systemctl daemon-reload
sudo systemctl enable kurpejovica
sudo systemctl restart kurpejovica

# Setup Nginx reverse proxy (optional)
echo "Setting up Nginx reverse proxy..."
sudo apt-get install -y nginx

sudo tee /etc/nginx/sites-available/kurpejovica > /dev/null <<EOF
server {
    listen 80;
    server_name _;

    # Photos can be up to 10 MB; nginx allows only 1 MB by default
    client_max_body_size 11m;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/kurpejovica /etc/nginx/sites-enabled/
sudo systemctl restart nginx

# Setup SSL with Let's Encrypt (optional)
echo "⚠️  To set up HTTPS, run:"
echo "sudo apt-get install certbot python3-certbot-nginx"
echo "sudo certbot --nginx -d your-domain.com"

echo "================================"
echo "✅ Setup Complete!"
echo "================================"
echo ""
echo "Service status:"
sudo systemctl status kurpejovica --no-pager
echo ""
echo "Next steps:"
echo "1. Check the settings in /var/www/kurpejovica/backend/.env"
echo "2. Configure domain in Nginx"
echo "3. Set up SSL certificate with certbot"
echo "4. Build and host the website: this script only sets up the API."
echo "   Set VITE_API_URL in frontend/.env.production, run npm run build in frontend/,"
echo "   and serve the frontend/dist folder"
echo "5. Monitor logs: journalctl -u kurpejovica -f"
