/**
 * wa2site — Database Setup Script
 *
 * Runs the SQL migration and seeds categories from wa2site.config.ts.
 *
 * Usage:
 *   npm run setup-db
 *
 * Requires SUPABASE_URL and SUPABASE_SERVICE_KEY in .env
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { resolve } from "path";

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in environment.");
  console.error("Set them in .env or pass them as env vars.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

async function runMigration() {
  const sqlPath = resolve(import.meta.dirname ?? __dirname, "../supabase/migrations/001_schema.sql");
  const sql = readFileSync(sqlPath, "utf-8");

  console.log("Running database migration...");
  const { error } = await supabase.rpc("exec_sql", { sql_text: sql });

  if (error) {
    console.log("");
    console.log("NOTE: The automatic migration via RPC failed (this is normal).");
    console.log("Please run the SQL migration manually:");
    console.log("  1. Go to your Supabase Dashboard > SQL Editor");
    console.log(`  2. Paste the contents of: supabase/migrations/001_schema.sql`);
    console.log("  3. Click 'Run'");
    console.log("");
    console.log("Then re-run this script to seed categories.");
    console.log("");
  } else {
    console.log("Migration completed successfully.");
  }
}

async function seedCategories() {
  let categories: string[];

  try {
    const config = (await import("../wa2site.config")).default;
    categories = config.extraction.categories;
  } catch {
    console.log("Could not load wa2site.config.ts, using default categories.");
    categories = ["General", "Health", "Finance", "Legal", "Family", "Technology", "Other"];
  }

  console.log(`\nSeeding ${categories.length} categories...`);

  const { data: existing } = await supabase.from("categories").select("name");
  const existingNames = new Set((existing ?? []).map((c: { name: string }) => c.name));

  let created = 0;
  for (let i = 0; i < categories.length; i++) {
    const name = categories[i];
    if (existingNames.has(name)) {
      console.log(`  [skip] ${name} (already exists)`);
      continue;
    }

    const slug = name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .trim();

    const { error } = await supabase
      .from("categories")
      .insert({ name, slug, display_order: i });

    if (error) {
      console.error(`  [error] ${name}: ${error.message}`);
    } else {
      console.log(`  [created] ${name}`);
      created++;
    }
  }

  console.log(`\nDone! Created ${created} categories (${existingNames.size} already existed).`);
}

async function main() {
  console.log("wa2site — Database Setup");
  console.log("========================\n");

  await runMigration();
  await seedCategories();

  console.log("\nSetup complete!");
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
