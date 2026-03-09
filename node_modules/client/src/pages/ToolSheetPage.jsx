import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { TOOL_QUOTATION_BASE } from "../config";
import { apiGet, apiPost, apiPut } from "../api";

// Preferred order for component rows (not alphabetical). Others follow after.
const PREFERRED_COMPONENT_ORDER = [
  "Top Plate",
  "Bottom Plate",
  "Die Blanking",
  "Die Back Plate",
  "Blank Punch",
  "Stripper Plate",
  "Punch Holder Blank",
  "Punch BackPlate",
  "Strip Guide",
  "Strip Chain Guide Pin",
  "Piller",
  "Bush",
];

function sortComponentsByPreferredOrder(components) {
  if (!components?.length) return components || [];
  const order = PREFERRED_COMPONENT_ORDER;
  return [...components].sort((a, b) => {
    const descA = (a.description || "").trim();
    const descB = (b.description || "").trim();
    const iA = order.indexOf(descA);
    const iB = order.indexOf(descB);
    if (iA === -1 && iB === -1) return 0;
    if (iA === -1) return 1;
    if (iB === -1) return -1;
    return iA - iB;
  });
}

const MACHINING_COLS = [
  { key: "roughMachining", label: "Rough Machining", formula: true },
  { key: "surfaceGrinding", label: "Surface Grinding", formula: true },
  { key: "coordinateDrilling", label: "Coordinate Drilling" },
  { key: "benchWork", label: "Bench Work" },
  { key: "heatTreatment", label: "Heat Treatment" },
  { key: "heatTreatment2", label: "Heat Treatment (2)" },
  { key: "sg2", label: "SG2" },
  { key: "cg", label: "CG" },
  { key: "cuttingCharge", label: "Cutting Charge" },
  { key: "edm", label: "EDM" },
  { key: "wedm", label: "WEDM" },
  { key: "lathe", label: "Lathe" },
  { key: "cncMilling", label: "CNC Milling" },
  { key: "surfaceFinish", label: "Surface Finish" },
  { key: "jigBoring", label: "Jig Boring" },
];

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function ensureLen(arr, n, factory) {
  const a = Array.isArray(arr) ? [...arr] : [];
  while (a.length < n) a.push(factory());
  return a;
}

// Editable raw material columns in table order (for Excel paste)
const RAW_MATERIAL_COL_KEYS = [
  "itemDescription",
  "materialGrade",
  "diaMm",
  "lengthMm",
  "breadthMm",
  "thickMm",
  "qty",
  "ratePerKg",
];

