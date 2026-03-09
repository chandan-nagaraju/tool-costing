const { getDb } = require("./sqlite");

const db = getDb();

/** Normalize for flexible matching (e.g. "EN 8" vs "EN8"): collapse spaces. */
function norm(s) {
  return (s == null ? "" : String(s).trim()).replace(/\s+/g, "");
}

function getMaterialByName(material, companyId) {
  if (material == null || String(material).trim() === "") return null;
  const cid = companyId == null ? 1 : companyId;
  const exact = db
    .prepare(
      "SELECT material, density, rate_per_kg AS ratePerKg, shear_strength AS shearStrength FROM materials WHERE company_id = ? AND material = ?"
    )
    .get(cid, material);
  if (exact) return exact;
  const key = norm(material);
  const rows = db
    .prepare(
      "SELECT material, density, rate_per_kg AS ratePerKg, shear_strength AS shearStrength FROM materials WHERE company_id = ?"
    )
    .all(cid);
  const found = rows.find((r) => norm(r.material) === key);
  return found || null;
}

function getAllMaterials(companyId) {
  const cid = companyId == null ? 1 : companyId;
  return db
    .prepare(
      "SELECT material, density, rate_per_kg AS ratePerKg, shear_strength AS shearStrength FROM materials WHERE company_id = ? ORDER BY material ASC"
    )
    .all(cid);
}

/** Material details from global settings (Material Grade, Density, Rate/kg). Used to override density/rate in calculations. */
function getGlobalMaterialByName(material, companyId) {
  if (material == null || String(material).trim() === "") return null;
  const cid = companyId == null ? 1 : companyId;
  const exact = db
    .prepare(
      "SELECT material, density, rate_per_kg AS ratePerKg FROM global_material_grades WHERE company_id = ? AND material = ?"
    )
    .get(cid, material);
  if (exact) return exact;
  const key = norm(material);
  const rows = db
    .prepare("SELECT material, density, rate_per_kg AS ratePerKg FROM global_material_grades WHERE company_id = ?")
    .all(cid);
  return rows.find((r) => norm(r.material) === key) || null;
}

module.exports = {
  getMaterialByName,
  getAllMaterials,
  getGlobalMaterialByName,
};

