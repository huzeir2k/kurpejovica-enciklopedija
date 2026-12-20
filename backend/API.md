# Backend API Quick Reference

## Base URL
```
http://localhost:3000/api
```

## Authentication
Everything except `POST /auth/login` and `POST /auth/logout` needs a login, including reading.
Include JWT token in Authorization header:
```
Authorization: Bearer <token>
```

## Endpoints Summary

### Auth
- `POST /auth/login` - Login user; also sets the cookie that photos under `/images` need
- `POST /auth/logout` - Clear that cookie
- `GET /auth/me` - Get current user
- `PUT /auth/password` - Change own password (`current_password`, `new_password`); ends other sessions and returns a new token
- `POST /auth/register` - Create user, with optional role (admin)
- `GET /auth/users` - List users (admin)
- `PUT /auth/users/:id/role` - Change role (admin)
- `PUT /auth/users/:id/password` - Set someone else's password, ending their sessions (admin)
- `DELETE /auth/users/:id` - Deactivate user (admin)

### Family Members
- `GET /family-members` - List all (filters: name, birth_year)
- `GET /family-members/search?q=query` - Search
- `GET /family-members/:id` - Get single
- `GET /family-members/:id/history` - Edit history of the page
- `GET /family-members/:id/tree` - Get family tree
- `POST /family-members` - Create (editor+)
- `PUT /family-members/:id` - Update (editor+)
- `DELETE /family-members/:id/relationships/:relationshipId` - Remove relationship, from either person's side (editor+)
- `POST /family-members/:id/relationships` - Create relationship: `:id` is `relationship_type` of `related_member_id` (editor+)

### Articles
- `GET /articles` - List all with member names
- `GET /articles/languages` - Supported languages
- `GET /articles/:memberId?lang=en` - Get a member's article; `is_fallback` is true if not translated
- `GET /articles/:id/history` - Version history
- `GET /articles/:id/translations` - Get translations
- `POST /articles` - Create (admin)
- `PUT /articles/:id` - Update (admin)
- `PUT /articles/:id/translations/:language` - Write a translation (admin)
- `GET /articles/member/:memberId` - Get all articles for member

## Response Format

### Success
```json
{
  "data": { /* response data */ },
  "status": "ok"
}
```

### Error
```json
{
  "error": "Error message",
  "details": ["Additional info"]
}
```

## Common Status Codes
- 200 OK
- 201 Created
- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found
- 409 Conflict
- 429 Too Many Requests (failed logins)
- 500 Internal Server Error