export default function ToolSheetPage() {
  const { partId, toolId } = useParams();
  const pid = Number(partId);
  const tid = Number(toolId);

  const [materials, setMaterials] = useState([]);
  const [tool, setTool] = useState(null);
  const [computed, setComputed] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [status, setStatus] = useState("");
  const debounceRef = useRef(null);

  const sheetPayload = useMemo(() => {
    if (!tool) return null;
    return {
      toolName: tool.toolName,
      toolType: tool.toolType,
      header: tool.header || {},
      formulas: tool.formulas || {},
      constants: tool.constants || {},
      rates: tool.rates || {},
      rawMaterialRows: tool.rawMaterialRows || [],
      machiningRows: tool.machiningRows || [],
      standardElements: tool.standardElements || [],
      otherCosts: tool.otherCosts || [],
      recovery: tool.recovery || { recoveryRmCost: 0, recoveryOtherItems: 0 },
      final: tool.final || { transportationFollowup: 0, rejection: 0 },
    };
  }, [tool]);

  async function refresh() {
    setError("");
    try {
      const [m, t] = await Promise.all([
        apiGet("/api/materials"),
        apiGet(`/api/tools/${tid}`),
      ]);
      setMaterials(m.materials || []);
      setTool(t.tool);
      if (t.tool.status === "approved") {
        setReadOnly(true);
        setStatus("This tool is APPROVED and cannot be edited.");
      }
      setComputed(t.tool.computed || null);
    } catch (e) {
      setError(e.message);
    }
  }

  const [componentOptions, setComponentOptions] = useState([]);
  const effectiveToolType = (tool?.header?.toolType ?? tool?.toolType ?? "").trim();
  useEffect(() => {
    if (!tool) return;
    setComponentOptions(sortComponentsByPreferredOrder(tool.components || []));
  }, [tool?.id]);
  useEffect(() => {
    if (!effectiveToolType) return;
    let cancelled = false;
    apiGet(`/api/settings/tool-type-components?toolType=${encodeURIComponent(effectiveToolType)}`)
      .then((r) => {
        if (!cancelled && r.components?.length)
          setComponentOptions(sortComponentsByPreferredOrder(r.components));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [effectiveToolType]);

  // Auto-add one raw material row per component for this tool type; user can delete or add rows as needed.
  useEffect(() => {
    if (!tool || readOnly || !componentOptions.length) return;
    const defaultRow = (itemDescription) => ({
      itemDescription: itemDescription || "",
      materialGrade: "MS",
      diaMm: 0,
      lengthMm: 0,
      breadthMm: 0,
      thickMm: 0,
      qty: 1,
      ratePerKg: 0,
    });
    setTool((prev) => {
      if (!prev) return prev;
      const rows = [...(prev.rawMaterialRows || [])];
      const descriptions = new Set(rows.map((r) => (r.itemDescription || "").trim()));
      const toAdd = componentOptions.filter((c) => !descriptions.has((c.description || "").trim()));
      if (toAdd.length === 0) return prev;
      toAdd.forEach((c) => rows.push(defaultRow(c.description)));
      const mach = ensureLen(prev.machiningRows || [], rows.length, () => ({}));
      return { ...prev, rawMaterialRows: rows, machiningRows: mach };
    });
  }, [tool?.id, effectiveToolType, componentOptions, readOnly]);
  const toolMaterialGrades = tool?.materialGrades || [];
  const [globalMaterialDetails, setGlobalMaterialDetails] = useState([]);
  useEffect(() => {
    apiGet("/api/settings/material-grades")
      .then((r) => setGlobalMaterialDetails(r.materials || []))
      .catch(() => {});
  }, []);
  const materialGradeOptions =
    toolMaterialGrades.length > 0
      ? toolMaterialGrades.map((g) => {
          const global = globalMaterialDetails.find((m) => (m.material || "").trim() === (g.material || "").trim());
          return {
            material: g.material,
            ratePerKg: global?.ratePerKg ?? materials.find((m) => m.material === g.material)?.ratePerKg ?? 0,
          };
        })
      : globalMaterialDetails.length > 0
        ? globalMaterialDetails.map((m) => ({ material: m.material, ratePerKg: m.ratePerKg ?? 0 }))
        : materials;

  const [globalStandardElements, setGlobalStandardElements] = useState([]);
  useEffect(() => {
    apiGet("/api/settings/standard-elements")
      .then((r) => setGlobalStandardElements(r.elements || []))
      .catch(() => {});
  }, []);

  const [globalOtherCosts, setGlobalOtherCosts] = useState([]);
  useEffect(() => {
    apiGet("/api/settings/other-costs")
      .then((r) => setGlobalOtherCosts(r.otherCosts || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
  }, [tid]);

  // If a tool has all Cost/Hr = 0 but global settings have values,
  // auto-load the global rates once so the row is not empty.
  useEffect(() => {
    async function maybeLoadGlobalRates() {
      if (!tool || readOnly) return;
      const rates = tool.rates || {};
      const keys = Object.keys(rates);
      const allZero =
        keys.length === 0 ||
        keys.every((k) => Number(rates[k] || 0) === 0);
      if (!allZero) return;
      try {
        const r = await apiGet("/api/settings/rates");
        const globalRates = r.rates || {};
        updateTool((t) => ({ ...t, rates: { ...(t.rates || {}), ...globalRates } }));
      } catch (e) {
        console.error("Failed to auto-load global rates", e);
      }
    }
    maybeLoadGlobalRates();
  }, [tool, readOnly]);

  // Auto-calc (server-side) with debounce
  useEffect(() => {
    if (!sheetPayload) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const r = await apiPost(`/api/tools/${tid}/calculate`, sheetPayload);
        setComputed(r.computed);
        setStatus("");
      } catch (e) {
        setStatus(`Calculation error: ${e.message}`);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [sheetPayload, tid]);

  function updateTool(updater) {
    setTool((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      console.log("[ui] tool updated", next);
      return next;
    });
  }

  function setHeaderField(key, value) {
    updateTool((t) => ({ ...t, header: { ...(t.header || {}), [key]: value } }));
  }

  function setConst(key, value) {
    updateTool((t) => ({
      ...t,
      constants: { ...(t.constants || {}), [key]: value },
    }));
  }

  function setFormula(key, value) {
    updateTool((t) => ({
      ...t,
      formulas: { ...(t.formulas || {}), [key]: value },
    }));
  }

  function setRate(key, value) {
    updateTool((t) => ({ ...t, rates: { ...(t.rates || {}), [key]: value } }));
  }

  function setRawRow(i, patch) {
    updateTool((t) => {
      const existing = t.rawMaterialRows || [];
      const defaultRow = () => ({
        itemDescription: "",
        materialGrade: "MS",
        diaMm: 0,
        lengthMm: 0,
        breadthMm: 0,
        thickMm: 0,
        qty: 0,
        ratePerKg: 0,
      });
      const rows = [...existing];
      while (rows.length <= i) rows.push(defaultRow());
      rows[i] = { ...rows[i], ...patch };

      const mach = [...(t.machiningRows || [])];
      while (mach.length < rows.length) mach.push({});
      return { ...t, rawMaterialRows: rows, machiningRows: mach };
    });
  }

  function addRawRow() {
    updateTool((t) => {
      const rows = [...(t.rawMaterialRows || [])];
      rows.push({
        itemDescription: "",
        materialGrade: "MS",
        diaMm: 0,
        lengthMm: 0,
        breadthMm: 0,
        thickMm: 0,
        qty: 0,
        ratePerKg: 0,
      });
      const mach = ensureLen(t.machiningRows, rows.length, () => ({}));
      return { ...t, rawMaterialRows: rows, machiningRows: mach };
    });
  }

  function removeRawRow(i) {
    updateTool((t) => {
      const rows = [...(t.rawMaterialRows || [])];
      rows.splice(i, 1);
      const mach = [...(t.machiningRows || [])];
      mach.splice(i, 1);
      return { ...t, rawMaterialRows: rows, machiningRows: mach };
    });
  }

  function setMachCell(rowIdx, key, value) {
    updateTool((t) => {
      const existing = t.machiningRows || [];
      const rows = [...existing];
      while (rows.length <= rowIdx) rows.push({});
      rows[rowIdx] = { ...rows[rowIdx], [key]: value };
      return { ...t, machiningRows: rows };
    });
  }

  function parseExcelClipboard(e) {
    const text = e.clipboardData?.getData("text") || e.clipboardData?.getData("text/plain");
    if (!text) return null;
    e.preventDefault();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/\r$/, "").trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return null;
    return lines.map((line) => line.split(/\t/));
  }

  function handleRawMaterialPaste(e, startRowIdx, startColKey) {
    if (readOnly) return;
    const grid = parseExcelClipboard(e);
    if (!grid) return;
    const startColIndex = RAW_MATERIAL_COL_KEYS.indexOf(startColKey);
    if (startColIndex === -1) return;

    updateTool((t) => {
      const raw = [...(t.rawMaterialRows || [])];
      const defaultRow = () => ({
        itemDescription: "",
        materialGrade: "MS",
        diaMm: 0,
        lengthMm: 0,
        breadthMm: 0,
        thickMm: 0,
        qty: 0,
        ratePerKg: 0,
      });
      while (raw.length < startRowIdx + grid.length) {
        raw.push(defaultRow());
      }
      const mach = ensureLen(t.machiningRows || [], raw.length, () => ({}));
      for (let r = 0; r < grid.length; r += 1) {
        const targetRow = startRowIdx + r;
        const rowVals = grid[r];
        const row = { ...(raw[targetRow] || defaultRow()) };
        for (let c = 0; c < rowVals.length; c += 1) {
          const key = RAW_MATERIAL_COL_KEYS[startColIndex + c];
          if (!key) break;
          const val = String(rowVals[c] ?? "").trim();
          if (key === "materialGrade" || key === "itemDescription") {
            row[key] = val || (key === "materialGrade" ? "MS" : "");
          } else {
            const numVal = val === "" ? (key === "qty" ? 1 : 0) : Number(val);
            row[key] = Number.isFinite(numVal) ? numVal : (key === "qty" ? 1 : 0);
          }
        }
        raw[targetRow] = row;
      }
      return { ...t, rawMaterialRows: raw, machiningRows: mach };
    });
  }

  function handleMachiningPaste(e, startRowIdx, startColKey) {
    const grid = parseExcelClipboard(e);
    if (!grid) return;
    const startColIndex = MACHINING_COLS.findIndex((c) => c.key === startColKey);
    if (startColIndex === -1) return;

    updateTool((t) => {
      const rawLen = (t.rawMaterialRows || []).length;
      const mach = [...(t.machiningRows || [])];
      for (let r = 0; r < grid.length; r += 1) {
        const targetRow = startRowIdx + r;
        if (targetRow >= rawLen) break;
        const rowVals = grid[r];
        const rowObj = { ...(mach[targetRow] || {}) };
        for (let c = 0; c < rowVals.length; c += 1) {
          const colDef = MACHINING_COLS[startColIndex + c];
          if (!colDef) break;
          const val = rowVals[c];
          if (val !== undefined && val !== "") {
            rowObj[colDef.key] = val;
          }
        }
        mach[targetRow] = rowObj;
      }
      return { ...t, machiningRows: mach };
    });
  }

  function setStdRow(i, patch) {
    updateTool((t) => {
      const existing = t.standardElements || [];
      const rows = [...existing];
      while (rows.length <= i) rows.push({ elementDescription: "", qty: 0, uom: "", ratePerNo: 0 });
      rows[i] = { ...rows[i], ...patch };
      return { ...t, standardElements: rows };
    });
  }

  function addStdRow() {
    updateTool((t) => ({
      ...t,
      standardElements: [
        ...(t.standardElements || []),
        { elementDescription: "", qty: 0, uom: "", ratePerNo: 0 },
      ],
    }));
  }

  function removeStdRow(i) {
    updateTool((t) => {
      const rows = [...(t.standardElements || [])];
      rows.splice(i, 1);
      return { ...t, standardElements: rows };
    });
  }

  function setOtherRow(i, patch) {
    updateTool((t) => {
      const existing = t.otherCosts || [];
      const rows = [...existing];
      while (rows.length <= i) rows.push({ category: "", timeHours: 0, costPerHour: 0 });
      rows[i] = { ...rows[i], ...patch };
      return { ...t, otherCosts: rows };
    });
  }

  function addOtherRow() {
    updateTool((t) => ({
      ...t,
      otherCosts: [
        ...(t.otherCosts || []),
        { category: "", timeHours: 0, costPerHour: 0 },
      ],
    }));
  }

  function removeOtherRow(i) {
    updateTool((t) => {
      const rows = [...(t.otherCosts || [])];
      rows.splice(i, 1);
      return { ...t, otherCosts: rows };
    });
  }

  async function onSave() {
    if (!tool) return;
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const r = await apiPut(`/api/tools/${tid}`, sheetPayload);
      setComputed(r.computed);
      setStatus("Saved.");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const totals = computed?.totals || tool?.totals || {};

  if (!tool) {
    return (
      <div className="page">
        <div className="panel">{error ? <div className="banner error">{error}</div> : "Loading..."}</div>
      </div>
    );
  }

  return (
    <div className="page sheet-page">
      <div className="page-header">
        <div>
          <h1 className="mono">Tool Sheet</h1>
          <p className="muted">
            Part <span className="mono">#{pid}</span> · Tool <span className="mono">#{tid}</span>
            {tool.status === "approved" && (
              <> · <span className="mono">Status: APPROVED</span></>
            )}
          </p>
        </div>
        <div className="header-actions">
          <Link className="linkbtn secondary" to={`${TOOL_QUOTATION_BASE}/parts/${pid}`}>
            Back to Tools
          </Link>
          {tool.status !== "approved" && (
            <>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={readOnly}
                  onChange={(e) => setReadOnly(e.target.checked)}
                />
                <span>Review (read-only)</span>
              </label>
              <button onClick={onSave} disabled={saving}>
                {saving ? "Saving..." : "Save Tool"}
              </button>
              <button
                type="button"
                className="outline"
                onClick={async () => {
                  try {
                    await apiPost(`/api/tools/${tid}/approve`, {});
                    setStatus("Tool approved; values are now frozen.");
                    setReadOnly(true);
                    setTool((prev) => ({ ...prev, status: "approved" }));
                  } catch (e) {
                    setError(e.message);
                  }
                }}
              >
                Approve
              </button>
            </>
          )}
        </div>
      </div>

      {(error || status) && (
        <div className={`banner ${error ? "error" : "info"}`}>
          {error || status}
        </div>
      )}

      <div className="excel-sheet">
        {/* SECTION 1 – HEADER BLOCK */}
        <div className="excel-section-title">SECTION 1 – HEADER BLOCK</div>
        <div className="excel-header-grid">
          {[
            ["Part Description", "partDescription"],
            ["Tool Type", "toolType"],
            ["Tool Size (Length*Breadth*Height)", "toolSize"],
            ["Press Type / Tonnage", "pressTypeTonnage"],
            ["Tool Life", "toolLife"],
            ["Sheet Thickness", "sheetThickness"],
            ["Unit", "unit"],
            ["SS Buyer", "ssBuyer"],
            ["Development Referred By", "developmentReferredBy"],
            ["Quote By", "quoteBy"],
            ["Supplier", "supplier"],
          ].map(([label, key]) => (
            <div key={key} className="excel-header-row">
              <div className="excel-cell label">{label}</div>
              <div className="excel-cell">
                <input
                  disabled={readOnly}
                  value={tool.header?.[key] || ""}
                  onChange={(e) => setHeaderField(key, e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>

        {/* SECTION 2 – RAW MATERIAL TABLE (A) */}
        <div className="excel-section-title">SECTION 2 – RAW MATERIAL TABLE (A)</div>
        <div className="excel-actions-row">
          <button className="outline" type="button" onClick={addRawRow} disabled={readOnly}>
            + Add RM Row
          </button>
        </div>
        <table className="excel-table">
          <thead>
            <tr>
              <th>S.No</th>
              <th>Item Description</th>
              <th>Material Grade</th>
              <th>Dia (mm)</th>
              <th>Length (mm)</th>
              <th>Breadth (mm)</th>
              <th>Thick (mm)</th>
              <th>No. of</th>
              <th>Wt. in Kgs + 5% Extra</th>
              <th>Rate/kg</th>
              <th>Material Cost</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {(tool.rawMaterialRows || []).map((r, i) => {
              const cr = computed?.rawMaterialRows?.[i] || {};
              return (
                <tr key={i}>
                  <td className="center">{i + 1}</td>
                  <td>
                    <input
                      disabled={readOnly}
                      value={r.itemDescription || ""}
                      onChange={(e) => setRawRow(i, { itemDescription: e.target.value })}
                      onPaste={(e) => handleRawMaterialPaste(e, i, "itemDescription")}
                      placeholder="Item description"
                      style={{ width: "100%" }}
                    />
                  </td>
                  <td>
                    <select
                      disabled={readOnly}
                      value={r.materialGrade || "MS"}
                      onChange={(e) => {
                        const grade = e.target.value;
                        const opt = materialGradeOptions.find((o) => o.material === grade);
                        setRawRow(i, { materialGrade: grade, ratePerKg: opt?.ratePerKg ?? 0 });
                      }}
                      onPaste={(e) => handleRawMaterialPaste(e, i, "materialGrade")}
                    >
                      {materialGradeOptions.map((o) => (
                        <option key={o.material} value={o.material}>
                          {o.material}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td><input disabled={readOnly} type="number" value={r.diaMm ?? 0} onChange={(e) => setRawRow(i, { diaMm: e.target.value })} onPaste={(e) => handleRawMaterialPaste(e, i, "diaMm")} /></td>
                  <td><input disabled={readOnly} type="number" value={r.lengthMm ?? 0} onChange={(e) => setRawRow(i, { lengthMm: e.target.value })} onPaste={(e) => handleRawMaterialPaste(e, i, "lengthMm")} /></td>
                  <td><input disabled={readOnly} type="number" value={r.breadthMm ?? 0} onChange={(e) => setRawRow(i, { breadthMm: e.target.value })} onPaste={(e) => handleRawMaterialPaste(e, i, "breadthMm")} /></td>
                  <td><input disabled={readOnly} type="number" value={r.thickMm ?? 0} onChange={(e) => setRawRow(i, { thickMm: e.target.value })} onPaste={(e) => handleRawMaterialPaste(e, i, "thickMm")} /></td>
                  <td><input disabled={readOnly} type="number" value={r.qty ?? 0} onChange={(e) => setRawRow(i, { qty: e.target.value })} onPaste={(e) => handleRawMaterialPaste(e, i, "qty")} /></td>
                  <td className="right mono">{Number(cr.weightKgWithExtra || 0).toFixed(2)}</td>
                  <td><input disabled={readOnly} type="number" value={r.ratePerKg ?? 0} onChange={(e) => setRawRow(i, { ratePerKg: e.target.value })} onPaste={(e) => handleRawMaterialPaste(e, i, "ratePerKg")} /></td>
                  <td className="right mono">{Number(cr.materialCost || 0).toFixed(2)}</td>
                  <td className="center">
                    <button type="button" className="danger" onClick={() => removeRawRow(i)} disabled={readOnly}>
                      X
                    </button>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td colSpan={10} className="right bold">Total RM Cost (A)</td>
              <td className="right bold mono">{Number(totals.totalRmCostA || 0).toFixed(2)}</td>
              <td></td>
            </tr>
          </tbody>
        </table>

        {/* SECTION 3 – CONVERSION COST DETAILS (B) */}
        <div className="excel-section-title">SECTION 3 – CONVERSION COST DETAILS (Time in Hours) (B)</div>
        <div className="excel-actions-row">
          <button
            type="button"
            className="secondary"
            disabled={readOnly}
            onClick={async () => {
              try {
                const r = await apiGet("/api/settings/rates");
                const rates = r.rates || {};
                updateTool((t) => ({ ...t, rates: { ...(t.rates || {}), ...rates } }));
              } catch (e) {
                console.error("Failed to load global rates", e);
              }
            }}
          >
            Load Cost / Hr from Global Settings
          </button>
        </div>
        <div className="panel mini">
          <div className="mini-title">Rough Machining constants</div>
          <div className="mini-grid">
            {[
              ["area_divisor", "area_divisor", 100],
              ["process_rate_rm", "process_rate_rm", 0.19],
              ["face_count", "face_count", 2],
              ["efficiency_rm", "efficiency_rm", 85],
            ].map(([lbl, key, def]) => (
              <div key={key} className="mini-row">
                <div className="mini-label">{lbl}</div>
                <input
                  disabled={readOnly}
                  type="number"
                  step={key.startsWith("process_rate") ? "0.01" : "1"}
                  value={tool.constants?.[key] ?? def}
                  onChange={(e) => setConst(key, e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="panel mini">
          <div className="mini-title">Surface Grinding constants</div>
          <div className="mini-grid">
            {[
              ["process_rate_sg", "process_rate_sg", 0.19],
              ["efficiency_sg", "efficiency_sg", 80],
            ].map(([lbl, key, def]) => (
              <div key={key} className="mini-row">
                <div className="mini-label">{lbl}</div>
                <input
                  disabled={readOnly}
                  type="number"
                  step={key.startsWith("process_rate") ? "0.01" : "1"}
                  value={tool.constants?.[key] ?? def}
                  onChange={(e) => setConst(key, e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>

        <table className="excel-table wide">
          <thead>
            <tr>
              <th>S.No</th>
              {MACHINING_COLS.map((c) => (
                <th key={c.key}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(tool.rawMaterialRows || []).map((_, rowIdx) => {
              const times = computed?.machining?.rows?.[rowIdx]?.times || {};
              const userRow = (tool.machiningRows || [])[rowIdx] || {};
              const rmRow = (tool.rawMaterialRows || [])[rowIdx] || {};
              const hasDia = Number(rmRow.diaMm || 0) > 0;
              const useManualRoughSurface = c => c.formula && (c.key === "roughMachining" || c.key === "surfaceGrinding") && hasDia;
              return (
                <tr key={rowIdx}>
                  <td className="center">{rowIdx + 1}</td>
                  {MACHINING_COLS.map((c) => (
                    <td key={c.key}>
                      {c.formula && !useManualRoughSurface(c) ? (
                        <div className="right mono">{Number(times[c.key] || 0).toFixed(2)}</div>
                      ) : (
                        <input
                          disabled={readOnly}
                          type="number"
                          step="0.01"
                          value={
                            userRow[c.key] !== undefined && userRow[c.key] !== ""
                              ? userRow[c.key]
                              : (times[c.key] != null && times[c.key] !== ""
                                  ? Number(times[c.key]).toFixed(2)
                                  : "")
                          }
                          onChange={(e) => setMachCell(rowIdx, c.key, e.target.value)}
                          onPaste={(e) => handleMachiningPaste(e, rowIdx, c.key)}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
            <tr>
              <td className="bold">Cost / Hr</td>
              {MACHINING_COLS.map((c) => (
                <td key={c.key}>
                  <input disabled={readOnly} type="number" value={tool.rates?.[c.key] ?? 0} onChange={(e) => setRate(c.key, e.target.value)} />
                </td>
              ))}
            </tr>
            <tr>
              <td className="bold">Total Hrs</td>
              {MACHINING_COLS.map((c) => {
                const sum = (computed?.machining?.rows || []).reduce(
                  (s, r) => s + Number(r.times?.[c.key] || 0),
                  0
                );
                return (
                  <td key={c.key} className="right mono">
                    {sum.toFixed(2)}
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="bold">Total Cost</td>
              {MACHINING_COLS.map((c) => {
                const sum = (computed?.machining?.rows || []).reduce(
                  (s, r) => s + Number(r.costs?.[c.key] || 0),
                  0
                );
                return (
                  <td key={c.key} className="right mono bold">
                    {sum.toFixed(2)}
                  </td>
                );
              })}
            </tr>
            <tr>
              <td colSpan={MACHINING_COLS.length} className="right bold">
                Total Conversion Cost (B)
              </td>
              <td className="right bold mono">
                {Number(totals.totalConversionCostB || 0).toFixed(2)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* SECTION 4 – STANDARD ELEMENTS */}
        <div className="excel-section-title">SECTION 4 – STANDARD ELEMENTS</div>
        <div className="excel-actions-row">
          <button className="outline" type="button" onClick={addStdRow} disabled={readOnly}>
            + Add Standard Element
          </button>
        </div>
        <table className="excel-table">
          <thead>
            <tr>
              <th>S.No</th>
              <th>Element Description</th>
              <th>Qty</th>
              <th>UOM</th>
              <th>Rate / no</th>
              <th>Cost</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {(tool.standardElements || []).map((r, i) => {
              const cr = computed?.standardElements?.[i] || {};
              const matchedGlobal = globalStandardElements.find(
                (e) => (e.elementDescription || "").trim() === (r.elementDescription || "").trim()
              );
              return (
                <tr key={i}>
                  <td className="center">{i + 1}</td>
                  <td>
                    <select
                      disabled={readOnly}
                      value={matchedGlobal ? matchedGlobal.elementDescription : (r.elementDescription ? "__other__" : "")}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "__other__" || v === "") {
                          setStdRow(i, { elementDescription: v === "__other__" ? (r.elementDescription || "") : "", ratePerNo: r.ratePerNo ?? 0 });
                        } else {
                          const el = globalStandardElements.find((e) => e.elementDescription === v);
                          if (el) setStdRow(i, { elementDescription: el.elementDescription, ratePerNo: el.ratePerNo ?? 0 });
                        }
                      }}
                    >
                      <option value="">— Select —</option>
                      {globalStandardElements.map((el) => (
                        <option key={el.id} value={el.elementDescription}>
                          {el.elementDescription}
                        </option>
                      ))}
                      <option value="__other__">Other (type below)</option>
                    </select>
                    {(!r.elementDescription || !matchedGlobal) && (
                      <input
                        disabled={readOnly}
                        value={r.elementDescription || ""}
                        onChange={(e) => setStdRow(i, { elementDescription: e.target.value })}
                        placeholder="Element description"
                        style={{ marginTop: 4, width: "100%" }}
                      />
                    )}
                  </td>
                  <td><input disabled={readOnly} type="number" value={r.qty ?? 0} onChange={(e) => setStdRow(i, { qty: e.target.value })} /></td>
                  <td><input disabled={readOnly} value={r.uom || ""} onChange={(e) => setStdRow(i, { uom: e.target.value })} /></td>
                  <td><input disabled={readOnly} type="number" value={r.ratePerNo ?? 0} onChange={(e) => setStdRow(i, { ratePerNo: e.target.value })} /></td>
                  <td className="right mono">{Number(cr.cost || 0).toFixed(2)}</td>
                  <td className="center">
                    <button type="button" className="danger" onClick={() => removeStdRow(i)} disabled={readOnly}>
                      X
                    </button>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td colSpan={5} className="right bold">Total Standard Element Cost</td>
              <td className="right bold mono">{Number(totals.totalStandardElementCost || 0).toFixed(2)}</td>
              <td></td>
            </tr>
          </tbody>
        </table>

        {/* SECTION 5 – OTHER COST DETAILS (C) */}
        <div className="excel-section-title">SECTION 5 – OTHER COST DETAILS (C)</div>
        <div className="excel-actions-row">
          <button className="outline" type="button" onClick={addOtherRow} disabled={readOnly}>
            + Add Other Cost Row
          </button>
        </div>
        <table className="excel-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Time in Hours</th>
              <th>Cost Per Hour</th>
              <th>Cost</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {(tool.otherCosts || []).map((r, i) => {
              const cr = computed?.otherCosts?.[i] || {};
              const matchedGlobal = globalOtherCosts.find(
                (o) => (o.category || "").trim() === (r.category || "").trim()
              );
              return (
                <tr key={i}>
                  <td>
                    <select
                      disabled={readOnly}
                      value={matchedGlobal ? matchedGlobal.category : (r.category ? "__other__" : "")}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "__other__" || v === "") {
                          setOtherRow(i, { category: v === "__other__" ? (r.category || "") : "", costPerHour: r.costPerHour ?? 0 });
                        } else {
                          const o = globalOtherCosts.find((x) => x.category === v);
                          if (o) setOtherRow(i, { category: o.category, costPerHour: o.costPerHour ?? 0 });
                        }
                      }}
                    >
                      <option value="">— Select —</option>
                      {globalOtherCosts.map((o) => (
                        <option key={o.id} value={o.category}>
                          {o.category}
                        </option>
                      ))}
                      <option value="__other__">Other (type below)</option>
                    </select>
                    {(!r.category || !matchedGlobal) && (
                      <input
                        disabled={readOnly}
                        value={r.category || ""}
                        onChange={(e) => setOtherRow(i, { category: e.target.value })}
                        placeholder="Category"
                        style={{ marginTop: 4, width: "100%" }}
                      />
                    )}
                  </td>
                  <td><input disabled={readOnly} type="number" value={r.timeHours ?? 0} onChange={(e) => setOtherRow(i, { timeHours: e.target.value })} /></td>
                  <td><input disabled={readOnly} type="number" value={r.costPerHour ?? 0} onChange={(e) => setOtherRow(i, { costPerHour: e.target.value })} /></td>
                  <td className="right mono">{Number(cr.cost || 0).toFixed(2)}</td>
                  <td className="center">
                    <button type="button" className="danger" onClick={() => removeOtherRow(i)} disabled={readOnly}>
                      X
                    </button>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td colSpan={3} className="right bold">Total (Other Cost section)</td>
              <td className="right bold mono">{Number(totals.totalOtherCostDetails ?? 0).toFixed(2)}</td>
              <td></td>
            </tr>
            <tr>
              <td colSpan={3} className="right bold">Total (C) – Std Elements + Other Cost</td>
              <td className="right bold mono">{Number(totals.totalOtherCostC || 0).toFixed(2)}</td>
              <td></td>
            </tr>
          </tbody>
        </table>

        {/* SECTION 6 – RECOVERY COST (D) */}
        <div className="excel-section-title">SECTION 6 – RECOVERY COST (D)</div>
        <table className="excel-table compact">
          <tbody>
            <tr>
              <td className="bold">Recovery of RM Cost</td>
              <td>
                <input
                  disabled={readOnly}
                  type="number"
                  value={tool.recovery?.recoveryRmCost ?? 0}
                  onChange={(e) =>
                    updateTool((t) => ({
                      ...t,
                      recovery: { ...(t.recovery || {}), recoveryRmCost: e.target.value },
                    }))
                  }
                />
              </td>
            </tr>
            <tr>
              <td className="bold">Recovery of Other Items</td>
              <td>
                <input
                  disabled={readOnly}
                  type="number"
                  value={tool.recovery?.recoveryOtherItems ?? 0}
                  onChange={(e) =>
                    updateTool((t) => ({
                      ...t,
                      recovery: { ...(t.recovery || {}), recoveryOtherItems: e.target.value },
                    }))
                  }
                />
              </td>
            </tr>
            <tr>
              <td className="right bold">Total Recovery Cost (D)</td>
              <td className="right bold mono">{Number(totals.totalRecoveryCostD || 0).toFixed(2)}</td>
            </tr>
          </tbody>
        </table>

        {/* SECTION 7 – FINAL COST SUMMARY */}
        <div className="excel-section-title">SECTION 7 – FINAL COST SUMMARY</div>
        <table className="excel-table compact">
          <tbody>
            <tr>
              <td className="bold">Sub Total Cost (A+B+C-D)</td>
              <td className="right mono">{Number(totals.subTotalCost || 0).toFixed(2)}</td>
            </tr>
            <tr>
              <td className="bold">Transportation &amp; Followup</td>
              <td className="right mono">{Number(totals.transportationFollowup || 0).toFixed(2)}</td>
            </tr>
            <tr>
              <td className="bold">Rejection</td>
              <td className="right mono">{Number(totals.rejection || 0).toFixed(2)}</td>
            </tr>
            <tr>
              <td className="right bold highlight">Final Tool Cost</td>
              <td className="right bold mono highlight">
                {Number(totals.finalToolCost || 0).toFixed(2)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

