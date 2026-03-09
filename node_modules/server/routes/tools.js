const express = require("express");
const { getDb } = require("../db/sqlite");
const { computeToolSheet } = require("../services/excelEngine");
const { buildPartPdfBuffer } = require("../pdf/partPdf");

const router = express.Router();
const db = getDb();

function assertToolForCompany(toolId, companyId) {
  const tool = db.prepare("SELECT id, company_id FROM tools WHERE id = ?").get(toolId);
  if (!tool || tool.company_id !== companyId) return null;
  return tool;
}

function getToolComponents(toolId) {
  return db
    .prepare("SELECT id, description FROM tool_components WHERE tool_id = ? ORDER BY id ASC")
    .all(toolId);
}

function getToolMaterialGrades(toolId) {
  return db
    .prepare("SELECT id, material FROM tool_material_grades WHERE tool_id = ? ORDER BY material ASC")
    .all(toolId);
}

router.get("/tools/:toolId/components", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  if (!assertToolForCompany(toolId, companyId)) return res.status(404).json({ error: "Tool not found" });
  const components = getToolComponents(toolId);
  res.json({ components });
});

router.get("/tools/:toolId", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  const tool = db
    .prepare(
      "SELECT id, part_id AS partId, tool_name AS toolName, tool_type AS toolType, status, approved_at AS approvedAt, header_json AS headerJson, formulas_json AS formulasJson, constants_json AS constantsJson, rates_json AS ratesJson, totals_json AS totalsJson FROM tools WHERE id = ? AND company_id = ?"
    )
    .get(toolId, companyId);
  if (!tool) return res.status(404).json({ error: "Tool not found" });

  let header = safeJson(tool.headerJson);
  const partRow = db
    .prepare(
      `SELECT part_description AS partDescription, tool_life AS toolLife, sheet_thickness AS sheetThickness,
       unit, ss_buyer AS ssBuyer, development_referred_by AS developmentReferredBy, quote_by AS quoteBy
       FROM parts WHERE id = ?`
    )
    .get(tool.partId);
  if (partRow) {
    const partKeys = [
      "partDescription",
      "toolLife",
      "sheetThickness",
      "unit",
      "ssBuyer",
      "developmentReferredBy",
      "quoteBy",
    ];
    header = { ...header };
    partKeys.forEach((k) => {
      const partVal = partRow[k];
      if (partVal != null && String(partVal).trim() !== "") header[k] = String(partVal).trim();
    });
  }
  const supplierRow = db.prepare("SELECT value FROM settings WHERE company_id = ? AND key = 'supplier'").get(companyId);
  if (supplierRow && supplierRow.value != null && String(supplierRow.value).trim() !== "") {
    header = { ...header, supplier: String(supplierRow.value).trim() };
  }
  const formulas = safeJson(tool.formulasJson);
  const constants = safeJson(tool.constantsJson);
  const rates = safeJson(tool.ratesJson);
  const totalsObj = safeJson(tool.totalsJson);

  const rawMaterialRows = db
    .prepare(
      "SELECT row_index AS rowIndex, item_description AS itemDescription, material_grade AS materialGrade, dia_mm AS diaMm, length_mm AS lengthMm, breadth_mm AS breadthMm, thick_mm AS thickMm, qty, rate_per_kg AS ratePerKg FROM raw_material_rows WHERE tool_id = ? ORDER BY row_index ASC"
    )
    .all(toolId)
    .map((r) => ({
      itemDescription: r.itemDescription,
      materialGrade: r.materialGrade,
      diaMm: r.diaMm,
      lengthMm: r.lengthMm,
      breadthMm: r.breadthMm,
      thickMm: r.thickMm,
      qty: r.qty,
      ratePerKg: r.ratePerKg,
    }));

  const machiningRows = db
    .prepare("SELECT row_index AS rowIndex, times_json AS timesJson FROM machining_rows WHERE tool_id = ? ORDER BY row_index ASC")
    .all(toolId)
    .map((r) => safeJson(r.timesJson));

  const standardElements = db
    .prepare(
      "SELECT row_index AS rowIndex, element_description AS elementDescription, qty, uom, rate_per_no AS ratePerNo FROM standard_elements WHERE tool_id = ? ORDER BY row_index ASC"
    )
    .all(toolId)
    .map((r) => ({
      elementDescription: r.elementDescription,
      qty: r.qty,
      uom: r.uom,
      ratePerNo: r.ratePerNo,
    }));

  const otherCosts = db
    .prepare(
      "SELECT row_index AS rowIndex, category, time_hours AS timeHours, cost_per_hour AS costPerHour FROM other_costs WHERE tool_id = ? ORDER BY row_index ASC"
    )
    .all(toolId)
    .map((r) => ({
      category: r.category,
      timeHours: r.timeHours,
      costPerHour: r.costPerHour,
    }));

  const recovery = totalsObj.recovery || { recoveryRmCost: 0, recoveryOtherItems: 0 };
  const final = totalsObj.final || { transportationFollowup: 0, rejection: 0 };

  const sheet = {
    header,
    formulas,
    constants,
    rates,
    rawMaterialRows,
    machiningRows,
    standardElements,
    otherCosts,
    recovery,
    final,
  };

  const computed = computeToolSheet(sheet);

  // Sync global "components for tool type" into this tool's components so Item Description
  // dropdown is pre-filled without cut-paste. Only adds missing ones; does not remove existing.
  const toolType = String(tool.toolType || "").trim();
  if (toolType) {
    const globalForType = db
      .prepare("SELECT description FROM tool_type_components WHERE company_id = ? AND tool_type = ? ORDER BY id ASC")
      .all(companyId, toolType);
    const insertComp = db.prepare(
      "INSERT OR IGNORE INTO tool_components (tool_id, description) VALUES (?, ?)"
    );
    for (const row of globalForType) {
      insertComp.run(toolId, row.description);
    }
  }

  const components = getToolComponents(toolId);
  const materialGrades = getToolMaterialGrades(toolId);

  res.json({
    tool: {
      id: tool.id,
      partId: tool.partId,
      toolName: tool.toolName,
      toolType: tool.toolType,
      status: tool.status || "draft",
      approvedAt: tool.approvedAt || null,
      header,
      formulas,
      constants,
      rates,
      totals: totalsObj,
      rawMaterialRows,
      machiningRows,
      standardElements,
      otherCosts,
      recovery,
      final,
      computed,
      components,
      materialGrades,
    },
  });
});

