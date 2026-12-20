# Kurpejovica Enciklopedija

A **mobile-friendly Wikipedia-inspired** family encyclopedia platform with restricted editing capabilities. This is a full-stack application for documenting your family history with professional-grade security, beautiful UI, and multi-language support.

## 📋 Project Overview

**Kurpejovica Enciklopedija** is a Wikipedia-like encyclopedia dedicated to the Kurpejović family (and can be adapted for any family). Key features:

- 📱 **Mobile-First Design**: Wikipedia-inspired responsive UI that looks great on all devices
- 🎨 **Beautiful Interface**: Clean, minimal design with proper typography and spacing
- 🔐 **Restricted Access**: Only approved editors can modify content
- 🌍 **Multi-Language Support**: 9 languages (Serbo-Croatian, English, French, German, Swedish, Italian, Spanish, Albanian, Turkish)
- 👨‍👩‍👧‍👦 **Family Tree Management**: Complete family relationships and genealogy
- 📝 **Article Management**: Rich content for each family member
- 🔄 **Translations**: Written by hand, with the original shown when a language is missing
- 📊 **Audit Logging**: Complete history of all changes
- 🔒 **Security**: JWT authentication, role-based access control, encrypted passwords

## 🏗️ Architecture

### Technology Stack

**Frontend:**
- Vue.js 3 (Composition API)
- Vite (build tool)
- Vue Router (routing)
- Pinia (state management)
- Axios (HTTP client)

**Backend:**
- Node.js with Express
- PostgreSQL (database)
- JWT (authentication)
- Joi (validation)
- Docker & Docker Compose

**Deployment:**
- DigitalOcean (recommended)
- Docker containerization
- Nginx reverse proxy
- SSL/TLS with Let's Encrypt

## 📁 Project Structure

```
kurpejovica-enciklopedija/
├── frontend/                      # Vue.js frontend application
│   ├── src/
│   │   ├── components/           # Reusable Vue components
│   │   ├── pages/                # Page components (Home, Login, etc.)
│   │   ├── services/             # API service layer
│   │   ├── stores/               # Pinia state management
│   │   ├── composables/          # Vue composition API helpers
│   │   ├── router/               # Vue Router configuration
│   │   ├── utils/                # Utility functions
│   │   ├── App.vue               # Root component
│   │   └── main.js               # Entry point
│   ├── package.json
│   └── vite.config.js
│
├── backend/                       # Node.js/Express backend API
│   ├── src/
│   │   ├── controllers/          # Request handlers
│   │   ├── routes/               # API route definitions
│   │   ├── models/               # Database query functions
│   │   ├── middleware/           # Express middleware
│   │   ├── services/             # Business logic (translation, audit)
│   │   ├── validators/           # Request validation schemas
│   │   ├── utils/                # Utility functions (JWT, passwords)
│   │   ├── database/             # Database configuration and migrations
│   │   ├── app.js                # Express app: middleware and routes
│   │   └── server.js             # Entry point: starts the app
│   ├── tests/                    # API tests
│   ├── Dockerfile                # Docker image definition
│   ├── package.json
│   ├── README.md                 # Backend documentation
│   └── API.md                    # API endpoint reference
│
├── misc/                          # Notes on the image feature
├── docker-compose.yml             # Runs everything locally in containers
├── quickstart.sh                  # Local setup without Docker
├── deploy.sh                      # API setup on an Ubuntu server
├── .env.example                   # Settings for docker-compose.yml
└── README.md                      # This file
```

## 🚀 Quick Start

### Prerequisites
- Node.js 20.19+ or 22.12+
- PostgreSQL 12+
- Docker & Docker Compose (optional, for containerized setup)

### Local Development

`./quickstart.sh` does steps 1 and 2 for you, or run them yourself:

#### 1. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Frontend will run at `http://localhost:5173`

#### 2. Backend Setup
```bash
cd backend
npm install

# Configure environment
cp .env.example .env
# Edit .env with your database credentials and a JWT_SECRET

# Create the database, then its tables
createdb kurpejovica_db
npm run migrate

# Create the first admin (set ADMIN_EMAIL and ADMIN_PASSWORD in .env first)
npm run seed

# Run the tests (wipes the database, so its name must end in _test)
DB_NAME=kurpejovica_test npm test

# Start development server
npm run dev
```
Backend will run at `http://localhost:3000`

#### 3. Access Application
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000/api
- **API Health Check**: http://localhost:3000/health

