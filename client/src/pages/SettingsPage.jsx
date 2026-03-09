import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TOOL_QUOTATION_BASE } from "../config";
import { apiGet, apiPost, apiPut, apiDelete } from "../api";

export default function SettingsPage() {
  const [rates, setRates] = useState({});
  const [savedToolTypes, setSavedToolTypes] = useState([]);
  const [toolType, setToolType] = useState("");
  const [newToolTypeName, setNewToolTypeName] = useState("");
  const [isNewToolTypeMode, setIsNewToolTypeMode] = useState(false);
  const [toolTypeComponents, setToolTypeComponents] = useState([]);
  const [componentOne, setComponentOne] = useState("");
  const [componentBulk, setComponentBulk] = useState("");
  const [globalMaterials, setGlobalMaterials] = useState([]);
  const [materialGrade, setMaterialGrade] = useState("");
  const [materialDensity, setMaterialDensity] = useState("");
  const [materialRatePerKg, setMaterialRatePerKg] = useState("");
  const [standardElements, setStandardElements] = useState([]);
  const [stdElDesc, setStdElDesc] = useState("");
  const [stdElRate, setStdElRate] = useState("");
  const [otherCosts, setOtherCosts] = useState([]);
  const [otherCostCategory, setOtherCostCategory] = useState("");
  const [otherCostCostPerHour, setOtherCostCostPerHour] = useState("");
  const [supplier, setSupplier] = useState("");
  const [error, setError] = useState("");
  const [savingSection, setSavingSection] = useState("");

  async function loadRates() {
    try {
      const r = await apiGet("/api/settings/rates");
      setRates(r.rates || {});
    } catch (e) {
      setError(e.message);
    }
  }

  async function loadToolTypeComponents(tt) {
    if (!tt) {
      setToolTypeComponents([]);
      return;
    }
    try {
      const r = await apiGet(`/api/settings/tool-type-components?toolType=${encodeURIComponent(tt)}`);
      setToolTypeComponents(r.components || []);
    } catch (e) {
      setError(e.message);
    }
  }

  async function loadGlobalMaterials() {
    try {
      const r = await apiGet("/api/settings/material-grades");
      setGlobalMaterials(r.materials || []);
    } catch (e) {
      setError(e.message);
    }
  }

  async function loadStandardElements() {
    try {
      const r = await apiGet("/api/settings/standard-elements");
      setStandardElements(r.elements || []);
    } catch (e) {
      setError(e.message);
    }
  }

  async function loadOtherCosts() {
    try {
      const r = await apiGet("/api/settings/other-costs");
      setOtherCosts(r.otherCosts || []);
    } catch (e) {
      setError(e.message);
    }
  }

  async function loadSupplier() {
    try {
      const r = await apiGet("/api/settings/supplier");
      setSupplier(r.supplier ?? "");
    } catch (e) {
      setError(e.message);
    }
  }

  async function loadSavedToolTypes() {
    try {
      const r = await apiGet("/api/settings/tool-types");
      setSavedToolTypes(r.toolTypes || []);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    loadRates();
    loadGlobalMaterials();
    loadSavedToolTypes();
    loadStandardElements();
    loadOtherCosts();
    loadSupplier();
  }, []);

  useEffect(() => {
    loadToolTypeComponents(toolType.trim());
  }, [toolType]);

  async function saveRates(e) {
    e.preventDefault();
    setError("");
    setSavingSection("rates");
    try {
      await apiPut("/api/settings/rates", { rates });
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSavingSection("");
    }
  }

  async function saveComponents() {
    if (!toolTypeComponents.length) return;
    setError("");
    setSavingSection("components");
    try {
      for (const c of toolTypeComponents) {
        await apiPut(`/api/settings/tool-type-components/${c.id}`, { description: c.description ?? "" });
      }
      loadToolTypeComponents(toolType.trim());
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSavingSection("");
    }
  }

  async function saveMaterials() {
    if (!globalMaterials.length) return;
    setError("");
    setSavingSection("materials");
    try {
      for (const m of globalMaterials) {
        await apiPut(`/api/settings/material-grades/${m.id}`, {
          material: m.material ?? "",
          density: Number(m.density) ?? 0,
          ratePerKg: Number(m.ratePerKg) ?? 0,
        });
      }
      loadGlobalMaterials();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSavingSection("");
    }
  }

  async function saveStandardElements() {
    if (!standardElements.length) return;
    setError("");
    setSavingSection("standardElements");
    try {
      for (const el of standardElements) {
        await apiPut(`/api/settings/standard-elements/${el.id}`, {
          elementDescription: el.elementDescription ?? "",
          ratePerNo: Number(el.ratePerNo) ?? 0,
        });
      }
      loadStandardElements();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSavingSection("");
    }
  }

  async function addToolTypeComponent(e) {
    e.preventDefault();
    const tt = (toolType.trim() || newToolTypeName.trim()).trim();
    const d = componentOne.trim();
    if (!tt || !d) return;
    setError("");
    try {
      const r = await apiPost("/api/settings/tool-type-components", {
        toolType: tt,
        description: d,
      });
      setToolTypeComponents(r.components || []);
      setComponentOne("");
      if (newToolTypeName.trim() && !savedToolTypes.includes(tt)) {
        setToolType(tt);
        setNewToolTypeName("");
        setIsNewToolTypeMode(false);
        loadSavedToolTypes();
      }
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function addToolTypeComponentsBulk(e) {
    e.preventDefault();
    const tt = (toolType.trim() || newToolTypeName.trim()).trim();
    const list = componentBulk
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!tt || list.length === 0) return;
    setError("");
    try {
      const r = await apiPost("/api/settings/tool-type-components", {
        toolType: tt,
        descriptions: list,
      });
      setToolTypeComponents(r.components || []);
      setComponentBulk("");
      if (newToolTypeName.trim() && !savedToolTypes.includes(tt)) {
        setToolType(tt);
        setNewToolTypeName("");
        setIsNewToolTypeMode(false);
        loadSavedToolTypes();
      }
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function removeToolTypeComponent(id) {
    setError("");
    try {
      await apiDelete(`/api/settings/tool-type-components/${id}`);
      loadToolTypeComponents(toolType.trim());
      loadSavedToolTypes();
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function addMaterial(e) {
    e.preventDefault();
    const m = materialGrade.trim();
    if (!m) return;
    setError("");
    try {
      const r = await apiPost("/api/settings/material-grades", {
        material: m,
        density: Number(materialDensity) || 0,
        ratePerKg: Number(materialRatePerKg) || 0,
      });
      setGlobalMaterials(r.materials || []);
      setMaterialGrade("");
      setMaterialDensity("");
      setMaterialRatePerKg("");
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function removeMaterial(id) {
    setError("");
    try {
      const r = await apiDelete(`/api/settings/material-grades/${id}`);
      setGlobalMaterials(r.materials || []);
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function addStandardElement(e) {
    e.preventDefault();
    const desc = stdElDesc.trim();
    if (!desc) return;
    setError("");
    try {
      const r = await apiPost("/api/settings/standard-elements", {
        elementDescription: desc,
        ratePerNo: Number(stdElRate) || 0,
      });
      setStandardElements(r.elements || []);
      setStdElDesc("");
      setStdElRate("");
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function removeStandardElement(id) {
    setError("");
    try {
      await apiDelete(`/api/settings/standard-elements/${id}`);
      setStandardElements((prev) => prev.filter((el) => el.id !== id));
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function addOtherCost(e) {
    e.preventDefault();
    const cat = otherCostCategory.trim();
    if (!cat) return;
    setError("");
    try {
      const r = await apiPost("/api/settings/other-costs", {
        category: cat,
        costPerHour: Number(otherCostCostPerHour) || 0,
      });
      setOtherCosts(r.otherCosts || []);
      setOtherCostCategory("");
      setOtherCostCostPerHour("");
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function saveOtherCosts() {
    if (!otherCosts.length) return;
    setError("");
    setSavingSection("otherCosts");
    try {
      for (const o of otherCosts) {
        await apiPut(`/api/settings/other-costs/${o.id}`, {
          category: o.category ?? "",
          costPerHour: Number(o.costPerHour) ?? 0,
        });
      }
      loadOtherCosts();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSavingSection("");
    }
  }

  async function removeOtherCost(id) {
    setError("");
    try {
      await apiDelete(`/api/settings/other-costs/${id}`);
      setOtherCosts((prev) => prev.filter((o) => o.id !== id));
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function saveSupplier(e) {
    e.preventDefault();
    setError("");
    setSavingSection("supplier");
    try {
      await apiPut("/api/settings/supplier", { supplier: supplier ?? "" });
      loadSupplier();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSavingSection("");
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Global Settings</h1>
          <p className="muted">Central data that is reused by tools until you update it.</p>
        </div>
        <div className="header-actions">
          <Link className="linkbtn secondary" to={TOOL_QUOTATION_BASE}>
            Back to Parts
          </Link>
        </div>
      </div>

      {error && <div className="banner error">{error}</div>}

      <div className="panel">
        <h2>1. Cost / Hr data (all processes)</h2>
        <p className="muted">
          These rates are the master values. Keep them here so you can copy / paste into tools or hook them in later.
        </p>
        <form onSubmit={saveRates}>
          <div className="mini-grid">
            {Object.entries(rates).map(([key, value]) => (
              <div key={key} className="mini-row">
                <div className="mini-label">{key}</div>
                <input
                  type="number"
                  value={value ?? 0}
                  onChange={(e) => setRates((prev) => ({ ...prev, [key]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <div className="actions" style={{ marginTop: "12px" }}>
            <button type="submit" disabled={savingSection === "rates"}>
              {savingSection === "rates" ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <h2>Supplier (default for quote sheet header)</h2>
        <p className="muted">
          This value is shown in the header block of every tool quote sheet and can be updated here.
        </p>
        <form onSubmit={saveSupplier} className="row-form">
          <div className="field">
            <label>Supplier</label>
            <input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="e.g. Company name"
            />
          </div>
          <div className="actions">
            <button type="submit" disabled={savingSection === "supplier"}>
              {savingSection === "supplier" ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <h2>2. Components for tool type</h2>
        <p className="muted">
          Select a saved tool type to view or edit its components, or add a new tool type and its components.
        </p>
        <div className="field" style={{ marginBottom: "8px" }}>
          <label>Tool type</label>
          <select
            value={isNewToolTypeMode ? "__new__" : (toolType || "")}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__new__") {
                setToolType("");
                setNewToolTypeName("");
                setIsNewToolTypeMode(true);
                setToolTypeComponents([]);
              } else {
                setToolType(v);
                setNewToolTypeName("");
                setIsNewToolTypeMode(false);
              }
            }}
          >
            <option value="">— Select tool type —</option>
            {savedToolTypes.map((tt) => (
              <option key={tt} value={tt}>
                {tt}
              </option>
            ))}
            <option value="__new__">— Add new tool type —</option>
          </select>
        </div>
        {isNewToolTypeMode && (
          <div className="field" style={{ marginBottom: "12px" }}>
            <label>New tool type name</label>
            <input
              value={newToolTypeName}
              onChange={(e) => setNewToolTypeName(e.target.value)}
              placeholder="e.g. Blanking Die"
            />
          </div>
        )}
        {(toolType.trim() || newToolTypeName.trim()) && (
          <>
            <form onSubmit={addToolTypeComponent} className="row-form" style={{ marginBottom: "12px" }}>
              <div className="field">
                <label>Add one</label>
                <input
                  value={componentOne}
                  onChange={(e) => setComponentOne(e.target.value)}
                  placeholder="e.g. Bottom Plate"
                />
              </div>
              <div className="actions" style={{ alignSelf: "flex-end" }}>
                <button type="submit" disabled={!componentOne.trim()}>
                  Add
                </button>
              </div>
            </form>
            <form onSubmit={addToolTypeComponentsBulk} style={{ marginBottom: "12px" }}>
              <div className="field">
                <label>Add many (one per line or comma-separated)</label>
                <textarea
                  value={componentBulk}
                  onChange={(e) => setComponentBulk(e.target.value)}
                  placeholder="Bottom Plate&#10;Die Plate&#10;Punch Holder"
                  rows={4}
                  style={{ width: "100%", maxWidth: "400px" }}
                />
              </div>
              <button type="submit" disabled={!componentBulk.trim()}>
                Add all
              </button>
            </form>
            <div className="table">
              {toolTypeComponents.length === 0 ? (
                <div className="muted">No components defined for this tool type.</div>
              ) : (
                <>
                  {toolTypeComponents.map((c) => (
                    <div key={c.id} className="tr parts" style={{ gridTemplateColumns: "1fr auto" }}>
                      <input
                        value={c.description ?? ""}
                        onChange={(e) =>
                          setToolTypeComponents((prev) =>
                            prev.map((x) => (x.id === c.id ? { ...x, description: e.target.value } : x))
                          )
                        }
                        style={{ width: "100%", maxWidth: "300px" }}
                      />
                      <div className="right">
                        <button type="button" className="danger" onClick={() => removeToolTypeComponent(c.id)}>
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="actions" style={{ marginTop: "12px" }}>
                    <button type="button" onClick={saveComponents} disabled={savingSection === "components"}>
                      {savingSection === "components" ? "Saving…" : "Save"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>

      <div className="panel">
        <h2>3. Material Details</h2>
        <p className="muted">
          Master list of material grades with Density and Rate/kg. These rates are used on the Tool Quotation page when you select a material—Rate/kg updates automatically. Create, edit, or remove rows below.
        </p>
        <form onSubmit={addMaterial} className="row-form" style={{ marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
          <div className="field">
            <label>Material Grade</label>
            <input
              value={materialGrade}
              onChange={(e) => setMaterialGrade(e.target.value)}
              placeholder="e.g. MS"
            />
          </div>
          <div className="field">
            <label>Density</label>
            <input
              type="number"
              step="0.01"
              value={materialDensity}
              onChange={(e) => setMaterialDensity(e.target.value)}
              placeholder="e.g. 7.85"
            />
          </div>
          <div className="field">
            <label>Rate / kg</label>
            <input
              type="number"
              step="0.01"
              value={materialRatePerKg}
              onChange={(e) => setMaterialRatePerKg(e.target.value)}
              placeholder="e.g. 86"
            />
          </div>
          <div className="actions" style={{ alignSelf: "flex-end" }}>
            <button type="submit" disabled={!materialGrade.trim()}>
              Add
            </button>
          </div>
        </form>
        <div className="table">
          {globalMaterials.length === 0 ? (
            <div className="muted">No material details yet. Add rows above; Rate/kg will auto-fill on the tool quote page.</div>
          ) : (
            <>
              <table className="excel-table" style={{ maxWidth: "640px" }}>
                <thead>
                  <tr>
                    <th>S.No</th>
                    <th>Material Grade</th>
                    <th>Density</th>
                    <th>Rate / kg</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {globalMaterials.map((m, idx) => (
                    <tr key={m.id}>
                      <td className="center">{idx + 1}</td>
                      <td>
                        <input
                          value={m.material ?? ""}
                          onChange={(e) =>
                            setGlobalMaterials((prev) =>
                              prev.map((x) => (x.id === m.id ? { ...x, material: e.target.value } : x))
                            )
                          }
                          style={{ width: "100%" }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={m.density ?? ""}
                          onChange={(e) =>
                            setGlobalMaterials((prev) =>
                              prev.map((x) => (x.id === m.id ? { ...x, density: e.target.value } : x))
                            )
                          }
                          style={{ width: "100%" }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={m.ratePerKg ?? ""}
                          onChange={(e) =>
                            setGlobalMaterials((prev) =>
                              prev.map((x) => (x.id === m.id ? { ...x, ratePerKg: e.target.value } : x))
                            )
                          }
                          style={{ width: "100%" }}
                        />
                      </td>
                      <td className="center">
                        <button type="button" className="danger" onClick={() => removeMaterial(m.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="actions" style={{ marginTop: "12px" }}>
                <button type="button" onClick={saveMaterials} disabled={savingSection === "materials"}>
                  {savingSection === "materials" ? "Saving…" : "Save"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="panel">
        <h2>4. Standard Elements</h2>
        <p className="muted">
          Master list of standard elements with Rate / no. Update items here when rates change; the same list appears as a dropdown on the Tool Quotation page and selecting an item fills the rate automatically.
        </p>
        <form onSubmit={addStandardElement} className="row-form" style={{ marginBottom: "12px" }}>
          <div className="field">
            <label>Element Desc</label>
            <input
              value={stdElDesc}
              onChange={(e) => setStdElDesc(e.target.value)}
              placeholder="e.g. Top Plate"
            />
          </div>
          <div className="field">
            <label>Rate / no</label>
            <input
              type="number"
              step="0.01"
              value={stdElRate}
              onChange={(e) => setStdElRate(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="actions" style={{ alignSelf: "flex-end" }}>
            <button type="submit" disabled={!stdElDesc.trim()}>
              Add
            </button>
          </div>
        </form>
        <div className="table">
          {standardElements.length === 0 ? (
            <div className="muted">No standard elements yet. Add items above; they will appear in the tool sheet dropdown.</div>
          ) : (
            <>
              <table className="excel-table" style={{ maxWidth: "600px" }}>
                <thead>
                  <tr>
                    <th>S.No</th>
                    <th>Element Desc</th>
                    <th>Rate / no</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {standardElements.map((el, idx) => (
                    <tr key={el.id}>
                      <td className="center">{idx + 1}</td>
                      <td>
                        <input
                          value={el.elementDescription ?? ""}
                          onChange={(e) =>
                            setStandardElements((prev) =>
                              prev.map((x) => (x.id === el.id ? { ...x, elementDescription: e.target.value } : x))
                            )
                          }
                          style={{ width: "100%" }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={el.ratePerNo ?? ""}
                          onChange={(e) =>
                            setStandardElements((prev) =>
                              prev.map((x) => (x.id === el.id ? { ...x, ratePerNo: e.target.value } : x))
                            )
                          }
                          style={{ width: "100%" }}
                        />
                      </td>
                      <td className="center">
                        <button type="button" className="danger" onClick={() => removeStandardElement(el.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="actions" style={{ marginTop: "12px" }}>
                <button type="button" onClick={saveStandardElements} disabled={savingSection === "standardElements"}>
                  {savingSection === "standardElements" ? "Saving…" : "Save"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="panel">
        <h2>5. Other Cost</h2>
        <p className="muted">
          Master list of cost categories with Cost Per Hour. Used in SECTION 5 – OTHER COST DETAILS (C) on the Tool Quotation page: when you select a category from the dropdown, Cost Per Hour updates automatically.
        </p>
        <form onSubmit={addOtherCost} className="row-form" style={{ marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
          <div className="field">
            <label>Category</label>
            <input
              value={otherCostCategory}
              onChange={(e) => setOtherCostCategory(e.target.value)}
              placeholder="e.g. Design"
            />
          </div>
          <div className="field">
            <label>Cost Per Hour</label>
            <input
              type="number"
              step="0.01"
              value={otherCostCostPerHour}
              onChange={(e) => setOtherCostCostPerHour(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="actions" style={{ alignSelf: "flex-end" }}>
            <button type="submit" disabled={!otherCostCategory.trim()}>
              Add
            </button>
          </div>
        </form>
        <div className="table">
          {otherCosts.length === 0 ? (
            <div className="muted">No other cost categories yet. Add rows above; they will appear in the tool sheet SECTION 5 dropdown.</div>
          ) : (
            <>
              <table className="excel-table" style={{ maxWidth: "520px" }}>
                <thead>
                  <tr>
                    <th>S.No</th>
                    <th>Category</th>
                    <th>Cost Per Hour</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {otherCosts.map((o, idx) => (
                    <tr key={o.id}>
                      <td className="center">{idx + 1}</td>
                      <td>
                        <input
                          value={o.category ?? ""}
                          onChange={(e) =>
                            setOtherCosts((prev) =>
                              prev.map((x) => (x.id === o.id ? { ...x, category: e.target.value } : x))
                            )
                          }
                          style={{ width: "100%" }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={o.costPerHour ?? ""}
                          onChange={(e) =>
                            setOtherCosts((prev) =>
                              prev.map((x) => (x.id === o.id ? { ...x, costPerHour: e.target.value } : x))
                            )
                          }
                          style={{ width: "100%" }}
                        />
                      </td>
                      <td className="center">
                        <button type="button" className="danger" onClick={() => removeOtherCost(o.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="actions" style={{ marginTop: "12px" }}>
                <button type="button" onClick={saveOtherCosts} disabled={savingSection === "otherCosts"}>
                  {savingSection === "otherCosts" ? "Saving…" : "Save"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

