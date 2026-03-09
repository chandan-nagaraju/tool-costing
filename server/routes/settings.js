const express = require("express");
const { getDb } = require("../db/sqlite");
const { defaultRates } = require("../services/excelEngine");

const router = express.Router();
const db = getDb();

// ---- Cost / Hr (global rates) ----

router.get("/settings/rates", (req, res) => {
  const companyId = req.companyId;
  const row = db.prepare("SELECT value FROM settings WHERE company_id = ? AND key = 'rates'").get(companyId);
  let stored = {};
  if (row) {
    try {
      stored = JSON.parse(row.value || "{}");
    } catch {
      stored = {};
    }
  }
  const rates = { ...defaultRates(), ...stored };
  res.json({ rates });
});

router.put("/settings/rates", (req, res) => {
  const companyId = req.companyId;
  const body = req.body || {};
  const rates = body.rates && typeof body.rates === "object" ? body.rates : {};
  const stmt = db.prepare(
    "INSERT INTO settings (company_id, key, value) VALUES (?, 'rates', ?) ON CONFLICT(company_id, key) DO UPDATE SET value = excluded.value"
  );
  stmt.run(companyId, JSON.stringify(rates));
  res.json({ saved: true, rates });
});

// ---- Global Supplier (default for quote sheet header) ----

router.get("/settings/supplier", (req, res) => {
  const companyId = req.companyId;
  const row = db.prepare("SELECT value FROM settings WHERE company_id = ? AND key = 'supplier'").get(companyId);
  const supplier = row && row.value != null ? String(row.value) : "";
  res.json({ supplier });
});

router.put("/settings/supplier", (req, res) => {
  const companyId = req.companyId;
  const supplier = req.body?.supplier != null ? String(req.body.supplier) : "";
  const stmt = db.prepare(
    "INSERT INTO settings (company_id, key, value) VALUES (?, 'supplier', ?) ON CONFLICT(company_id, key) DO UPDATE SET value = excluded.value"
  );
  stmt.run(companyId, supplier);
  res.json({ saved: true, supplier });
});

// ---- Components per tool type (master library) ----

router.get("/settings/tool-types", (req, res) => {
  const companyId = req.companyId;
  const rows = db
    .prepare("SELECT DISTINCT tool_type AS toolType FROM tool_type_components WHERE company_id = ? ORDER BY tool_type ASC")
    .all(companyId);
  res.json({ toolTypes: rows.map((r) => r.toolType) });
});

router.get("/settings/tool-type-components", (req, res) => {
  const companyId = req.companyId;
  const toolType = String(req.query.toolType || "").trim();
  if (!toolType) return res.json({ toolType, components: [] });
  const rows = db
    .prepare(
      "SELECT id, tool_type AS toolType, description FROM tool_type_components WHERE company_id = ? AND tool_type = ? ORDER BY id ASC"
    )
    .all(companyId, toolType);
  res.json({ toolType, components: rows });
});

router.post("/settings/tool-type-components", (req, res) => {
  const companyId = req.companyId;
  const { toolType, description, descriptions } = req.body || {};
  const tt = String(toolType || "").trim();
  if (!tt) return res.status(400).json({ error: "toolType is required" });

  const list =
    descriptions && Array.isArray(descriptions)
      ? descriptions.map((d) => String(d).trim()).filter(Boolean)
      : description != null
        ? [String(description).trim()].filter(Boolean)
        : [];
  if (list.length === 0) return res.status(400).json({ error: "description or descriptions array required" });

  const insert = db.prepare(
    "INSERT OR IGNORE INTO tool_type_components (company_id, tool_type, description) VALUES (?, ?, ?)"
  );
  const tx = db.transaction(() => {
    for (const d of list) insert.run(companyId, tt, d);
  });
  tx();

  const rows = db
    .prepare(
      "SELECT id, tool_type AS toolType, description FROM tool_type_components WHERE company_id = ? AND tool_type = ? ORDER BY id ASC"
    )
    .all(companyId, tt);
  res.json({ toolType: tt, components: rows });
});

router.put("/settings/tool-type-components/:id", (req, res) => {
  const companyId = req.companyId;
  const id = Number(req.params.id);
  const { description } = req.body || {};
  if (!Number.isFinite(id)) return res.status(400).json({ error: "invalid id" });
  db.prepare("UPDATE tool_type_components SET description = ? WHERE id = ? AND company_id = ?").run(String(description ?? "").trim(), id, companyId);
  const row = db.prepare("SELECT id, tool_type AS toolType, description FROM tool_type_components WHERE id = ? AND company_id = ?").get(id, companyId);
  res.json({ component: row });
});

