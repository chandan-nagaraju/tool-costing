const express = require("express");
const { getDb } = require("../db/sqlite");
const { defaultRates } = require("../services/excelEngine");
const { getFullToolData } = require("./tools");
const { buildPartPdfBuffer } = require("../pdf/partPdf");

const router = express.Router();
const db = getDb();

router.get("/parts", (req, res) => {
  const companyId = req.companyId;
  const parts = db
    .prepare(
      `SELECT id, part_name AS partName, annual_volume AS annualVolume, created_at AS createdAt,
       part_description AS partDescription, tool_life AS toolLife, sheet_thickness AS sheetThickness,
       unit, ss_buyer AS ssBuyer, development_referred_by AS developmentReferredBy, quote_by AS quoteBy,
       status, approved_at AS approvedAt
       FROM parts WHERE company_id = ? ORDER BY id DESC`
    )
    .all(companyId);
  res.json({ parts });
});

router.get("/parts/:partId", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db
    .prepare(
      `SELECT id, part_name AS partName, annual_volume AS annualVolume, created_at AS createdAt,
       part_description AS partDescription, tool_life AS toolLife, sheet_thickness AS sheetThickness,
       unit, ss_buyer AS ssBuyer, development_referred_by AS developmentReferredBy, quote_by AS quoteBy,
       status, approved_at AS approvedAt
       FROM parts WHERE id = ? AND company_id = ?`
    )
    .get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  res.json({ part });
});

router.post("/parts/:partId/approve", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db.prepare("SELECT id, status FROM parts WHERE id = ? AND company_id = ?").get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  if (part.status === "approved") return res.json({ partId, status: "approved", alreadyApproved: true });
  db.prepare("UPDATE parts SET status = 'approved', approved_at = datetime('now') WHERE id = ?").run(partId);
  const updated = db
    .prepare(
      `SELECT id, part_name AS partName, annual_volume AS annualVolume, status, approved_at AS approvedAt FROM parts WHERE id = ?`
    )
    .get(partId);
  res.json({ part: updated, approved: true });
});

router.patch("/parts/:partId", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const body = req.body || {};
  const part = db.prepare("SELECT id, status FROM parts WHERE id = ? AND company_id = ?").get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  if (part.status === "approved") return res.status(400).json({ error: "Part is approved and cannot be edited" });
  const partName = body.partName != null ? String(body.partName).trim() : null;
  const annualVolume = body.annualVolume != null ? Number(body.annualVolume) : null;
  const partDescription = body.partDescription != null ? String(body.partDescription) : null;
  const toolLife = body.toolLife != null ? String(body.toolLife) : null;
  const sheetThickness = body.sheetThickness != null ? String(body.sheetThickness) : null;
  const unit = body.unit != null ? String(body.unit) : null;
  const ssBuyer = body.ssBuyer != null ? String(body.ssBuyer) : null;
  const developmentReferredBy = body.developmentReferredBy != null ? String(body.developmentReferredBy) : null;
  const quoteBy = body.quoteBy != null ? String(body.quoteBy) : null;

  const updates = [];
  const values = [];
  if (partName !== null) {
    updates.push("part_name = ?");
    values.push(partName);
  }
  if (annualVolume !== null) {
    updates.push("annual_volume = ?");
    values.push(Number.isFinite(annualVolume) && annualVolume > 0 ? Math.floor(annualVolume) : 1);
  }
  if (partDescription !== null) {
    updates.push("part_description = ?");
    values.push(partDescription);
  }
  if (toolLife !== null) {
    updates.push("tool_life = ?");
    values.push(toolLife);
  }
  if (sheetThickness !== null) {
    updates.push("sheet_thickness = ?");
    values.push(sheetThickness);
  }
  if (unit !== null) {
    updates.push("unit = ?");
    values.push(unit);
  }
  if (ssBuyer !== null) {
    updates.push("ss_buyer = ?");
    values.push(ssBuyer);
  }
  if (developmentReferredBy !== null) {
    updates.push("development_referred_by = ?");
    values.push(developmentReferredBy);
  }
  if (quoteBy !== null) {
    updates.push("quote_by = ?");
    values.push(quoteBy);
  }
  if (updates.length === 0) {
    const partRow = db
      .prepare(
        `SELECT id, part_name AS partName, annual_volume AS annualVolume, part_description AS partDescription, tool_life AS toolLife, sheet_thickness AS sheetThickness, unit, ss_buyer AS ssBuyer, development_referred_by AS developmentReferredBy, quote_by AS quoteBy FROM parts WHERE id = ?`
      )
      .get(partId);
    return res.json({ part: partRow });
  }
  values.push(partId);
  db.prepare(`UPDATE parts SET ${updates.join(", ")} WHERE id = ?`).run(...values);
  const partRow = db
    .prepare(
      `SELECT id, part_name AS partName, annual_volume AS annualVolume, part_description AS partDescription, tool_life AS toolLife, sheet_thickness AS sheetThickness, unit, ss_buyer AS ssBuyer, development_referred_by AS developmentReferredBy, quote_by AS quoteBy FROM parts WHERE id = ?`
    )
    .get(partId);
  res.json({ part: partRow });
});