router.post("/tools/:toolId/components", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  if (!assertToolForCompany(toolId, companyId)) return res.status(404).json({ error: "Tool not found" });
  const { description, descriptions } = req.body || {};
  const list =
    descriptions && Array.isArray(descriptions)
      ? descriptions.map((d) => String(d).trim()).filter(Boolean)
      : description != null
        ? [String(description).trim()].filter(Boolean)
        : [];
  if (list.length === 0) return res.status(400).json({ error: "description or descriptions array required" });
  const insert = db.prepare("INSERT OR IGNORE INTO tool_components (tool_id, description) VALUES (?, ?)");
  const tx = db.transaction(() => {
    for (const d of list) insert.run(toolId, d);
  });
  tx();
  res.json({ components: getToolComponents(toolId) });
});

router.post("/tools/:toolId/components/from-tool", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  if (!assertToolForCompany(toolId, companyId)) return res.status(404).json({ error: "Tool not found" });
  const rows = db
    .prepare("SELECT DISTINCT item_description FROM raw_material_rows WHERE tool_id = ? AND TRIM(item_description) != ''")
    .all(toolId)
    .map((r) => r.item_description);
  const insert = db.prepare("INSERT OR IGNORE INTO tool_components (tool_id, description) VALUES (?, ?)");
  const tx = db.transaction(() => {
    for (const d of rows) insert.run(toolId, d);
  });
  tx();
  res.json({ components: getToolComponents(toolId) });
});

router.delete("/tools/:toolId/components/:id", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  if (!assertToolForCompany(toolId, companyId)) return res.status(404).json({ error: "Tool not found" });
  const id = Number(req.params.id);
  db.prepare("DELETE FROM tool_components WHERE id = ? AND tool_id = ?").run(id, toolId);
  res.json({ components: getToolComponents(toolId) });
});

router.get("/tools/:toolId/material-grades", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  if (!assertToolForCompany(toolId, companyId)) return res.status(404).json({ error: "Tool not found" });
  const materialGrades = getToolMaterialGrades(toolId);
  res.json({ materialGrades });
});