### Docker Compose Setup

Runs the database, API and site in containers, for local use:

```bash
# Settings: fill in DB_PASSWORD and JWT_SECRET
cp .env.example .env

# Build and start everything (also creates the tables)
docker compose up -d --build

# Create the first admin
docker compose exec -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD=your_password \
  backend node src/database/seed.js

# View logs
docker compose logs -f

# Stop (data and photos are kept; add -v to erase them)
docker compose down
```

The site is at http://localhost:5173 and the API at http://localhost:3000. The database
is only reachable from inside Docker.

## 📚 Documentation

### Frontend
- **[Frontend README](./frontend/README.md)** - Frontend setup and architecture

### Backend
- **[Backend README](./backend/README.md)** - Backend setup and architecture
- **[API Documentation](./backend/API.md)** - Complete API endpoint reference

## 🔑 Key Features

### Authentication & Authorization
- JWT-based token authentication
- Role-based access control (viewer, editor, admin)
- Secure password hashing with bcryptjs
- Token expiration and refresh

### Multi-Language Support
- 9 language options
- Translations written by admins, no paid API
- Per-article language versioning
- Client-side language switching

### Family Tree Management
- Parent-child relationships
- Spouse relationships
- Sibling relationships
- Family tree visualization data
- Life dates and biographical info

### Article Management
- One article per family member
- Rich text content
- Version history with audit trail
- Manual translations
- Editor tracking

### Security
- SQL injection prevention (parameterized queries)
- Input validation (Joi schemas)
- CORS configuration
- Audit logging of all changes
- Secure environment variables

## 🔧 Configuration

### Environment Variables

**Backend (.env)**
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kurpejovica_db
DB_USER=postgres
DB_PASSWORD=secure_password

PORT=3000
NODE_ENV=development

JWT_SECRET=your_secret_key_here
JWT_EXPIRE=7d

UPLOAD_DIR=uploads/images

# First admin, used by npm run seed
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=at_least_8_characters

CORS_ORIGIN=http://localhost:5173
```

**Frontend (.env)**
```env
VITE_API_URL=http://localhost:3000/api
```

## 🗄️ Database Schema

### Core Tables
- **users** - User accounts with authentication
- **family_members** - Core family data
- **family_relationships** - Connections between members
- **articles** - Article content per member
- **article_translations** - Multi-language versions
- **audit_logs** - Change history

See [Backend README](./backend/README.md) for detailed schema documentation.

## ✍️ Writing Biographies

Admins write biographies under **Biographies** in the menu, as HTML with a live preview.
Toolbar buttons insert these building blocks:

```html
<!-- Infobox -->
<div class="wiki-infobox">
  <div class="infobox-title">Hamza Kurpejović</div>
  <table class="infobox-table">
    <tr><td class="label">Born:</td><td>1950, Rožaje</td></tr>
  </table>
</div>

<!-- Section -->
<section class="wiki-section">
  <h2>Early Life</h2>
  <p>Content...</p>
</section>
```

Photos already uploaded for the person can be placed in the text with **Insert photo**.
The page adds its own infobox (from the person's details, relatives and portrait), contents box,
categories and "last edited" line, so these don't need to be written by hand. Choose the portrait
with **Use as portrait** on the person's Edit tab.

### References

Write a source right after the sentence it supports. Numbers and the list at the end are automatic:

```html
He ran the school for forty years.<ref>Interview with Senad, 2019</ref>

