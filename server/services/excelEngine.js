const { evaluate } = require("mathjs");
const { getMaterialByName, getGlobalMaterialByName } = require("../db/materials");

const MACHINING_COLUMNS = [
  "roughMachining",
  "surfaceGrinding",
  "coordinateDrilling",
  "benchWork",
  "heatTreatment",
  "heatTreatment2",
  "sg2",
  "cg",
  "cuttingCharge",
  "edm",
  "wedm",
  "lathe",
  "cncMilling",
  "surfaceFinish",
  "jigBoring",
];

function toNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function round2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function safeEvalFormula(formula, scope) {
  try {
    const v = evaluate(String(formula || "0"), scope);
    return toNum(v, 0);
  } catch (err) {
    console.warn("[excelEngine] formula error", { formula, scope, err });
    return 0;
  }
}

function calcRawMaterialRow(row, companyId) {
  const grade = row.materialGrade || "MS";
  const material = getMaterialByName(grade, companyId);
  const globalMaterial = getGlobalMaterialByName(grade, companyId);
  // Density: use global when set (> 0), else materials table, so weight is never wrong when global density was left 0
  const globalDensity = globalMaterial != null ? toNum(globalMaterial.density) : 0;
  const materialDensity = material ? toNum(material.density) : 0;
  const density = globalDensity > 0 ? globalDensity : materialDensity;
  const ratePerKg = toNum(row.ratePerKg, globalMaterial?.ratePerKg ?? material?.ratePerKg ?? 0);

  const L = toNum(row.lengthMm);
  const B = toNum(row.breadthMm);
  const T = toNum(row.thickMm);
  const qty = toNum(row.qty);
  const Dia = toNum(row.diaMm);

  let weightWithExtra;
  if (Dia === 0) {
    // Block: ((L*B*T*Density)/10^6 * 1.05) * Qty
    const base = (L * B * T * density) / 1_000_000;
    weightWithExtra = base * 1.05 * qty;
  } else {
    // Round bar: (Dia*Dia*0.00617*Length/1000*1.05)*Qty
    const base = Dia * Dia * 0.00617 * (L / 1000);
    weightWithExtra = base * 1.05 * qty;
  }

  const materialCost = weightWithExtra * ratePerKg;

  return {
    ...row,
    density,
    shearStrength: material ? toNum(material.shearStrength) : 0,
    ratePerKg,
    weightKgWithExtra: weightWithExtra,
    materialCost,
  };
}

function defaultFormulas() {
  return {
    roughMachining:
      "(((L*B)/area_divisor*process_rate_rm*face_count)+((B*T)/area_divisor*process_rate_rm*face_count)+((T*L)/area_divisor*process_rate_rm*face_count))/efficiency_rm*QTY",
    surfaceGrinding:
      "(((L*B)/area_divisor*process_rate_sg*face_count)+((B*T)/area_divisor*process_rate_sg*face_count)+((T*L)/area_divisor*process_rate_sg*face_count))/efficiency_sg*QTY",
  };
}

function defaultConstants() {
  return {
    area_divisor: 100,
    process_rate_rm: 0.19,
    process_rate_sg: 0.19,
    face_count: 2,
    efficiency_rm: 85,
    efficiency_sg: 80,
  };
}

function defaultRates() {
  return {
    roughMachining: 0,
    surfaceGrinding: 0,
    coordinateDrilling: 0,
    benchWork: 0,
    heatTreatment: 0,
    heatTreatment2: 0,
    sg2: 0,
    cg: 0,
    cuttingCharge: 0,
    edm: 0,
    wedm: 0,
    lathe: 0,
    cncMilling: 0,
    surfaceFinish: 0,
    jigBoring: 0,
  };
}

