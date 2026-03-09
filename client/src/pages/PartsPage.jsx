import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { TOOL_QUOTATION_BASE } from "../config";
import { apiGet, apiPost, apiPatch, apiDelete } from "../api";

export default function PartsPage() {
  const [parts, setParts] = useState([]);
  const [partName, setPartName] = useState("");
  const [annualVolume, setAnnualVolume] = useState(1);
  const [editingPartId, setEditingPartId] = useState(null);
  const [editPartName, setEditPartName] = useState("");
  const [editAnnualVolume, setEditAnnualVolume] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const canCreate = useMemo(() => partName.trim().length > 0, [partName]);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet("/api/parts");
      setParts(data.parts || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onCreate(e) {
    e.preventDefault();
    if (!canCreate) return;
    setError("");
    try {
      await apiPost("/api/parts", {
        partName: partName.trim(),
        annualVolume: Number(annualVolume || 1),
      });
      setPartName("");
      setAnnualVolume(1);
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  function startEdit(p) {
    setEditingPartId(p.id);
    setEditPartName(p.partName ?? "");
    setEditAnnualVolume(p.annualVolume ?? 1);
    setError("");
  }

  function cancelEdit() {
    setEditingPartId(null);
    setEditPartName("");
    setEditAnnualVolume(1);
  }

  async function saveEdit() {
    if (editingPartId == null) return;
    if (!editPartName.trim()) {
      setError("Part name is required");
      return;
    }
    setError("");
    try {
      await apiPatch(`/api/parts/${editingPartId}`, {
        partName: editPartName.trim(),
        annualVolume: Number(editAnnualVolume) || 1,
      });
      cancelEdit();
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function onApprove(p) {
    setError("");
    try {
      await apiPost(`/api/parts/${p.id}/approve`, {});
      cancelEdit();
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function onDelete(p) {
    if (!window.confirm(`Delete part "${p.partName}"? This will also delete all tools under this part.`)) return;
    setError("");
    try {
      await apiDelete(`/api/parts/${p.id}`);
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Industrial Tool Quotation</h1>
          <p>Parts → Tools → Excel-style tool sheets → PDF export</p>
        </div>
        <div className="header-actions">
          <Link className="linkbtn secondary" to={`${TOOL_QUOTATION_BASE}/settings`}>
            Global Settings
          </Link>
        </div>
      </div>

      <div className="panel">
        <h2>Create Final Part</h2>
        <form className="row-form" onSubmit={onCreate}>
          <div className="field">
            <label>Part Name</label>
            <input
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              placeholder="e.g., Bracket LH"
            />
          </div>
          <div className="field">
            <label>Annual Volume</label>
            <input
              type="number"
              min="1"
              step="1"
              value={annualVolume}
              onChange={(e) => setAnnualVolume(e.target.value)}
            />
          </div>
          <div className="actions">
            <button type="submit" disabled={!canCreate}>
              Create Part
            </button>
            <button type="button" className="secondary" onClick={refresh}>
              Refresh
            </button>
          </div>
        </form>
        {error && <div className="banner error">{error}</div>}
      </div>

      <div className="panel">
        <h2>Parts</h2>
        {loading ? (
          <div className="muted">Loading...</div>
        ) : parts.length === 0 ? (
          <div className="muted">No parts yet. Create one above.</div>
        ) : (
          <div className="table">
            <div className="tr head parts">
              <div>Part</div>
              <div>Annual Volume</div>
              <div>Status</div>
              <div>Created</div>
              <div></div>
            </div>
            {parts.map((p) => {
              const isApproved = p.status === "approved";
              return (
                <div key={p.id} className="tr parts">
                  {editingPartId === p.id && !isApproved ? (
                    <>
                      <div className="part-cell" data-label="Part">
                        <input
                          value={editPartName}
                          onChange={(e) => setEditPartName(e.target.value)}
                          placeholder="Part name"
                          style={{ width: "100%", maxWidth: "200px" }}
                        />
                      </div>
                      <div className="part-cell" data-label="Annual Vol">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={editAnnualVolume}
                          onChange={(e) => setEditAnnualVolume(e.target.value)}
                          style={{ width: "80px" }}
                        />
                      </div>
                      <div className="muted part-cell" data-label="Status">—</div>
                      <div className="muted part-cell" data-label="Created">{p.createdAt}</div>
                      <div className="right part-actions">
                        <button type="button" className="secondary" style={{ marginRight: "8px" }} onClick={cancelEdit}>
                          Cancel
                        </button>
                        <button type="button" onClick={saveEdit}>
                          Save
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="mono part-cell" data-label="Part">{p.partName}</div>
                      <div className="mono part-cell" data-label="Annual Vol">{p.annualVolume}</div>
                      <div className="part-cell" data-label="Status">
                        {isApproved ? (
                          <span className="muted" style={{ fontWeight: 600 }}>Approved</span>
                        ) : (
                          <span className="muted">Draft</span>
                        )}
                      </div>
                      <div className="muted part-cell" data-label="Created">{p.createdAt}</div>
                      <div className="right part-actions">
                        <Link className="linkbtn" to={`${TOOL_QUOTATION_BASE}/parts/${p.id}`}>
                          Open
                        </Link>
                        {!isApproved && (
                          <>
                            <button
                              type="button"
                              style={{ marginLeft: "8px" }}
                              onClick={() => onApprove(p)}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="danger"
                              style={{ marginLeft: "8px" }}
                              onClick={() => onDelete(p)}
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              className="outline"
                              style={{ marginLeft: "8px" }}
                              onClick={() => startEdit(p)}
                            >
                              Edit
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