<!-- Give a source a name to cite it more than once -->
Born in 1921.<ref name="register">Birth register, p. 14</ref>
He had three sisters.<ref name="register" />
```

### Page history

**View history** on a person or article lists who changed what and when, with the older text.
Only logged-in users can see it, because old versions may contain details that were later removed.
Photo changes are not recorded.

### Translations

To translate one, open it, pick a language under **Translations** and save your text.
Readers see the original, with a note, until a translation exists.

## 🛠️ Development Workflow

### Adding Features

1. **Backend Feature**:
   - Create controller in `src/controllers/`
   - Create/update model in `src/models/`
   - Add validation schema in `src/validators/`
   - Create routes in `src/routes/`
   - Register routes in `src/app.js`
   - Add tests in `tests/`

2. **Frontend Feature**:
   - Create Vue component in `src/components/`
   - Create page component in `src/pages/`
   - Create service in `src/services/` if API calls needed
   - Update routes in `src/router/`
   - Update stores in `src/stores/` if state needed

### Code Standards
- All functions must have JSDoc comments
- Use try-catch in async functions
- Parameterize all database queries
- Validate all input with Joi
- Log all data modifications
- Use environment variables for configuration

## 📈 API Endpoints

### Public Endpoints
- `GET /api/family-members` - List all members
- `GET /api/family-members/:id` - Get member details
- `GET /api/family-members/:id/tree` - Get family tree
- `GET /api/family-members/search?q=query` - Search members
- `GET /api/articles/:id?lang=en` - Get article

### Authenticated Endpoints
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

### Editor+ Endpoints
- `POST /api/family-members` - Create member
- `PUT /api/family-members/:id` - Update member
- `POST /api/family-members/:id/relationships` - Add a relationship
- `DELETE /api/family-members/:id/relationships/:relationshipId` - Remove a relationship
- `POST /api/images/upload` - Add a photo (up to 10 per member or article)

### Admin Endpoints
- `POST /api/articles` - Create biography
- `PUT /api/articles/:id` - Update biography
- `PUT /api/articles/:id/translations/:language` - Write a translation

See [API Documentation](./backend/API.md) for complete reference.

## 🚢 Deployment

### DigitalOcean Deployment

1. **Automated Setup** of the API and database, on a fresh Ubuntu 22.04 server:
```bash
./deploy.sh
```
It generates the database password and JWT secret in `backend/.env`. The website itself
is hosted separately: set `VITE_API_URL` in `frontend/.env.production`, run
`npm run build` in `frontend/`, and serve `frontend/dist`.

2. **Manual Setup**:
   - Create Ubuntu 22.04 Droplet
   - Follow steps in [deploy.sh](./deploy.sh)
   - Configure domain with Nginx
   - Set up SSL with Let's Encrypt

### Environment Configuration
```bash
# Production .env
NODE_ENV=production
DB_PASSWORD=strong_password_here
JWT_SECRET=long_random_secret_key
CORS_ORIGIN=https://your-domain.com
```

### Monitoring
```bash
# View service status
systemctl status kurpejovica

# View logs
journalctl -u kurpejovica -f

# Restart service
systemctl restart kurpejovica
```

## 📝 User Roles

### Viewer
- View articles and family members
- Search functionality
- View family tree

### Editor
- Create/edit family members
- Add and remove relationships
- Add and edit member photos

### Admin
- All editor permissions
- Write articles, biographies and translations
- Manage user accounts and roles

## 🔐 Security Notes

1. **Always change default passwords** before deploying
2. **Use strong JWT_SECRET** in production
3. **Enable HTTPS** with valid SSL certificate
4. **Restrict CORS_ORIGIN** to your domain
5. **Regular backups** of PostgreSQL database
6. **Monitor audit logs** for suspicious activity
7. **Update dependencies** regularly

## 🤝 Contributing

When contributing:
1. Follow code style guidelines
2. Add comprehensive comments
3. Validate all input
4. Test locally before committing
5. Update documentation
6. Create feature branches

## 📞 Support

### For Questions About:
- **Backend**: See [Backend README](./backend/README.md)
- **Frontend**: See [Frontend README](./frontend/README.md)
- **API**: See [API.md](./backend/API.md)
- **Database**: See Backend README schema section

### Troubleshooting

| Problem | Check |
|---------|-------|
| Cannot connect to PostgreSQL | It is running (`sudo systemctl status postgresql`) and the `DB_*` values in `backend/.env` are right |
| "relation does not exist" | Run `npm run migrate` in `backend/` |
| Cannot log in | An admin exists: set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then run `npm run seed` in `backend/` |
| Site cannot reach the API | http://localhost:3000/health responds, `VITE_API_URL` in `frontend/.env` is right, and `CORS_ORIGIN` in `backend/.env` matches the site's address |
| Port already in use | `lsof -i :3000` or `lsof -i :5173` shows what is using it |
| Photo refused | JPEG, PNG, WebP or GIF, up to 10 MB, and at most 10 per member or article |

## 📄 License

MIT License - Feel free to use and modify for your family needs.

## 🎯 Future Enhancements

Potential features to add:
- Viewing audit logs in the admin panel
- Timeline view of family events
- PDF export of articles
- Advanced search filters
- User profile management
- Email notifications
- Social sharing
- Mobile app (React Native)

---

**Created for the Kurpejović family. Adapt and use for any family!**