router.delete("/settings/tool-type-components/:id", (req, res) => {
  const companyId = req.companyId;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: "invalid id" });
  db.prepare("DELETE FROM tool_type_components WHERE id = ? AND company_id = ?").run(id, companyId);
  res.json({ deleted: true });
});

// ---- Global material details (Material Grade, Density, Rate/kg) ----

router.get("/settings/material-grades", (req, res) => {
  const companyId = req.companyId;
  const rows = db
    .prepare(
      "SELECT id, material, density, rate_per_kg AS ratePerKg FROM global_material_grades WHERE company_id = ? ORDER BY id ASC"
    )
    .all(companyId);
  res.json({ materials: rows });
});

router.post("/settings/material-grades", (req, res) => {
  const companyId = req.companyId;
  const { material, density, ratePerKg, materials } = req.body || {};
  const list =
    materials && Array.isArray(materials)
      ? materials.map((m) => ({
          material: String(m.material ?? "").trim(),
          density: Number(m.density) || 0,
          ratePerKg: Number(m.ratePerKg) || 0,
        })).filter((m) => m.material !== "")
      : material != null && String(material).trim() !== ""
        ? [{ material: String(material).trim(), density: Number(density) || 0, ratePerKg: Number(ratePerKg) || 0 }]
        : [];
  if (list.length === 0)
    return res.status(400).json({ error: "material (and optional density, ratePerKg) or materials array required" });

  const insert = db.prepare(
    "INSERT INTO global_material_grades (company_id, material, density, rate_per_kg) VALUES (?, ?, ?, ?)"
  );
  const tx = db.transaction(() => {
    for (const m of list) insert.run(companyId, m.material, m.density, m.ratePerKg);
  });
  tx();

  const rows = db
    .prepare(
      "SELECT id, material, density, rate_per_kg AS ratePerKg FROM global_material_grades WHERE company_id = ? ORDER BY id ASC"
    )
    .all(companyId);
  res.json({ materials: rows });
});

router.put("/settings/material-grades/:id", (req, res) => {
  const companyId = req.companyId;
  const id = Number(req.params.id);
  const { material, density, ratePerKg } = req.body || {};
  if (!Number.isFinite(id)) return res.status(400).json({ error: "invalid id" });
  db
    .prepare(
      "UPDATE global_material_grades SET material = ?, density = ?, rate_per_kg = ? WHERE id = ? AND company_id = ?"
    )
    .run(String(material ?? "").trim(), Number(density) || 0, Number(ratePerKg) || 0, id, companyId);
  const row = db
    .prepare(
      "SELECT id, material, density, rate_per_kg AS ratePerKg FROM global_material_grades WHERE id = ? AND company_id = ?"
    )
    .get(id, companyId);
  res.json({ material: row });
});

router.delete("/settings/material-grades/:id", (req, res) => {
  const companyId = req.companyId;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: "invalid id" });
  db.prepare("DELETE FROM global_material_grades WHERE id = ? AND company_id = ?").run(id, companyId);
  const rows = db
    .prepare(
      "SELECT id, material, density, rate_per_kg AS ratePerKg FROM global_material_grades WHERE company_id = ? ORDER BY id ASC"
    )
    .all(companyId);
  res.json({ materials: rows });
});

// ---- Global standard elements (Element Desc + Rate / no) ----

router.get("/settings/standard-elements", (req, res) => {
  const companyId = req.companyId;
  const rows = db
    .prepare(
      "SELECT id, element_description AS elementDescription, rate_per_no AS ratePerNo FROM global_standard_elements WHERE company_id = ? ORDER BY id ASC"
    )
    .all(companyId);
  res.json({ elements: rows });
});

