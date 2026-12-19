#!/bin/bash

# Quick Start Script for Kurpejovica Enciklopedija
# This script automates the initial setup process

set -e

# Work from the project folder, wherever this is started from
cd "$(dirname "${BASH_SOURCE[0]}")"

echo "╔════════════════════════════════════════════════════════════╗"
echo "║                                                            ║"
echo "║   Kurpejovica Enciklopedija - Quick Start Setup           ║"
echo "║                                                            ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""

# Check prerequisites
echo "Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 20.19+ or 22.12+"
    exit 1
fi

if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL is not installed. Backend won't work without it."
    echo "   Install PostgreSQL 12+ and try again."
    exit 1
fi

echo "✅ Node.js: $(node --version)"
echo "✅ PostgreSQL: $(psql --version)"
echo ""

# Frontend setup
echo "════════════════════════════════════════════════════════════"
echo "Setting up FRONTEND..."
echo "════════════════════════════════════════════════════════════"

cd frontend
echo "📦 Installing frontend dependencies..."
npm install

if [ -f ".env" ]; then
    echo "ℹ️  Frontend .env already configured"
else
    echo "VITE_API_URL=http://localhost:3000/api" > .env
    echo "✅ Created frontend .env file"
fi

echo "✅ Frontend setup complete!"
cd ..
echo ""

# Backend setup
echo "════════════════════════════════════════════════════════════"
echo "Setting up BACKEND..."
echo "════════════════════════════════════════════════════════════"

cd backend
echo "📦 Installing backend dependencies..."
npm install

# Setup environment file
if [ ! -f ".env" ]; then
    echo "📝 Creating backend environment file..."
    cat > .env << EOF
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kurpejovica_db
DB_USER=postgres
DB_PASSWORD=postgres

# Server Configuration
PORT=3000
NODE_ENV=development

# JWT Configuration
JWT_SECRET=$(node -p "require('crypto').randomBytes(32).toString('hex')")
JWT_EXPIRE=7d

# CORS Configuration
CORS_ORIGIN=http://localhost:5173
EOF
    echo "✅ Created .env file"
else
    echo "ℹ️  Backend .env already exists"
fi

# Database setup
echo ""
echo "🗄️  Setting up database..."

# Use the same connection settings as the backend
setting() { node -p "require('dotenv').config(); process.env.$1 || ''"; }
DB_NAME="$(setting DB_NAME)"
export PGHOST="$(setting DB_HOST)" PGPORT="$(setting DB_PORT)" PGUSER="$(setting DB_USER)" PGPASSWORD="$(setting DB_PASSWORD)"

if ! psql -w -d postgres -c "SELECT 1" > /dev/null; then
    echo "❌ Could not connect to PostgreSQL as '$PGUSER' on $PGHOST:$PGPORT."
    echo "   Check that it is running, set DB_USER and DB_PASSWORD in backend/.env,"
    echo "   then run this script again."
    exit 1
fi

if psql -w -d postgres -tA -c "SELECT datname FROM pg_database" | grep -qxF "$DB_NAME"; then
    echo "ℹ️  Database '$DB_NAME' already exists"
else
    echo "📝 Creating database..."
    createdb -w "$DB_NAME"
fi

# Run migrations
echo "📝 Running database migrations..."
npm run migrate

# Ask about creating the first administrator
echo ""
read -p "Would you like to create the first admin account? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    read -r -p "Admin email: " ADMIN_EMAIL
    read -r -s -p "Admin password (at least 8 characters): " ADMIN_PASSWORD
    echo
    export ADMIN_EMAIL ADMIN_PASSWORD
    npm run seed || echo "⚠️  Admin account not created. Fix the problem above, then run: npm run seed"
    echo ""
fi

cd ..
echo ""

# Final instructions
echo "════════════════════════════════════════════════════════════"
echo "✅ Setup Complete!"
echo "════════════════════════════════════════════════════════════"
echo ""
echo "📝 To start development, open two terminal windows:"
echo ""
echo "Terminal 1 - Backend:"
echo "  cd backend"
echo "  npm run dev"
echo "  (Will run on http://localhost:3000)"
echo ""
echo "Terminal 2 - Frontend:"
echo "  cd frontend"
echo "  npm run dev"
echo "  (Will run on http://localhost:5173)"
echo ""
echo "📖 Documentation:"
echo "  - Main: README.md"
echo "  - Backend: backend/README.md"
echo "  - API: backend/API.md"
echo ""
echo "🚀 Next Steps:"
echo "  1. Start both servers (see above)"
echo "  2. Visit http://localhost:5173"
echo "  3. Log in with the admin account you created"
echo "  4. Explore the application"
echo ""
echo "Happy developing! 🎉"
