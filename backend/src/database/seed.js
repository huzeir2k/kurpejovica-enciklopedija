/**
 * Database Seed Script
 * 
 * Creates the first administrator account.
 * Run this script after migration, with the first admin's credentials set
 * in the environment (or .env):
 * ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=... npm run seed
 */

import pool, { query } from './db.js'
import { hashPassword } from '../utils/password.js'

const seedDatabase = async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters) before seeding')
  }

  try {
    console.log('Seeding database...')

    const hashedPassword = await hashPassword(ADMIN_PASSWORD)
    const result = await query(
      `INSERT INTO users (email, password_hash, name, role) 
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [ADMIN_EMAIL, hashedPassword, 'Administrator', 'admin']
    )
    if (result.rows.length === 0) {
      console.log(`A user with email ${ADMIN_EMAIL} already exists; left unchanged`)
    }

    // Create sample family members
    // const members = [
    //   { name: 'Marko Kurpejović', birth_year: 1920, death_year: 1995, occupation: 'Farmer' },
    //   { name: 'Milica Kurpejović', birth_year: 1925, death_year: 2000, occupation: 'Housewife' },
    //   { name: 'Jovan Kurpejović', birth_year: 1950, death_year: null, occupation: 'Teacher' },
    //   { name: 'Dragana Kurpejović', birth_year: 1952, death_year: null, occupation: 'Doctor' },
    // ]

    // const memberResults = []
    // for (const member of members) {
    //   const result = await query(
    //     `INSERT INTO family_members (name, birth_year, death_year, occupation, short_bio) 
    //      VALUES ($1, $2, $3, $4, $5)
    //      RETURNING id`,
    //     [member.name, member.birth_year, member.death_year, member.occupation, `A member of the Kurpejović family`]
    //   )
    //   memberResults.push(result.rows[0])
    // }

    // // Create sample relationships
    // if (memberResults.length >= 2) {
    //   await query(
    //     `INSERT INTO family_relationships (member_id, related_member_id, relationship_type) 
    //      VALUES ($1, $2, $3)`,
    //     [memberResults[0].id, memberResults[1].id, 'spouse']
    //   )
    // }

    console.log('✓ Database seeded successfully')
  } catch (error) {
    throw new Error(`Error seeding database: ${error.message}`)
  }
}

seedDatabase()
  .catch((error) => {
    console.error('Seeding failed:', error.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())
