/**
 * Shared test setup: a clean schema plus one account per role.
 *
 * This WIPES the database, so it only runs against a name ending in "_test".
 */
import pool, { query } from '../src/database/db.js'
import initializeSchema from '../src/database/schema.js'
import { createUser } from '../src/models/User.js'
import { generateToken } from '../src/utils/jwt.js'

export const PASSWORD = 'correct-horse'

export const resetDatabase = async () => {
  if (!/_test$/.test(process.env.DB_NAME || '')) {
    throw new Error('Tests wipe the database: DB_NAME must end in "_test"')
  }
  await query('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
  await initializeSchema()
  await initializeSchema() // Migrating twice must be harmless

  const accounts = {}
  for (const role of ['admin', 'editor', 'viewer']) {
    const user = await createUser({ email: `${role}@test.local`, password: PASSWORD, name: role, role })
    accounts[role] = { ...user, auth: `Bearer ${generateToken(user)}` }
  }
  return accounts
}

export const closeDatabase = () => pool.end()
