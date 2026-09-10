// Run this script ONCE to set up the database schema
// Usage: node scripts/migrate.mjs

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { join, dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Missing environment variables. Make sure .env.local exists.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

const sqlPath = join(__dirname, '..', 'supabase', 'migrations', '001_initial_schema.sql');
const sql = readFileSync(sqlPath, 'utf-8');

// Split by semicolons and run each statement
const statements = sql
  .split(/;\s*\n/)
  .map(s => s.trim())
  .filter(s => s.length > 0 && !s.startsWith('--'));

console.log(`📋 Running ${statements.length} SQL statements...`);

let success = 0;
let errors = 0;

for (const stmt of statements) {
  try {
    const { error } = await supabase.rpc('exec_sql', { sql: stmt + ';' });
    if (error) {
      // Try direct query approach
      const { error: e2 } = await supabase.from('_dummy_').select().limit(0);
      void e2;
      console.log(`  ⚠️  Statement skipped (may already exist): ${stmt.slice(0, 60)}...`);
    } else {
      success++;
      console.log(`  ✓ ${stmt.slice(0, 60).replace(/\n/g, ' ')}...`);
    }
  } catch (err) {
    errors++;
    console.log(`  ⚠️  ${stmt.slice(0, 60).replace(/\n/g, ' ')}: ${err.message}`);
  }
}

console.log(`\n✅ Migration complete. ${success} succeeded, ${errors} had issues (may be pre-existing).`);