router.delete("/parts/:partId", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db.prepare("SELECT id, status FROM parts WHERE id = ? AND company_id = ?").get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  if (part.status === "approved") return res.status(400).json({ error: "Part is approved and cannot be deleted" });
  db.prepare("DELETE FROM parts WHERE id = ?").run(partId);
  res.json({ deleted: true, partId });
});

router.post("/parts", (req, res) => {
  const { partName, annualVolume } = req.body || {};
  if (!partName) return res.status(400).json({ error: "partName is required" });

  const companyId = req.companyId;
  const annual = Number(annualVolume || 1);
  const info = db
    .prepare("INSERT INTO parts (company_id, part_name, annual_volume) VALUES (?, ?, ?)")
    .run(companyId, String(partName), Number.isFinite(annual) && annual > 0 ? Math.floor(annual) : 1);

  const part = db
    .prepare("SELECT id, part_name AS partName, annual_volume AS annualVolume, created_at AS createdAt FROM parts WHERE id = ?")
    .get(info.lastInsertRowid);
  res.json({ part });
});

router.get("/parts/:partId/tools", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db.prepare("SELECT id FROM parts WHERE id = ? AND company_id = ?").get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  const tools = db
    .prepare(
      "SELECT id, part_id AS partId, tool_name AS toolName, tool_type AS toolType, status, totals_json AS totalsJson, updated_at AS updatedAt FROM tools WHERE part_id = ? ORDER BY id DESC"
    )
    .all(partId)
    .map((t) => ({
      ...t,
      totals: safeJson(t.totalsJson),
    }));
  res.json({ tools });
});

router.post("/parts/:partId/tools", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db.prepare("SELECT id FROM parts WHERE id = ? AND company_id = ?").get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  const { toolName, toolType } = req.body || {};
  if (!toolName) return res.status(400).json({ error: "toolName is required" });

  // Start with global Cost/Hr settings (if any), merged over defaultRates
  let ratesJson = "{}";
  try {
    const row = db.prepare("SELECT value FROM settings WHERE company_id = ? AND key = 'rates'").get(companyId);
    let stored = {};
    if (row) {
      try {
        stored = JSON.parse(row.value || "{}");
      } catch {
        stored = {};
      }
    }
    ratesJson = JSON.stringify({ ...defaultRates(), ...stored });
  } catch {
    ratesJson = JSON.stringify(defaultRates());
  }

  const info = db
    .prepare(
      "INSERT INTO tools (company_id, part_id, tool_name, tool_type, header_json, formulas_json, constants_json, rates_json, totals_json) VALUES (?, ?, ?, ?, '{}', '{}', '{}', ?, '{}')"
    )
    .run(companyId, partId, String(toolName), String(toolType || ""), ratesJson);

  const tool = db
    .prepare(
      "SELECT id, part_id AS partId, tool_name AS toolName, tool_type AS toolType, header_json AS headerJson, formulas_json AS formulasJson, constants_json AS constantsJson, rates_json AS ratesJson, totals_json AS totalsJson FROM tools WHERE id = ?"
    )
    .get(info.lastInsertRowid);

  // When a new tool is created, pre-populate its component and material-grade lists
  // from the global libraries so the user does not need to re-enter them on page 2.
  const tt = String(tool.toolType || "").trim();
  const tx = db.transaction(() => {
    if (tt) {
      const typeComponents = db
        .prepare(
          "SELECT description FROM tool_type_components WHERE company_id = ? AND tool_type = ? ORDER BY id ASC"
        )
        .all(companyId, tt);
      const insertComp = db.prepare(
        "INSERT OR IGNORE INTO tool_components (tool_id, description) VALUES (?, ?)"
      );
      for (const row of typeComponents) {
        insertComp.run(tool.id, row.description);
      }
    }

    const globalMats = db
      .prepare("SELECT material FROM global_material_grades WHERE company_id = ? ORDER BY material ASC")
      .all(companyId);
    const insertMat = db.prepare(
      "INSERT OR IGNORE INTO tool_material_grades (tool_id, material) VALUES (?, ?)"
    );
    for (const row of globalMats) {
      insertMat.run(tool.id, row.material);
    }
  });
  tx();

  res.json({
    tool: {
      ...tool,
      header: safeJson(tool.headerJson),
      formulas: safeJson(tool.formulasJson),
      constants: safeJson(tool.constantsJson),
      rates: safeJson(tool.ratesJson),
      totals: safeJson(tool.totalsJson),
      rawMaterialRows: [],
      machiningRows: [],
      standardElements: [],
      otherCosts: [],
      recovery: { recoveryRmCost: 0, recoveryOtherItems: 0 },
      final: { transportationFollowup: 0, rejection: 0 },
    },
  });
});