router.post("/settings/standard-elements", (req, res) => {
  const companyId = req.companyId;
  const { elementDescription, ratePerNo, elements } = req.body || {};
  const list =
    elements && Array.isArray(elements)
      ? elements
          .map((e) => ({
            elementDescription: String(e.elementDescription ?? "").trim(),
            ratePerNo: Number(e.ratePerNo) || 0,
          }))
          .filter((e) => e.elementDescription !== "")
      : elementDescription != null
        ? [{ elementDescription: String(elementDescription).trim(), ratePerNo: Number(ratePerNo) || 0 }]
        : [];
  if (list.length === 0)
    return res.status(400).json({ error: "elementDescription and ratePerNo (or elements array) required" });

  const insert = db.prepare(
    "INSERT INTO global_standard_elements (company_id, element_description, rate_per_no) VALUES (?, ?, ?)"
  );
  const tx = db.transaction(() => {
    for (const e of list) insert.run(companyId, e.elementDescription, e.ratePerNo);
  });
  tx();

  const rows = db
    .prepare(
      "SELECT id, element_description AS elementDescription, rate_per_no AS ratePerNo FROM global_standard_elements WHERE company_id = ? ORDER BY id ASC"
    )
    .all(companyId);
  res.json({ elements: rows });
});

router.put("/settings/standard-elements/:id", (req, res) => {
  const companyId = req.companyId;
  const id = Number(req.params.id);
  const { elementDescription, ratePerNo } = req.body || {};
  if (!Number.isFinite(id)) return res.status(400).json({ error: "invalid id" });
  db
    .prepare(
      "UPDATE global_standard_elements SET element_description = ?, rate_per_no = ? WHERE id = ? AND company_id = ?"
    )
    .run(String(elementDescription ?? "").trim(), Number(ratePerNo) || 0, id, companyId);
  const row = db
    .prepare(
      "SELECT id, element_description AS elementDescription, rate_per_no AS ratePerNo FROM global_standard_elements WHERE id = ? AND company_id = ?"
    )
    .get(id, companyId);
  res.json({ element: row });
});

router.delete("/settings/standard-elements/:id", (req, res) => {
  const companyId = req.companyId;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: "invalid id" });
  db.prepare("DELETE FROM global_standard_elements WHERE id = ? AND company_id = ?").run(id, companyId);
  res.json({ deleted: true });
});

// ---- Global other costs (Category + Cost Per Hour) ----

router.get("/settings/other-costs", (req, res) => {
  const companyId = req.companyId;
  const rows = db
    .prepare(
      "SELECT id, category, cost_per_hour AS costPerHour FROM global_other_costs WHERE company_id = ? ORDER BY id ASC"
    )
    .all(companyId);
  res.json({ otherCosts: rows });
});

router.post("/settings/other-costs", (req, res) => {
  const companyId = req.companyId;
  const { category, costPerHour, otherCosts } = req.body || {};
  const list =
    otherCosts && Array.isArray(otherCosts)
      ? otherCosts
          .map((o) => ({
            category: String(o.category ?? "").trim(),
            costPerHour: Number(o.costPerHour) || 0,
          }))
          .filter((o) => o.category !== "")
      : category != null && String(category).trim() !== ""
        ? [{ category: String(category).trim(), costPerHour: Number(costPerHour) || 0 }]
        : [];
  if (list.length === 0)
    return res.status(400).json({ error: "category and costPerHour (or otherCosts array) required" });

  const insert = db.prepare(
    "INSERT INTO global_other_costs (company_id, category, cost_per_hour) VALUES (?, ?, ?)"
  );
  const tx = db.transaction(() => {
    for (const o of list) insert.run(companyId, o.category, o.costPerHour);
  });
  tx();

  const rows = db
    .prepare(
      "SELECT id, category, cost_per_hour AS costPerHour FROM global_other_costs WHERE company_id = ? ORDER BY id ASC"
    )
    .all(companyId);
  res.json({ otherCosts: rows });
});

router.put("/settings/other-costs/:id", (req, res) => {
  const companyId = req.companyId;
  const id = Number(req.params.id);
  const { category, costPerHour } = req.body || {};
  if (!Number.isFinite(id)) return res.status(400).json({ error: "invalid id" });
  db
    .prepare("UPDATE global_other_costs SET category = ?, cost_per_hour = ? WHERE id = ? AND company_id = ?")
    .run(String(category ?? "").trim(), Number(costPerHour) || 0, id, companyId);
  const row = db
    .prepare("SELECT id, category, cost_per_hour AS costPerHour FROM global_other_costs WHERE id = ? AND company_id = ?")
    .get(id, companyId);
  res.json({ otherCost: row });
});

router.delete("/settings/other-costs/:id", (req, res) => {
  const companyId = req.companyId;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: "invalid id" });
  db.prepare("DELETE FROM global_other_costs WHERE id = ? AND company_id = ?").run(id, companyId);
  res.json({ deleted: true });
});

module.exports = router;

