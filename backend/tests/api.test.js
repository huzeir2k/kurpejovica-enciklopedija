import fs from 'fs'
import path from 'path'
import { jest } from '@jest/globals'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import app from '../src/app.js'
import { query } from '../src/database/db.js'
import { uploadDir } from '../src/routes/imageRoutes.js'
import { generateToken } from '../src/utils/jwt.js'
import { RELATIONSHIP_TYPES, inverseRelationship } from '../src/utils/relationships.js'
import { resetDatabase, closeDatabase, PASSWORD } from './setup.js'

jest.spyOn(console, 'log').mockImplementation(() => {})
jest.spyOn(console, 'error').mockImplementation(() => {})

let admin, editor, viewer

const as = (who, method, url) => {
  const req = request(app)[method](url)
  return who ? req.set('Authorization', who.auth) : req
}
const login = (email, password, ip = '203.0.113.1') =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password })
const photoCookie = async (who) =>
  (await login(who.email, PASSWORD).expect(200)).headers['set-cookie'][0].split(';')[0]
const newMember = async (name) =>
  (await as(editor, 'post', '/api/family-members').send({ name }).expect(201)).body
const relate = (a, b, type) =>
  as(editor, 'post', `/api/family-members/${a.id}/relationships`)
    .send({ related_member_id: b.id, relationship_type: type })

beforeEach(async () => {
  ({ admin, editor, viewer } = await resetDatabase())
})
afterAll(closeDatabase)

describe('general article sorting', () => {
  beforeEach(async () => {
    for (const title of ['B', 'A', 'C']) {
      await as(admin, 'post', '/api/general-articles').send({ title, content: 'x' }).expect(201)
    }
  })
  const titles = async (params) => {
    const res = await as(viewer, 'get', '/api/general-articles').query(params).expect(200)
    return res.body.articles.map(a => a.title).join('')
  }

  test('allowed sorts work in both directions', async () => {
    expect(await titles({ sortBy: 'title', order: 'asc' })).toBe('ABC')
    expect(await titles({ sortBy: 'title', order: 'desc' })).toBe('CBA')
  })

  test.each([
    [{ sortBy: "id;UPDATE users SET name='PWNED';--" }],
    [{ order: "DESC;UPDATE users SET name='PWNED';--" }],
    [{ sortBy: '(SELECT password_hash FROM users LIMIT 1)' }],
    [{ sortBy: ['id', 'title'] }],
    [{ order: ['ASC', 'x'] }],
    [{ sortBy: 'constructor' }],
  ])('hostile sort %j is ignored', async (params) => {
    expect(await titles(params)).toBe('CAB') // default: newest first
    const { rows } = await query("SELECT count(*)::int AS n FROM users WHERE name = 'PWNED'")
    expect(rows[0].n).toBe(0)
  })
})