router.post("/tools/:toolId/material-grades", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  if (!assertToolForCompany(toolId, companyId)) return res.status(404).json({ error: "Tool not found" });
  const { material, materials } = req.body || {};
  const list =
    materials && Array.isArray(materials)
      ? materials.map((m) => String(m).trim()).filter(Boolean)
      : material != null
        ? [String(material).trim()].filter(Boolean)
        : [];
  if (list.length === 0) return res.status(400).json({ error: "material or materials array required" });
  const insert = db.prepare("INSERT OR IGNORE INTO tool_material_grades (tool_id, material) VALUES (?, ?)");
  const tx = db.transaction(() => {
    for (const m of list) insert.run(toolId, m);
  });
  tx();
  res.json({ materialGrades: getToolMaterialGrades(toolId) });
});

router.delete("/tools/:toolId/material-grades/:id", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  if (!assertToolForCompany(toolId, companyId)) return res.status(404).json({ error: "Tool not found" });
  const id = Number(req.params.id);
  db.prepare("DELETE FROM tool_material_grades WHERE id = ? AND tool_id = ?").run(id, toolId);
  res.json({ materialGrades: getToolMaterialGrades(toolId) });
});

router.post("/tools/:toolId/calculate", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  if (!Number.isFinite(toolId)) return res.status(400).json({ error: "Invalid toolId" });
  if (!assertToolForCompany(toolId, companyId)) return res.status(404).json({ error: "Tool not found" });

  const sheet = req.body || {};
  console.log("[api] tool calculate", toolId);
  const computed = computeToolSheet(sheet, companyId);
  res.json({ computed });
});

