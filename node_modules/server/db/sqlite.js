const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");

const DB_DIR = path.join(__dirname, "..", "data");
const DB_PATH = path.join(DB_DIR, "app.sqlite");

function openDb() {
  fs.mkdirSync(DB_DIR, { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS materials (
      material TEXT PRIMARY KEY,
      density REAL NOT NULL,
      rate_per_kg REAL NOT NULL,
      shear_strength REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      part_name TEXT NOT NULL,
      annual_volume INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tools (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      part_id INTEGER NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
      tool_name TEXT NOT NULL,
      tool_type TEXT NOT NULL DEFAULT '',
      header_json TEXT NOT NULL DEFAULT '{}',
      formulas_json TEXT NOT NULL DEFAULT '{}',
      constants_json TEXT NOT NULL DEFAULT '{}',
      rates_json TEXT NOT NULL DEFAULT '{}',
      totals_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'draft',
      approved_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS raw_material_rows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_id INTEGER NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      row_index INTEGER NOT NULL,
      item_description TEXT NOT NULL DEFAULT '',
      material_grade TEXT NOT NULL DEFAULT 'MS',
      dia_mm REAL NOT NULL DEFAULT 0,
      length_mm REAL NOT NULL DEFAULT 0,
      breadth_mm REAL NOT NULL DEFAULT 0,
      thick_mm REAL NOT NULL DEFAULT 0,
      qty INTEGER NOT NULL DEFAULT 0,
      rate_per_kg REAL NOT NULL DEFAULT 0,
      weight_kg REAL NOT NULL DEFAULT 0,
      material_cost REAL NOT NULL DEFAULT 0,
      UNIQUE(tool_id, row_index)
    );

    CREATE TABLE IF NOT EXISTS machining_rows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_id INTEGER NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      row_index INTEGER NOT NULL,
      times_json TEXT NOT NULL DEFAULT '{}',
      costs_json TEXT NOT NULL DEFAULT '{}',
      UNIQUE(tool_id, row_index)
    );

    CREATE TABLE IF NOT EXISTS standard_elements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_id INTEGER NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      row_index INTEGER NOT NULL,
      element_description TEXT NOT NULL DEFAULT '',
      qty REAL NOT NULL DEFAULT 0,
      uom TEXT NOT NULL DEFAULT '',
      rate_per_no REAL NOT NULL DEFAULT 0,
      cost REAL NOT NULL DEFAULT 0,
      UNIQUE(tool_id, row_index)
    );

    CREATE TABLE IF NOT EXISTS other_costs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_id INTEGER NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      row_index INTEGER NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      time_hours REAL NOT NULL DEFAULT 0,
      cost_per_hour REAL NOT NULL DEFAULT 0,
      cost REAL NOT NULL DEFAULT 0,
      UNIQUE(tool_id, row_index)
    );

    CREATE TABLE IF NOT EXISTS part_components (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      part_id INTEGER NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      UNIQUE(part_id, description)
    );

    CREATE TABLE IF NOT EXISTS tool_components (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_id INTEGER NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      UNIQUE(tool_id, description)
    );

    CREATE TABLE IF NOT EXISTS tool_material_grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_id INTEGER NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      material TEXT NOT NULL,
      UNIQUE(tool_id, material)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tool_type_components (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_type TEXT NOT NULL,
      description TEXT NOT NULL,
      UNIQUE(tool_type, description)
    );

    CREATE TABLE IF NOT EXISTS global_material_grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      material TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS global_standard_elements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      element_description TEXT NOT NULL DEFAULT '',
      rate_per_no REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS global_other_costs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL DEFAULT '',
      cost_per_hour REAL NOT NULL DEFAULT 0
    );
  `);

  // Backfill status/approved_at for existing tools if migration is run on an old DB.
  try {
    db.exec("ALTER TABLE tools ADD COLUMN status TEXT NOT NULL DEFAULT 'draft'");
  } catch (e) {
    // ignore if column already exists
  }
  try {
    db.exec("ALTER TABLE tools ADD COLUMN approved_at TEXT");
  } catch (e) {
    // ignore if column already exists
  }
  try {
    db.exec("ALTER TABLE global_material_grades ADD COLUMN density REAL NOT NULL DEFAULT 0");
  } catch (e) {
    /* column may exist */
  }
  try {
    db.exec("ALTER TABLE global_material_grades ADD COLUMN rate_per_kg REAL NOT NULL DEFAULT 0");
  } catch (e) {
    /* column may exist */
  }
  [
    "part_description",
    "tool_life",
    "sheet_thickness",
    "unit",
    "ss_buyer",
    "development_referred_by",
    "quote_by",
  ].forEach((col) => {
    try {
      db.exec(`ALTER TABLE parts ADD COLUMN ${col} TEXT DEFAULT ''`);
    } catch (e) {
      /* column may exist */
    }
  });
  try {
    db.exec("ALTER TABLE parts ADD COLUMN status TEXT NOT NULL DEFAULT 'draft'");
  } catch (e) {
    /* column may exist */
  }
  try {
    db.exec("ALTER TABLE parts ADD COLUMN approved_at TEXT");
  } catch (e) {
    /* column may exist */
  }

  // ----- Company-based (SaaS) migration -----
  db.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT,
      created_at TEXT
    );
  `);
  const companyCount = db.prepare("SELECT COUNT(*) AS c FROM companies").get().c;
  if (companyCount === 0) {
    db.prepare(
      "INSERT INTO companies (company_name, created_at) VALUES (?, datetime('now'))"
    ).run("Sri Balaji Fabrication Works");
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      company_id INTEGER REFERENCES companies(id),
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  try {
    db.exec("ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0");
  } catch (e) {
    /* column may exist */
  }

  const tablesWithCompanyId = [
    "parts",
    "tools",
    "raw_material_rows",
    "machining_rows",
    "standard_elements",
    "other_costs",
    "tool_type_components",
    "global_material_grades",
    "global_standard_elements",
    "global_other_costs",
  ];
  for (const table of tablesWithCompanyId) {
    try {
      db.exec(`ALTER TABLE ${table} ADD COLUMN company_id INTEGER`);
    } catch (e) {
      /* column may exist */
    }
  }

  // settings: composite key (company_id, key) — recreate so multiple companies can have same keys
  const settingsCols = db.prepare("PRAGMA table_info(settings)").all();
  const settingsHasCompanyId = settingsCols.some((c) => c.name === "company_id");
  if (!settingsHasCompanyId) {
    db.exec(`
      CREATE TABLE settings_new (
        company_id INTEGER NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        PRIMARY KEY (company_id, key)
      );
      INSERT INTO settings_new (company_id, key, value) SELECT 1, key, value FROM settings;
      DROP TABLE settings;
      ALTER TABLE settings_new RENAME TO settings;
    `);
  } else {
    db.exec("UPDATE settings SET company_id = 1 WHERE company_id IS NULL");
  }

  // materials: composite key (company_id, material) — recreate table
  const materialsInfo = db.prepare("PRAGMA table_info(materials)").all();
  const hasMaterialsCompanyId = materialsInfo.some((c) => c.name === "company_id");
  if (!hasMaterialsCompanyId) {
    db.exec(`
      CREATE TABLE materials_new (
        company_id INTEGER NOT NULL,
        material TEXT NOT NULL,
        density REAL NOT NULL,
        rate_per_kg REAL NOT NULL,
        shear_strength REAL NOT NULL,
        PRIMARY KEY (company_id, material)
      );
      INSERT INTO materials_new (company_id, material, density, rate_per_kg, shear_strength)
      SELECT 1, material, density, rate_per_kg, shear_strength FROM materials;
      DROP TABLE materials;
      ALTER TABLE materials_new RENAME TO materials;
    `);
  }

  const defaultCompanyId = 1;
  for (const table of tablesWithCompanyId) {
    try {
      db.prepare(`UPDATE ${table} SET company_id = ? WHERE company_id IS NULL`).run(defaultCompanyId);
    } catch (e) {
      /* ignore */
    }
  }

  // Admin user for default company (idempotent: create if missing, always fix password so login works)
  const crypto = require("node:crypto");
  const adminPasswordHash = crypto.createHash("sha256").update("changeme").digest("hex");
  const adminEmail = "chandanregins1@gmail.com";
  const userCount = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
  if (userCount === 0) {
    db.prepare(
      "INSERT INTO users (name, email, password_hash, company_id, is_admin) VALUES (?, ?, ?, ?, 1)"
    ).run("Chandan", adminEmail, adminPasswordHash, defaultCompanyId);
  } else {
    // Ensure admin can always log in with "changeme" and is marked as admin
    db.prepare("UPDATE users SET password_hash = ?, is_admin = 1 WHERE email = ?").run(adminPasswordHash, adminEmail);
  }
}

const DEFAULT_COMPANY_ID = 1;

function seedMaterials(db) {
  const count = db.prepare("SELECT COUNT(*) as c FROM materials WHERE company_id = ?").get(DEFAULT_COMPANY_ID).c;
  if (count > 0) return;
  console.log("[db] seeding materials for company", DEFAULT_COMPANY_ID);
  const insert = db.prepare(`
    INSERT INTO materials (company_id, material, density, rate_per_kg, shear_strength)
    VALUES (?, ?, ?, ?, ?)
  `);
  const rows = [
    ["MS", 7.85, 86, 250],
    ["EN8", 7.85, 118, 300],
    ["D2", 7.75, 355, 400],
    ["BSK-46", 7.85, 120, 380],
  ];
  const tx = db.transaction((r) => r.forEach(([material, density, rate_per_kg, shear_strength]) => {
    insert.run(DEFAULT_COMPANY_ID, material, density, rate_per_kg, shear_strength);
  }));
  tx(rows);
}

let _db;
function getDb() {
  if (_db) return _db;
  _db = openDb();
  migrate(_db);
  seedMaterials(_db);
  return _db;
}

module.exports = { getDb, DB_PATH, DEFAULT_COMPANY_ID };