function computeToolSheet(sheet, companyId) {
  // Formulas are fixed to the Excel-approved defaults; user cannot override.
  const formulas = defaultFormulas();
  const constants = { ...defaultConstants(), ...(sheet.constants || {}) };
  const rates = { ...defaultRates(), ...(sheet.rates || {}) };

  const rawRows = Array.isArray(sheet.rawMaterialRows)
    ? sheet.rawMaterialRows.map((r, idx) => ({ sNo: idx + 1, ...r }))
    : [];

  const computedRawRows = rawRows.map((r) => calcRawMaterialRow(r, companyId));
  const totalRmCostA = computedRawRows.reduce(
    (sum, r) => sum + toNum(r.materialCost),
    0
  );

  // Machining rows: one per RM row
  const machiningRows = Array.isArray(sheet.machiningRows)
    ? sheet.machiningRows
    : [];

  const computedMachining = computedRawRows.map((rmRow, idx) => {
    const userRow = machiningRows[idx] || {};
    const L = toNum(rmRow.lengthMm);
    const B = toNum(rmRow.breadthMm);
    const T = toNum(rmRow.thickMm);
    const Qty = toNum(rmRow.qty);
    const Dia = toNum(rmRow.diaMm);
    const useFormulaForRoughSurface = Dia === 0;
    const wt = toNum(rmRow.weightKgWithExtra);

    const scope = {
      L,
      B,
      T,
      QTY: Qty,
      Qty,
      area_divisor: toNum(constants.area_divisor, 100),
      process_rate_rm: toNum(constants.process_rate_rm, 0.19),
      process_rate_sg: toNum(constants.process_rate_sg, 0.19),
      face_count: toNum(constants.face_count, 2),
      efficiency_rm: toNum(constants.efficiency_rm, 85),
      efficiency_sg: toNum(constants.efficiency_sg, 80),
    };

    const times = {};
    const costs = {};

    if (useFormulaForRoughSurface) {
      times.roughMachining = round2(safeEvalFormula(formulas.roughMachining, scope));
      times.surfaceGrinding = round2(safeEvalFormula(formulas.surfaceGrinding, scope));
    } else {
      times.roughMachining = round2(toNum(userRow.roughMachining, 0));
      times.surfaceGrinding = round2(toNum(userRow.surfaceGrinding, 0));
    }

    for (const col of MACHINING_COLUMNS) {
      if (col === "roughMachining" || col === "surfaceGrinding") continue;
      if (col === "cuttingCharge") {
        // Default cutting charge time to the same value as weight (Wt. in Kgs + 5% Extra),
        // unless the user has entered a manual value.
        times[col] = round2(toNum(userRow[col], wt));
      } else {
        times[col] = round2(toNum(userRow[col], 0));
      }
    }

    for (const col of MACHINING_COLUMNS) {
      const rate = toNum(rates[col], 0);
      costs[col] = round2(toNum(times[col]) * rate);
    }

    const rowTotal = MACHINING_COLUMNS.reduce((s, c) => s + costs[c], 0);

    return {
      sNo: idx + 1,
      times,
      costs,
      rowTotal,
    };
  });

  const totalConversionCostB = computedMachining.reduce(
    (sum, r) => sum + toNum(r.rowTotal),
    0
  );

  // Standard elements
  const standardElements = Array.isArray(sheet.standardElements)
    ? sheet.standardElements.map((r, idx) => ({ sNo: idx + 1, ...r }))
    : [];
  const computedStandardElements = standardElements.map((r) => {
    const qty = toNum(r.qty);
    const ratePerNo = toNum(r.ratePerNo);
    return { ...r, cost: qty * ratePerNo };
  });
  const totalStandardElementCost = computedStandardElements.reduce(
    (s, r) => s + toNum(r.cost),
    0
  );

  // Other costs (C)
  const otherCosts = Array.isArray(sheet.otherCosts)
    ? sheet.otherCosts.map((r, idx) => ({ sNo: idx + 1, ...r }))
    : [];
  const computedOtherCosts = otherCosts.map((r) => {
    const timeHours = toNum(r.timeHours);
    const costPerHour = toNum(r.costPerHour);
    return { ...r, cost: timeHours * costPerHour };
  });
  const totalOtherCostDetails = computedOtherCosts.reduce(
    (s, r) => s + toNum(r.cost),
    0
  );

  const totalOtherCostC = totalStandardElementCost + totalOtherCostDetails;

  // Recovery (D)
  const recovery = sheet.recovery || {};
  const recoveryRmCost = toNum(recovery.recoveryRmCost);
  const recoveryOtherItems = toNum(recovery.recoveryOtherItems);
  const totalRecoveryCostD = recoveryRmCost + recoveryOtherItems;

  const subTotalCost = totalRmCostA + totalConversionCostB + totalOtherCostC - totalRecoveryCostD;

  // Final adjustments (fixed Excel formulas)
  const transportationFollowup = (subTotalCost * 2) / 100;
  const rejection = (subTotalCost * 1) / 100;
  const finalToolCost = subTotalCost + transportationFollowup + rejection;

  return {
    header: sheet.header || {},
    formulas,
    constants,
    rates,
    rawMaterialRows: computedRawRows,
    machining: {
      columns: MACHINING_COLUMNS,
      rows: computedMachining,
    },
    standardElements: computedStandardElements,
    otherCosts: computedOtherCosts,
    totals: {
      totalRmCostA,
      totalConversionCostB,
      totalStandardElementCost,
      totalOtherCostDetails,
      totalOtherCostC,
      recoveryRmCost,
      recoveryOtherItems,
      totalRecoveryCostD,
      subTotalCost,
      transportationFollowup,
      rejection,
      finalToolCost,
    },
  };
}

module.exports = { computeToolSheet, MACHINING_COLUMNS, defaultRates, defaultConstants, defaultFormulas };