router.get("/parts/:partId/components", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db.prepare("SELECT id FROM parts WHERE id = ? AND company_id = ?").get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  const rows = db
    .prepare("SELECT id, description FROM part_components WHERE part_id = ? ORDER BY description ASC")
    .all(partId);
  res.json({ components: rows });
});

router.post("/parts/:partId/components", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db.prepare("SELECT id FROM parts WHERE id = ? AND company_id = ?").get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  const { description, descriptions } = req.body || {};
  const list = descriptions && Array.isArray(descriptions)
    ? descriptions.map((d) => String(d).trim()).filter(Boolean)
    : description != null
      ? [String(description).trim()].filter(Boolean)
      : [];
  if (list.length === 0) return res.status(400).json({ error: "description or descriptions array required" });
  const insert = db.prepare("INSERT OR IGNORE INTO part_components (part_id, description) VALUES (?, ?)");
  const tx = db.transaction(() => {
    for (const d of list) insert.run(partId, d);
  });
  tx();
  const components = db
    .prepare("SELECT id, description FROM part_components WHERE part_id = ? ORDER BY description ASC")
    .all(partId);
  res.json({ components });
});

router.delete("/parts/:partId/components/:id", (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db.prepare("SELECT id FROM parts WHERE id = ? AND company_id = ?").get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  const id = Number(req.params.id);
  db.prepare("DELETE FROM part_components WHERE id = ? AND part_id = ?").run(id, partId);
  const components = db
    .prepare("SELECT id, description FROM part_components WHERE part_id = ? ORDER BY description ASC")
    .all(partId);
  res.json({ components });
});

function safeJson(s) {
  try {
    return s ? JSON.parse(s) : {};
  } catch {
    return {};
  }
}

// Returns one PDF with all tool sheets for this part merged (one page per tool + summary). Used by Part Tools page download.
router.get("/parts/:partId/pdf", async (req, res) => {
  const partId = Number(req.params.partId);
  const companyId = req.companyId;
  const part = db
    .prepare("SELECT id, part_name AS partName, annual_volume AS annualVolume FROM parts WHERE id = ? AND company_id = ?")
    .get(partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  const toolRows = db.prepare("SELECT id FROM tools WHERE part_id = ? ORDER BY id DESC").all(partId);
  const tools = toolRows.map((r) => getFullToolData(r.id, companyId)).filter(Boolean);
  try {
    const buffer = await buildPartPdfBuffer({ part, tools });
    const filename = `Quotation_${String(part.partName || "Part").replace(/\s+/g, "_")}.pdf`;
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.contentType("application/pdf");
    res.send(buffer);
  } catch (e) {
    res.status(500).json({ error: e.message || "PDF generation failed" });
  }
});

module.exports = router;