router.put("/tools/:toolId", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  const payload = req.body || {};

  const tool = db.prepare("SELECT id, status FROM tools WHERE id = ? AND company_id = ?").get(toolId, companyId);
  if (!tool) return res.status(404).json({ error: "Tool not found" });
  if (tool.status === "approved") {
    return res.status(400).json({ error: "Approved tool cannot be modified" });
  }

  const computed = computeToolSheet(payload, companyId);

  // Save tool header/formulas/constants/rates/totals
  db.prepare(
    "UPDATE tools SET tool_name = ?, tool_type = ?, header_json = ?, formulas_json = ?, constants_json = ?, rates_json = ?, totals_json = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(
    String(payload.toolName || payload.header?.partDescription || "Tool"),
    String(payload.toolType || payload.header?.toolType || ""),
    JSON.stringify(payload.header || {}),
    JSON.stringify(computed.formulas || {}),
    JSON.stringify(computed.constants || {}),
    JSON.stringify(computed.rates || {}),
    JSON.stringify({
      ...computed.totals,
      recovery: payload.recovery || {},
      final: {
        transportationFollowup: computed.totals.transportationFollowup ?? 0,
        rejection: computed.totals.rejection ?? 0,
      },
    }),
    toolId
  );

  // Replace child rows (simple + consistent)
  db.prepare("DELETE FROM raw_material_rows WHERE tool_id = ?").run(toolId);
  db.prepare("DELETE FROM machining_rows WHERE tool_id = ?").run(toolId);
  db.prepare("DELETE FROM standard_elements WHERE tool_id = ?").run(toolId);
  db.prepare("DELETE FROM other_costs WHERE tool_id = ?").run(toolId);

  const rmInsert = db.prepare(`
    INSERT INTO raw_material_rows (tool_id, row_index, item_description, material_grade, dia_mm, length_mm, breadth_mm, thick_mm, qty, rate_per_kg, weight_kg, material_cost)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const machInsert = db.prepare(`
    INSERT INTO machining_rows (tool_id, row_index, times_json, costs_json)
    VALUES (?, ?, ?, ?)
  `);
  const seInsert = db.prepare(`
    INSERT INTO standard_elements (tool_id, row_index, element_description, qty, uom, rate_per_no, cost)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const ocInsert = db.prepare(`
    INSERT INTO other_costs (tool_id, row_index, category, time_hours, cost_per_hour, cost)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    const rmRows = Array.isArray(payload.rawMaterialRows) ? payload.rawMaterialRows : [];
    const machRows = Array.isArray(payload.machiningRows) ? payload.machiningRows : [];
    const seRows = Array.isArray(payload.standardElements) ? payload.standardElements : [];
    const ocRows = Array.isArray(payload.otherCosts) ? payload.otherCosts : [];

    rmRows.forEach((r, idx) => {
      const computedRm = computed.rawMaterialRows[idx] || {};
      rmInsert.run(
        toolId,
        idx,
        String(r.itemDescription || ""),
        String(r.materialGrade || "MS"),
        Number(r.diaMm || 0),
        Number(r.lengthMm || 0),
        Number(r.breadthMm || 0),
        Number(r.thickMm || 0),
        Number(r.qty || 0),
        Number(r.ratePerKg || 0),
        Number(computedRm.weightKgWithExtra || 0),
        Number(computedRm.materialCost || 0)
      );

      const userMach = machRows[idx] || {};
      const computedMachRow = computed.machining.rows[idx] || {};
      const rmRow = rmRows[idx] || {};
      const diaMm = Number(rmRow.diaMm || 0);
      const timesToSave = { ...userMach };
      if (diaMm === 0) {
        timesToSave.roughMachining = computedMachRow.times?.roughMachining ?? 0;
        timesToSave.surfaceGrinding = computedMachRow.times?.surfaceGrinding ?? 0;
      } else {
        timesToSave.roughMachining = userMach.roughMachining ?? 0;
        timesToSave.surfaceGrinding = userMach.surfaceGrinding ?? 0;
      }
      machInsert.run(
        toolId,
        idx,
        JSON.stringify(timesToSave),
        JSON.stringify(computedMachRow.costs || {})
      );
    });

    seRows.forEach((r, idx) => {
      const computedRow = computed.standardElements[idx] || {};
      seInsert.run(
        toolId,
        idx,
        String(r.elementDescription || ""),
        Number(r.qty || 0),
        String(r.uom || ""),
        Number(r.ratePerNo || 0),
        Number(computedRow.cost || 0)
      );
    });

    ocRows.forEach((r, idx) => {
      const computedRow = computed.otherCosts[idx] || {};
      ocInsert.run(
        toolId,
        idx,
        String(r.category || ""),
        Number(r.timeHours || 0),
        Number(r.costPerHour || 0),
        Number(computedRow.cost || 0)
      );
    });
  });
  tx();

  res.json({ saved: true, computed });
});

router.post("/tools/:toolId/approve", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  const tool = db
    .prepare("SELECT id, status FROM tools WHERE id = ? AND company_id = ?")
    .get(toolId, companyId);
  if (!tool) return res.status(404).json({ error: "Tool not found" });
  if (tool.status === "approved") {
    return res.json({ approved: true });
  }
  db.prepare(
    "UPDATE tools SET status = 'approved', approved_at = datetime('now') WHERE id = ?"
  ).run(toolId);
  res.json({ approved: true });
});

router.delete("/tools/:toolId", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  const tool = db
    .prepare("SELECT id, status FROM tools WHERE id = ? AND company_id = ?")
    .get(toolId, companyId);
  if (!tool) return res.status(404).json({ error: "Tool not found" });
  if (tool.status === "approved") {
    return res.status(400).json({ error: "Approved tool cannot be deleted" });
  }
  db.prepare("DELETE FROM tools WHERE id = ?").run(toolId);
  res.json({ deleted: true });
});

router.patch("/tools/:toolId", (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  const { toolName, toolType } = req.body || {};
  const tool = db.prepare("SELECT id, status FROM tools WHERE id = ? AND company_id = ?").get(toolId, companyId);
  if (!tool) return res.status(404).json({ error: "Tool not found" });
  if (tool.status === "approved") {
    return res.status(400).json({ error: "Approved tool cannot be modified" });
  }
  db.prepare(
    "UPDATE tools SET tool_name = ?, tool_type = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(String(toolName ?? "").trim() || "Tool", String(toolType ?? "").trim(), toolId);
  const updated = db
    .prepare("SELECT id, tool_name AS toolName, tool_type AS toolType, updated_at AS updatedAt FROM tools WHERE id = ?")
    .get(toolId);
  res.json({ tool: updated });
});

router.get("/tools/:toolId/pdf", async (req, res) => {
  const toolId = Number(req.params.toolId);
  const companyId = req.companyId;
  const tool = getFullToolData(toolId, companyId);
  if (!tool) return res.status(404).json({ error: "Tool not found" });
  const part = db
    .prepare("SELECT id, part_name AS partName, annual_volume AS annualVolume FROM parts WHERE id = ? AND company_id = ?")
    .get(tool.partId, companyId);
  if (!part) return res.status(404).json({ error: "Part not found" });
  try {
    const buffer = await buildPartPdfBuffer({ part, tools: [tool], skipSummary: true });
    const filename = `Tool_Sheet_${String(tool.toolName || "Tool").replace(/\s+/g, "_")}.pdf`;
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.contentType("application/pdf");
    res.send(buffer);
  } catch (e) {
    res.status(500).json({ error: e.message || "PDF generation failed" });
  }
});

function safeJson(s) {
  try {
    return s ? JSON.parse(s) : {};
  } catch {
    return {};
  }
}

/** Returns full tool payload with computed (for PDF generation). */
function getFullToolData(toolId, companyId) {
  const cid = companyId == null ? 1 : companyId;
  const tool = db
    .prepare(
      "SELECT id, part_id AS partId, tool_name AS toolName, tool_type AS toolType, header_json AS headerJson, formulas_json AS formulasJson, constants_json AS constantsJson, rates_json AS ratesJson, totals_json AS totalsJson FROM tools WHERE id = ? AND company_id = ?"
    )
    .get(toolId, cid);
  if (!tool) return null;
  const header = safeJson(tool.headerJson);
  const rates = safeJson(tool.ratesJson);
  const totalsObj = safeJson(tool.totalsJson);
  const rawMaterialRows = db
    .prepare(
      "SELECT row_index AS rowIndex, item_description AS itemDescription, material_grade AS materialGrade, dia_mm AS diaMm, length_mm AS lengthMm, breadth_mm AS breadthMm, thick_mm AS thickMm, qty, rate_per_kg AS ratePerKg FROM raw_material_rows WHERE tool_id = ? ORDER BY row_index ASC"
    )
    .all(toolId)
    .map((r) => ({
      itemDescription: r.itemDescription,
      materialGrade: r.materialGrade,
      diaMm: r.diaMm,
      lengthMm: r.lengthMm,
      breadthMm: r.breadthMm,
      thickMm: r.thickMm,
      qty: r.qty,
      ratePerKg: r.ratePerKg,
    }));
  const machiningRows = db
    .prepare("SELECT row_index AS rowIndex, times_json AS timesJson FROM machining_rows WHERE tool_id = ? ORDER BY row_index ASC")
    .all(toolId)
    .map((r) => safeJson(r.timesJson));
  const standardElements = db
    .prepare(
      "SELECT row_index AS rowIndex, element_description AS elementDescription, qty, uom, rate_per_no AS ratePerNo FROM standard_elements WHERE tool_id = ? ORDER BY row_index ASC"
    )
    .all(toolId)
    .map((r) => ({
      elementDescription: r.elementDescription,
      qty: r.qty,
      uom: r.uom,
      ratePerNo: r.ratePerNo,
    }));
  const otherCosts = db
    .prepare(
      "SELECT row_index AS rowIndex, category, time_hours AS timeHours, cost_per_hour AS costPerHour FROM other_costs WHERE tool_id = ? ORDER BY row_index ASC"
    )
    .all(toolId)
    .map((r) => ({
      category: r.category,
      timeHours: r.timeHours,
      costPerHour: r.costPerHour,
    }));
  const recovery = totalsObj.recovery || { recoveryRmCost: 0, recoveryOtherItems: 0 };
  const final = totalsObj.final || { transportationFollowup: 0, rejection: 0 };
  const sheet = {
    header,
    formulas: safeJson(tool.formulasJson),
    constants: safeJson(tool.constantsJson),
    rates,
    rawMaterialRows,
    machiningRows,
    standardElements,
    otherCosts,
    recovery,
    final,
  };
  const computed = computeToolSheet(sheet, cid);
  return {
    id: tool.id,
    partId: tool.partId,
    toolName: tool.toolName,
    toolType: tool.toolType,
    header,
    rates,
    totals: totalsObj,
    rawMaterialRows,
    machiningRows,
    standardElements,
    otherCosts,
    recovery,
    final,
    computed,
  };
}

module.exports = router;
module.exports.getFullToolData = getFullToolData;

