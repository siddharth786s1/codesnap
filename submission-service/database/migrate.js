#!/usr/bin/env node
/**
 * Database migration script for submission service
 * Run this script to apply database migrations
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Get database connection from environment
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Directory containing migration files
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

// Create migrations table if it doesn't exist
async function ensureMigrationsTable() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS submission_service_migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Migrations table ready');
  } catch (error) {
    console.error('❌ Failed to create migrations table:', error);
    throw error;
  }
}

// Get list of applied migrations
async function getAppliedMigrations() {
  try {
    const result = await pool.query('SELECT name FROM submission_service_migrations');
    return result.rows.map(row => row.name);
  } catch (error) {
    console.error('❌ Failed to retrieve applied migrations:', error);
    throw error;
  }
}

// Apply a single migration
async function applyMigration(filename, content) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Apply the migration
    console.log(`🔄 Applying migration: ${filename}`);
    await client.query(content);
    
    // Record that the migration was applied
    await client.query(
      'INSERT INTO submission_service_migrations (name) VALUES ($1)',
      [filename]
    );
    
    await client.query('COMMIT');
    console.log(`✅ Applied migration: ${filename}`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`❌ Failed to apply migration ${filename}:`, error);
    throw error;
  } finally {
    client.release();
  }
}

// Run all pending migrations
async function runMigrations() {
  try {
    await ensureMigrationsTable();
    
    // Get list of applied migrations
    const appliedMigrations = await getAppliedMigrations();
    
    // Get migration files from the directory
    const migrationFiles = fs.readdirSync(MIGRATIONS_DIR)
      .filter(file => file.endsWith('.sql'))
      .sort(); // Apply migrations in alphabetical order
    
    console.log(`📋 Found ${migrationFiles.length} migration files`);
    
    // Apply each migration that hasn't been applied yet
    for (const file of migrationFiles) {
      if (!appliedMigrations.includes(file)) {
        const filePath = path.join(MIGRATIONS_DIR, file);
        const content = fs.readFileSync(filePath, 'utf8');
        await applyMigration(file, content);
      } else {
        console.log(`⏭️  Skipping already applied migration: ${file}`);
      }
    }
    
    console.log('✅ All migrations applied successfully');
  } catch (error) {
    console.error('❌ Migration process failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run migrations
runMigrations();