describe('accounts', () => {
  const account = { email: 'new@test.local', password: 'long-enough', name: 'New Person' }

  test('only admins can register users', async () => {
    await as(null, 'post', '/api/auth/register').send(account).expect(401)
    await as(viewer, 'post', '/api/auth/register').send(account).expect(403)
    await as(editor, 'post', '/api/auth/register').send(account).expect(403)
    await as(admin, 'post', '/api/auth/register').send(account).expect(201)
  })

  test('the chosen role is kept, defaults to viewer, and is validated', async () => {
    const made = await as(admin, 'post', '/api/auth/register').send({ ...account, role: 'editor' }).expect(201)
    expect(made.body.user.role).toBe('editor')
    const plain = await as(admin, 'post', '/api/auth/register').send({ ...account, email: 'b@test.local' }).expect(201)
    expect(plain.body.user.role).toBe('viewer')
    await as(admin, 'post', '/api/auth/register').send({ ...account, email: 'c@test.local', role: 'root' }).expect(400)
  })

  test('user management is admin only and never exposes password hashes', async () => {
    for (const who of [null, viewer, editor]) {
      const status = who ? 403 : 401
      await as(who, 'get', '/api/auth/users').expect(status)
      await as(who, 'put', `/api/auth/users/${viewer.id}/role`).send({ role: 'admin' }).expect(status)
      await as(who, 'delete', `/api/auth/users/${viewer.id}`).expect(status)
    }
    const res = await as(admin, 'get', '/api/auth/users').expect(200)
    expect(res.body.users).toHaveLength(3)
    expect(JSON.stringify(res.body)).not.toContain('password')
  })

  test('role changes apply to tokens already issued', async () => {
    await as(admin, 'put', `/api/auth/users/${editor.id}/role`).send({ role: 'viewer' }).expect(200)
    await as(editor, 'post', '/api/family-members').send({ name: 'Nope' }).expect(403)
  })

  test('deactivated users are locked out immediately and cannot log in', async () => {
    await as(admin, 'delete', `/api/auth/users/${editor.id}`).expect(200)
    await as(editor, 'post', '/api/family-members').send({ name: 'Nope' }).expect(401)
    await request(app).post('/api/auth/login').send({ email: editor.email, password: PASSWORD }).expect(403)
  })

  test('admins cannot demote or deactivate themselves', async () => {
    await as(admin, 'put', `/api/auth/users/${admin.id}/role`).send({ role: 'viewer' }).expect(400)
    await as(admin, 'delete', `/api/auth/users/${admin.id}`).expect(400)
    await as(admin, 'get', '/api/auth/users').expect(200)
  })

  test('unknown users give 404 and bad roles 400', async () => {
    await as(admin, 'put', '/api/auth/users/9999/role').send({ role: 'viewer' }).expect(404)
    await as(admin, 'delete', '/api/auth/users/9999').expect(404)
    await as(admin, 'put', `/api/auth/users/${viewer.id}/role`).send({ role: 'root' }).expect(400)
  })

  test('login works, and bad credentials or tokens give 401', async () => {
    const ok = await request(app).post('/api/auth/login').send({ email: admin.email, password: PASSWORD }).expect(200)
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${ok.body.token}`).expect(200)
    await request(app).post('/api/auth/login').send({ email: admin.email, password: 'wrong-one' }).expect(401)

    const expired = jwt.sign({ id: admin.id }, process.env.JWT_SECRET, { expiresIn: -1 })
    const forged = jwt.sign({ id: admin.id }, 'another-secret')
    for (const token of ['garbage', expired, forged]) {
      await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(401)
    }
  })
})

describe('family only', () => {
  /** Every method and path the API answers, read from the app itself */
  const endpoints = app._router.stack
    .filter(layer => layer.name === 'router')
    .flatMap(({ regexp, handle }) => {
      const base = regexp.source.replace(/\\\/\?\(\?=.*$/, '').replace(/[\\^]/g, '')
      return handle.stack.flatMap(({ route }) =>
        Object.keys(route.methods).map(method => [method, base + route.path.replace(/:\w+/g, '1')]))
    })
  const open = ['/api/auth/login', '/api/auth/logout']

  test('only logging in and out works without an account', async () => {
    expect(endpoints.length).toBeGreaterThan(30)
    for (const [method, url] of endpoints.filter(([, url]) => !open.includes(url))) {
      const { status } = await request(app)[method](url)
      expect([method, url, status]).toEqual([method, url, 401])
    }
  })

  test('photos need the cookie set by logging in, and it opens nothing else', async () => {
    const file = path.join(uploadDir, 'private-test.png')
    fs.writeFileSync(file, 'x')
    const photo = (cookie) => request(app).get('/images/private-test.png').set('Cookie', cookie)
    try {
      await photo('').expect(401)
      await photo('photo_token=garbage').expect(401)
      await request(app).get('/images/no-such-photo.png').expect(401)

      const cookie = await photoCookie(viewer)
      await photo(`other=1; ${cookie}`).expect(200).expect('Cache-Control', 'private, no-cache')
      await request(app).get('/api/family-members').set('Cookie', cookie).expect(401)

      await as(admin, 'delete', `/api/auth/users/${viewer.id}`).expect(200)
      await photo(cookie).expect(401)
    } finally {
      fs.unlinkSync(file)
    }
  })

  test('the cookie is locked down, renewed by a session check and cleared by logging out', async () => {
    const plain = (await login(viewer.email, PASSWORD).expect(200)).headers['set-cookie'][0]
    expect(plain).toMatch(/Path=\/images;.*HttpOnly; SameSite=Lax$/)
    const secure = await login(viewer.email, PASSWORD).set('X-Forwarded-Proto', 'https').expect(200)
    expect(secure.headers['set-cookie'][0]).toMatch(/; Secure/)

    const token = generateToken(viewer)
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(200)
    expect(me.headers['set-cookie'][0]).toContain(`photo_token=${token}`)

    const out = await request(app).post('/api/auth/logout').expect(204)
    expect(out.headers['set-cookie'][0]).toMatch(/^photo_token=; Path=\/images; Expires=Thu, 01 Jan 1970/)
  })
})

describe('password guessing', () => {
  test('is stopped per connection, without counting successful logins', async () => {
    const ip = '203.0.113.50'
    for (let i = 0; i < 25; i++) await login(viewer.email, PASSWORD, ip).expect(200)
    for (let i = 0; i < 20; i++) await login(`guess${i}@test.local`, 'wrong-one', ip).expect(401)
    await login(viewer.email, PASSWORD, ip).expect(429)
    await login(viewer.email, PASSWORD, '203.0.113.51').expect(200)
  })

  test('is stopped per account when spread over many connections', async () => {
    const email = 'target@test.local'
    await as(admin, 'post', '/api/auth/register').send({ email, password: PASSWORD, name: 'Target' }).expect(201)
    for (let i = 0; i < 50; i++) await login('Target@test.local', 'wrong-one', `198.51.100.${i}`).expect(401)
    await login(email, PASSWORD, '198.51.100.200').expect(429)
    await login(viewer.email, PASSWORD, '198.51.100.200').expect(200)
  })
})

describe('passwords', () => {
  const change = (who, current_password, new_password) =>
    as(who, 'put', '/api/auth/password').send({ current_password, new_password })
  const NEW = 'a-better-one'

  test('changing your own keeps this session and ends all others', async () => {
    const cookie = await photoCookie(viewer)
    const { body, headers } = await change(viewer, PASSWORD, NEW).expect(200)
    const me = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)

    expect((await me(body.token).expect(200)).body).not.toHaveProperty('token_version')
    expect(headers['set-cookie'][0]).toContain(`photo_token=${body.token}`)
    await as(viewer, 'get', '/api/family-members').expect(401)
    await request(app).get('/images/none.png').set('Cookie', cookie).expect(401)

    await login(viewer.email, PASSWORD).expect(401)
    const again = await login(viewer.email, NEW).expect(200)
    await me(again.body.token).expect(200)
    await as(editor, 'get', '/api/family-members').expect(200)
  })

  test('changing needs the right current password and a long enough new one', async () => {
    await as(null, 'put', '/api/auth/password').send({ current_password: PASSWORD, new_password: NEW }).expect(401)
    await change(viewer, 'wrong-one', NEW).expect(403)
    await change(viewer, PASSWORD, 'short').expect(400)
    await login(viewer.email, PASSWORD).expect(200)
  })

  test('guessing the current password is stopped', async () => {
    const made = await as(admin, 'post', '/api/auth/register')
      .send({ email: 'left-open@test.local', password: PASSWORD, name: 'Left Open' }).expect(201)
    // IDs restart for every test, so use one no other test has
    await query('UPDATE users SET id = 777 WHERE id = $1', [made.body.user.id])
    const who = { auth: `Bearer ${generateToken({ ...made.body.user, id: 777 })}` }
    for (let i = 0; i < 10; i++) await change(who, 'wrong-one', NEW).expect(403)
    await change(who, PASSWORD, NEW).expect(429)
  })

  test('an admin can reset someone else, which logs them out', async () => {
    const reset = (who, id, password = NEW) => as(who, 'put', `/api/auth/users/${id}/password`).send({ password })
    await reset(editor, viewer.id).expect(403)
    await reset(admin, admin.id).expect(400)
    await reset(admin, 9999).expect(404)
    await reset(admin, viewer.id, 'short').expect(400)
    await as(viewer, 'get', '/api/family-members').expect(200)

    await reset(admin, viewer.id).expect(200)
    await as(viewer, 'get', '/api/family-members').expect(401)
    await login(viewer.email, PASSWORD).expect(401)
    await login(viewer.email, NEW).expect(200)

    const { rows } = await query("SELECT * FROM audit_logs WHERE table_name = 'users' AND record_id = $1", [viewer.id])
    expect(rows).toHaveLength(1)
    expect(JSON.stringify(rows)).not.toContain(NEW)
    expect(rows[0].user_id).toBe(admin.id)
  })

  test('sessions from before this feature keep working until the password changes', async () => {
    const old = { ...viewer, auth: `Bearer ${jwt.sign({ id: viewer.id, role: 'viewer' }, process.env.JWT_SECRET, { expiresIn: '7d' })}` }
    await as(old, 'get', '/api/auth/me').expect(200)
    await change(old, PASSWORD, NEW).expect(200)
    await as(old, 'get', '/api/auth/me').expect(401)
  })
})

describe('family members', () => {
  const blanks = { birth_year: null, death_year: null, birth_place: null, occupation: null, short_bio: null }

  test('optional fields may be null on create and can be cleared on update', async () => {
    const { body } = await as(editor, 'post', '/api/family-members').send({ name: 'Hamza', ...blanks }).expect(201)
    await as(editor, 'put', `/api/family-members/${body.id}`).send({ occupation: 'Teacher', birth_year: 1950 }).expect(200)
    const cleared = await as(editor, 'put', `/api/family-members/${body.id}`).send(blanks).expect(200)
    expect(cleared.body).toMatchObject({ name: 'Hamza', ...blanks })
  })

  test('viewers cannot write, and bad input is rejected', async () => {
    await as(viewer, 'post', '/api/family-members').send({ name: 'Nope' }).expect(403)
    await as(editor, 'post', '/api/family-members').send({ name: null }).expect(400)
    await as(viewer, 'get', '/api/family-members/abc').expect(400)
  })
})

describe('relationships', () => {
  const seenFrom = async (person) => {
    const { body } = await as(viewer, 'get', `/api/family-members/${person.id}`).expect(200)
    return Object.fromEntries(body.relationships.map(r => [r.name, r.relationship_type]))
  }

  test.each(RELATIONSHIP_TYPES)('%s reads correctly from both sides', async (type) => {
    const a = await newMember('Person A')
    const b = await newMember('Person B')
    await relate(a, b, type).expect(201)
    expect(await seenFrom(b)).toEqual({ 'Person A': type })
    expect(await seenFrom(a)).toEqual({ 'Person B': inverseRelationship(type) })
    expect(inverseRelationship(type)).toBeTruthy()
  })

  test('a parent is listed as parent of the child, and vice versa', async () => {
    const father = await newMember('Hamza')
    const son = await newMember('Abid')
    await relate(father, son, 'parent').expect(201)
    const sonTree = (await as(viewer, 'get', `/api/family-members/${son.id}/tree`)).body
    const fatherTree = (await as(viewer, 'get', `/api/family-members/${father.id}/tree`)).body
    expect(sonTree.parents.map(p => p.name)).toEqual(['Hamza'])
    expect(sonTree.children).toEqual([])
    expect(fatherTree.children.map(p => p.name)).toEqual(['Abid'])
    expect(fatherTree.parents).toEqual([])
  })

  test('the tree lists only actual relatives', async () => {
    const a = await newMember('Person A')
    const cousin = await newMember('Cousin')
    await newMember('Stranger')
    await relate(a, cousin, 'cousin').expect(201)
    const { body } = await as(viewer, 'get', `/api/family-members/${a.id}/tree`).expect(200)
    expect(body.relatives.map(r => r.name)).toEqual(['Cousin'])
  })

  test('self links, unknown types and duplicates are rejected', async () => {
    const a = await newMember('Person A')
    const b = await newMember('Person B')
    await relate(a, a, 'sibling').expect(400)
    await relate(a, b, 'nemesis').expect(400)
    await relate(a, { id: 9999 }, 'parent').expect(404)
    await relate(a, b, 'parent').expect(201)
    await relate(a, b, 'parent').expect(409)
    await relate(b, a, 'child').expect(409)
    await relate(a, b, 'spouse').expect(201)
    await relate(b, a, 'spouse').expect(409)
  })

  test('can be removed from either side, and is audited', async () => {
    const a = await newMember('Person A')
    const b = await newMember('Person B')
    for (const side of [a, b]) {
      const { id } = (await relate(a, b, 'uncle').expect(201)).body
      await as(editor, 'delete', `/api/family-members/${side.id}/relationships/${id}`).expect(200)
      expect(await seenFrom(a)).toEqual({})
      expect(await seenFrom(b)).toEqual({})
    }
    const { rows } = await query("SELECT user_id FROM audit_logs WHERE table_name = 'family_relationships' AND action = 'DELETE'")
    expect(rows.map(r => r.user_id)).toEqual([editor.id, editor.id])
  })

  test('removing clears mirrored old rows but nothing else', async () => {
    const a = await newMember('Person A')
    const b = await newMember('Person B')
    const c = await newMember('Person C')
    await query(
      `INSERT INTO family_relationships (member_id, related_member_id, relationship_type)
       VALUES ($1, $2, 'uncle'), ($2, $1, 'nephew'), ($1, $2, 'uncle'), ($1, $2, 'cousin'), ($1, $3, 'uncle')`,
      [a.id, b.id, c.id])
    const { relationships } = (await as(viewer, 'get', `/api/family-members/${b.id}`)).body
    const uncle = relationships.find(r => r.relationship_type === 'uncle')
    await as(editor, 'delete', `/api/family-members/${b.id}/relationships/${uncle.relationship_id}`).expect(200)
    expect(await seenFrom(b)).toEqual({ 'Person A': 'cousin' })
    expect(await seenFrom(c)).toEqual({ 'Person A': 'uncle' })
  })

  test('removal needs an editor and a relationship of that member', async () => {
    const a = await newMember('Person A')
    const b = await newMember('Person B')
    const stranger = await newMember('Stranger')
    const { id } = (await relate(a, b, 'parent').expect(201)).body
    const url = `/api/family-members/${a.id}/relationships/${id}`
    await as(null, 'delete', url).expect(401)
    await as(viewer, 'delete', url).expect(403)
    await as(editor, 'delete', `/api/family-members/${stranger.id}/relationships/${id}`).expect(404)
    await as(editor, 'delete', `/api/family-members/${a.id}/relationships/9999`).expect(404)
    await as(editor, 'delete', `/api/family-members/${a.id}/relationships/abc`).expect(400)
    expect(await seenFrom(a)).toEqual({ 'Person B': 'child' })
  })

  test('old data stored in both directions shows once', async () => {
    const a = await newMember('Person A')
    const b = await newMember('Person B')
    await query(
      `INSERT INTO family_relationships (member_id, related_member_id, relationship_type)
       VALUES ($1, $2, 'parent'), ($2, $1, 'child'), ($1, $2, 'parent')`, [a.id, b.id])
    const { body } = await as(viewer, 'get', `/api/family-members/${a.id}`)
    expect(body.relationships).toHaveLength(1)
  })
})

describe('biographies and translations', () => {
  let member, article
  const read = async (lang) =>
    (await as(viewer, 'get', `/api/articles/${member.id}`).query({ lang }).expect(200)).body
  const translate = (who, lang, content = '<p>Hello</p>') =>
    as(who, 'put', `/api/articles/${article.id}/translations/${lang}`).send({ content })

  beforeEach(async () => {
    await newMember('Padding') // Keeps member and article IDs different
    member = await newMember('Hamza')
    article = (await as(admin, 'post', '/api/articles')
      .send({ family_member_id: member.id, language: 'sr', content: '<p>Zdravo</p>' }).expect(201)).body
  })

  test('the list includes member names', async () => {
    const { body } = await as(viewer, 'get', '/api/articles').expect(200)
    expect(body).toHaveLength(1)
    expect(body[0]).toMatchObject({ member_name: 'Hamza', id: article.id })
    expect((await as(viewer, 'get', `/api/articles/member/${member.id}`).expect(200)).body).toHaveLength(1)
  })

  test('readers get the translation, or the original marked as fallback', async () => {
    expect(await read('sr')).toMatchObject({ content: '<p>Zdravo</p>', language: 'sr', is_fallback: false })
    expect(await read('en')).toMatchObject({ content: '<p>Zdravo</p>', language: 'sr', is_fallback: true })
    const saved = await translate(admin, 'en').expect(200)
    expect(saved.body.is_auto_translated).toBe(false)
    expect(await read('en')).toMatchObject({ content: '<p>Hello</p>', language: 'en', is_fallback: false })
    expect(await read('de')).toMatchObject({ language: 'sr', is_fallback: true })
    expect(await read('sr')).toMatchObject({ content: '<p>Zdravo</p>' })
  })

  test('saving again replaces the translation and is audited', async () => {
    await translate(admin, 'en').expect(200)
    await translate(admin, 'en', '<p>Hi</p>').expect(200)
    expect((await read('en')).content).toBe('<p>Hi</p>')
    const list = await as(viewer, 'get', `/api/articles/${article.id}/translations`)
    expect(list.body).toHaveLength(1)
    const { rows } = await query("SELECT action FROM audit_logs WHERE table_name = 'article_translations' ORDER BY id")
    expect(rows.map(r => r.action)).toEqual(['CREATE', 'UPDATE'])
  })

  test('translations are admin only and validated', async () => {
    await translate(null, 'en').expect(401)
    await translate(editor, 'en').expect(403)
    await translate(admin, 'xx').expect(400)
    await translate(admin, 'sr').expect(400)
    await translate(admin, 'en', '').expect(400)
    await as(admin, 'put', '/api/articles/9999/translations/en').send({ content: 'x' }).expect(404)
    await as(admin, 'post', `/api/articles/${article.id}/translate`).send({ targetLanguage: 'en' }).expect(404)
  })

  test('templates still fill an empty new article; updates need content', async () => {
    const other = await newMember('Abid')
    const made = await as(admin, 'post', '/api/articles')
      .send({ family_member_id: other.id, content: '', template_type: 'infobox' }).expect(201)
    expect(made.body.content).toContain('wiki-infobox')
    await as(admin, 'put', `/api/articles/${article.id}`).send({}).expect(400)
    await as(admin, 'put', `/api/articles/${article.id}`).send({ content: 'New' }).expect(200)
  })

  test('supported languages are listed', async () => {
    expect((await as(viewer, 'get', '/api/articles/languages').expect(200)).body).toHaveLength(9)
  })
})

describe('page history', () => {
  const historyOf = async (kind, id, who = viewer) =>
    (await as(who, 'get', `/api/${kind}/${id}/history`).expect(200)).body.history

  test('a member page collects details, biography, translation and relationship edits', async () => {
    const other = await newMember('Abid')
    const member = await newMember('Hamza')
    const url = `/api/family-members/${member.id}`
    await as(editor, 'put', url).send({ occupation: 'Teacher' }).expect(200)
    await as(editor, 'put', url).send({ occupation: 'Teacher' }).expect(200) // no change, not an edit
    await relate(member, other, 'parent').expect(201)
    const article = (await as(admin, 'post', '/api/articles')
      .send({ family_member_id: member.id, content: 'One' }).expect(201)).body
    await as(admin, 'put', `/api/articles/${article.id}`).send({ content: 'Two' }).expect(200)
    await as(admin, 'put', `/api/articles/${article.id}/translations/en`).send({ content: 'Deux' }).expect(200)

    const history = await historyOf('family-members', member.id)
    expect(history.map(h => `${h.subject} ${h.action} ${h.user_name}`)).toEqual([
      'translation created admin',
      'biography updated admin',
      'biography created admin',
      'relationship created editor',
      'details updated editor',
      'details created editor',
    ])
    expect(history[0].language).toBe('en')
    expect(history[1].changes).toEqual([{ field: 'content', before: 'One', after: 'Two' }])
    expect(history[3].relative).toEqual({ name: 'Abid', relationship_type: 'child' })
    expect(history[4].changes).toEqual([{ field: 'occupation', before: null, after: 'Teacher' }])

    const otherHistory = await historyOf('family-members', other.id)
    expect(otherHistory.map(h => h.subject)).toEqual(['relationship', 'details'])
    expect(otherHistory[0].relative).toEqual({ name: 'Hamza', relationship_type: 'parent' })
  })

  test('a deleted biography stays in the history', async () => {
    const member = await newMember('Hamza')
    const { id } = (await as(admin, 'post', '/api/articles')
      .send({ family_member_id: member.id, content: 'Gone' }).expect(201)).body
    await as(admin, 'delete', `/api/articles/${id}`).expect(200)
    const history = await historyOf('family-members', member.id)
    expect(history.map(h => h.action)).toEqual(['deleted', 'created', 'created'])
    expect(history[0].changes).toEqual([{ field: 'content', before: 'Gone', after: null }])
  })

  test('general articles have their own history', async () => {
    const { id } = (await as(admin, 'post', '/api/general-articles').send({ title: 'Village', content: 'Old' }).expect(201)).body
    await as(admin, 'put', `/api/general-articles/${id}`).send({ title: 'Village', content: 'New' }).expect(200)
    const history = await historyOf('general-articles', id)
    expect(history).toHaveLength(2)
    await as(admin, 'put', `/api/general-articles/${id}`).send({ title: 'Village', content: 'New', category: 'Places' }).expect(200)
    const kept = await as(admin, 'put', `/api/general-articles/${id}`).send({ title: 'Village', content: 'Newer' }).expect(200)
    expect(kept.body.category).toBe('Places')
    const cleared = await as(admin, 'put', `/api/general-articles/${id}`).send({ title: 'Village', content: 'Newer', category: null }).expect(200)
    expect(cleared.body.category).toBeNull()
    expect(history[0].changes).toEqual([{ field: 'content', before: 'Old', after: 'New' }])
  })

  test('history needs a login and an existing page', async () => {
    const member = await newMember('Hamza')
    await as(null, 'get', `/api/family-members/${member.id}/history`).expect(401)
    await as(null, 'get', '/api/general-articles/1/history').expect(401)
    await as(viewer, 'get', '/api/family-members/9999/history').expect(404)
    await as(viewer, 'get', '/api/general-articles/9999/history').expect(404)
  })
})

describe('images', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  const upload = (who, member, options = { filename: 'photo.png', contentType: 'image/png' }) =>
    as(who, 'post', '/api/images/upload').field('family_member_id', member.id).attach('file', png, options)

  test('an editor can upload, view, edit and delete', async () => {
    const member = await newMember('Hamza')
    const { image } = (await upload(editor, member).expect(201)).body
    await request(app).get(image.url).set('Cookie', await photoCookie(viewer)).expect(200).expect('Content-Type', /png/)
    const listed = await as(viewer, 'get', `/api/images/member/${member.id}`).expect(200)
    expect(listed.body.images).toHaveLength(1)
    const edited = await as(editor, 'put', `/api/images/${image.id}`).send({ caption: 'At home' }).expect(200)
    expect(edited.body.caption).toBe('At home')
    await as(editor, 'delete', `/api/images/${image.id}`).expect(200)
    await request(app).get(image.url).set('Cookie', await photoCookie(viewer)).expect(404)
    expect(fs.existsSync(path.join(uploadDir, image.filename))).toBe(false)
  })

  test('one photo at a time is the portrait, and it is listed first', async () => {
    const member = await newMember('Hamza')
    const other = await newMember('Abid')
    const first = (await upload(editor, member).expect(201)).body.image
    const second = (await upload(editor, member).expect(201)).body.image
    const choose = (image, owner) => as(editor, 'put', `/api/images/${image.id}`)
      .send({ is_primary: true, family_member_id: owner.id })
    for (const image of [second, first]) {
      await choose(image, member).expect(200)
      const { images } = (await as(viewer, 'get', `/api/images/member/${member.id}`)).body
      expect(images[0].id).toBe(image.id)
      expect(images.filter(i => i.is_primary)).toHaveLength(1)
    }
    await choose(first, other).expect(400)
    expect((await as(viewer, 'get', `/api/images/member/${member.id}/primary`).expect(200)).body.id).toBe(first.id)
  })

  test('the stored extension follows the image type, not the filename', async () => {
    const member = await newMember('Hamza')
    const res = await upload(editor, member, { filename: 'evil.html', contentType: 'image/png' }).expect(201)
    expect(res.body.image.filename).toMatch(/\.png$/)
    await as(editor, 'delete', `/api/images/${res.body.image.id}`).expect(200)
  })

  const filesOnDisk = () => fs.readdirSync(uploadDir).length
  const fill = (column, ownerId, count) =>
    query(
      `INSERT INTO images (${column}, filename, file_path)
       SELECT $1, 'old-' || n, 'missing/old-' || n FROM generate_series(1, $2::int) n`,
      [ownerId, count])
  const listed = async (kind, id) =>
    (await as(viewer, 'get', `/api/images/${kind}/${id}`).expect(200)).body.images

  test('the tenth photo is accepted, the eleventh refused, and deleting makes room', async () => {
    const member = await newMember('Hamza')
    await fill('family_member_id', member.id, 9)
    const tenth = (await upload(editor, member).expect(201)).body.image
    const before = filesOnDisk()
    const refused = await upload(editor, member).expect(409)
    expect(refused.body.error).toMatch(/already has 10 photos/)
    expect(filesOnDisk()).toBe(before)
    await as(editor, 'delete', `/api/images/${tenth.id}`).expect(200)
    await upload(editor, member).expect(201)
    await upload(editor, await newMember('Someone else')).expect(201)
  })

  test('the limit also covers general articles', async () => {
    const { id } = (await as(admin, 'post', '/api/general-articles').send({ title: 'Village', content: 'x' }).expect(201)).body
    const add = () => as(admin, 'post', '/api/images/upload').field('article_id', id)
      .attach('file', png, { filename: 'a.png', contentType: 'image/png' })
    await fill('article_id', id, 9)
    await add().expect(201)
    await add().expect(409)
  })

  test('simultaneous uploads cannot pass the limit', async () => {
    const member = await newMember('Hamza')
    await fill('family_member_id', member.id, 8)
    const before = filesOnDisk()
    const results = await Promise.all(Array.from({ length: 8 }, () => upload(editor, member)))
    expect(results.map(r => r.status).sort()).toEqual([201, 201, 409, 409, 409, 409, 409, 409])
    expect(await listed('member', member.id)).toHaveLength(10)
    expect(filesOnDisk()).toBe(before + 2)
  })

  test('photos already over the limit stay visible', async () => {
    const member = await newMember('Hamza')
    await fill('family_member_id', member.id, 13)
    expect(await listed('member', member.id)).toHaveLength(13)
  })

  test('uploading to someone who does not exist leaves no file', async () => {
    const before = filesOnDisk()
    await upload(editor, { id: 9999 }).expect(404)
    await upload(editor, { id: 'abc' }).expect(400)
    expect(filesOnDisk()).toBe(before)
  })

  test('viewers, other file types and oversized files are refused', async () => {
    const member = await newMember('Hamza')
    await upload(viewer, member).expect(403)
    await upload(editor, member, { filename: 'a.svg', contentType: 'image/svg+xml' }).expect(400)
    await as(editor, 'post', '/api/images/upload').field('family_member_id', member.id)
      .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1), { filename: 'big.png', contentType: 'image/png' })
      .expect(400)
  })
})

describe('general articles', () => {
  const create = (fields = {}) =>
    as(admin, 'post', '/api/general-articles').send({ title: 'Village', category: 'Places', content: 'x', ...fields })

  test('can be read, updated and deleted by an admin, and every change is audited', async () => {
    const { id } = (await create().expect(201)).body
    expect((await as(viewer, 'get', `/api/general-articles/${id}`).expect(200)).body.title).toBe('Village')

    const updated = await as(admin, 'put', `/api/general-articles/${id}`).send({ title: 'The village' }).expect(200)
    expect(updated.body.title).toBe('The village')
    expect(updated.body.category).toBe('Places') // untouched fields are kept

    await as(admin, 'delete', `/api/general-articles/${id}`).expect(200)
    await as(viewer, 'get', `/api/general-articles/${id}`).expect(404)

    const { rows } = await query(
      "SELECT action FROM audit_logs WHERE table_name = 'general_articles' AND record_id = $1 ORDER BY id", [id])
    expect(rows.map(r => r.action)).toEqual(['CREATE', 'UPDATE', 'DELETE'])
  })

  test('only admins can write, and title and content are required', async () => {
    await as(editor, 'post', '/api/general-articles').send({ title: 'T', content: 'x' }).expect(403)
    await create({ title: '' }).expect(400)
    await create({ content: undefined }).expect(400)
    const { id } = (await create().expect(201)).body
    await as(editor, 'put', `/api/general-articles/${id}`).send({ title: 'No' }).expect(403)
    await as(viewer, 'delete', `/api/general-articles/${id}`).expect(403)
  })

  test('a missing article gives 404 for every action', async () => {
    await as(viewer, 'get', '/api/general-articles/999999').expect(404)
    await as(viewer, 'get', '/api/general-articles/999999/history').expect(404)
    await as(admin, 'put', '/api/general-articles/999999').send({ title: 'x' }).expect(404)
    await as(admin, 'delete', '/api/general-articles/999999').expect(404)
  })

  test('categories are listed once each, in order, and can filter the list', async () => {
    await create({ title: 'A', category: 'Stories' }).expect(201)
    await create({ title: 'B', category: 'Places' }).expect(201)
    await create({ title: 'C', category: 'Places' }).expect(201)
    await create({ title: 'D', category: null }).expect(201)
    expect((await as(viewer, 'get', '/api/general-articles/categories').expect(200)).body.categories
      .map(c => c.category ?? c)).toEqual(['Places', 'Stories'])
    const places = await as(viewer, 'get', '/api/general-articles').query({ category: 'Places' }).expect(200)
    expect(places.body.articles.map(a => a.title).sort()).toEqual(['B', 'C'])
  })
})

describe('family member search', () => {
  test('needs at least two characters', async () => {
    await as(viewer, 'get', '/api/family-members/search').query({ q: 'a' }).expect(400)
    await as(viewer, 'get', '/api/family-members/search').query({ q: '  ' }).expect(400)
    await as(viewer, 'get', '/api/family-members/search').expect(400)
  })

  test('matches any part of the name, whatever the case, in name order', async () => {
    for (const name of ['Hamza Kurpejović', 'Amra Kurpejović', 'Edin Hodžić']) await newMember(name)
    const res = await as(viewer, 'get', '/api/family-members/search').query({ q: 'KURPEJ' }).expect(200)
    expect(res.body.members.map(m => m.name)).toEqual(['Amra Kurpejović', 'Hamza Kurpejović'])
    expect(res.body.count).toBe(2)
  })
})

describe('deleting pages', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  const photo = async (field, id, who = admin) =>
    (await as(who, 'post', '/api/images/upload').field(field, id)
      .attach('file', png, { filename: 'p.png', contentType: 'image/png' }).expect(201)).body.image
  const onDisk = (image) => fs.existsSync(path.join(uploadDir, image.filename))

  test('deleting a member removes their relationships, biography and photo files', async () => {
    const parent = await newMember('Parent')
    const child = await newMember('Child')
    await relate(parent, child, 'parent').expect(201)
    const bio = (await as(admin, 'post', '/api/articles')
      .send({ family_member_id: child.id, language: 'sr', content: '<p>A life.</p>' }).expect(201)).body
    const image = await photo('family_member_id', child.id, editor)
    expect(onDisk(image)).toBe(true)

    await as(editor, 'delete', `/api/family-members/${child.id}`).expect(200)

    await as(viewer, 'get', `/api/family-members/${child.id}`).expect(404)
    const tree = await as(viewer, 'get', `/api/family-members/${parent.id}/tree`).expect(200)
    expect(JSON.stringify(tree.body)).not.toContain('"Child"')
    expect(onDisk(image)).toBe(false)
    expect((await query('SELECT 1 FROM articles WHERE id = $1', [bio.id])).rows).toHaveLength(0)
    const { rows } = await query(
      "SELECT action FROM audit_logs WHERE table_name = 'family_members' AND record_id = $1 AND action = 'DELETE'", [child.id])
    expect(rows).toHaveLength(1)
  })

  test('deleting a general article removes its photo files', async () => {
    const { id } = (await as(admin, 'post', '/api/general-articles').send({ title: 'Village', content: 'x' }).expect(201)).body
    const image = await photo('article_id', id)
    await as(admin, 'delete', `/api/general-articles/${id}`).expect(200)
    expect(onDisk(image)).toBe(false)
  })

  test('only editors can delete members, and a missing member gives 404', async () => {
    const member = await newMember('Hamza')
    await as(viewer, 'delete', `/api/family-members/${member.id}`).expect(403)
    await as(editor, 'delete', '/api/family-members/999999').expect(404)
  })
})
