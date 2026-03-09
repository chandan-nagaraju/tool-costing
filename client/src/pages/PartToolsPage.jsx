import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { TOOL_QUOTATION_BASE } from "../config";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { apiGet, apiPost, apiPatch, apiDelete } from "../api";
import ToolSheetPdfCapture from "../components/ToolSheetPdfCapture";

export default function PartToolsPage() {
  const { partId } = useParams();
  const pid = Number(partId);

  const [tools, setTools] = useState([]);
  const [parts, setParts] = useState([]);
  const [toolTypes, setToolTypes] = useState([]);
  const [toolName, setToolName] = useState("");
  const [toolType, setToolType] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloadingQuotation, setDownloadingQuotation] = useState(false);
  const [captureState, setCaptureState] = useState(null);
  const captureRef = useRef(null);
  const [editingToolId, setEditingToolId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("");
  const [partDetails, setPartDetails] = useState({
    partDescription: "",
    toolLife: "",
    sheetThickness: "",
    unit: "",
    ssBuyer: "",
    developmentReferredBy: "",
    quoteBy: "",
  });
  const [savingPartDetails, setSavingPartDetails] = useState(false);

  const part = useMemo(() => parts.find((p) => p.id === pid), [parts, pid]);

  useEffect(() => {
    if (!part) return;
    setPartDetails({
      partDescription: part.partDescription ?? "",
      toolLife: part.toolLife ?? "",
      sheetThickness: part.sheetThickness ?? "",
      unit: part.unit ?? "",
      ssBuyer: part.ssBuyer ?? "",
      developmentReferredBy: part.developmentReferredBy ?? "",
      quoteBy: part.quoteBy ?? "",
    });
  }, [part]);
  const canCreate = useMemo(() => toolName.trim().length > 0, [toolName]);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [partsData, toolsData, toolTypesData] = await Promise.all([
        apiGet("/api/parts"),
        apiGet(`/api/parts/${pid}/tools`),
        apiGet("/api/settings/tool-types"),
      ]);
      setParts(partsData.parts || []);
      setTools(toolsData.tools || []);
      setToolTypes(toolTypesData.toolTypes || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, [pid]);

  async function onCreateTool(e) {
    e.preventDefault();
    if (!canCreate) return;
    setError("");
    try {
      const data = await apiPost(`/api/parts/${pid}/tools`, {
        toolName: toolName.trim(),
        toolType: toolType.trim(),
      });
      setToolName("");
      setToolType("");
      await refresh();
      // Navigate to tool sheet
      window.location.href = `${TOOL_QUOTATION_BASE}/parts/${pid}/tools/${data.tool.id}`;
    } catch (e) {
      setError(e.message);
    }
  }

  function startEdit(t) {
    setEditingToolId(t.id);
    setEditName(t.toolName || "");
    setEditType(t.toolType || "");
    setError("");
  }

  function cancelEdit() {
    setEditingToolId(null);
    setEditName("");
    setEditType("");
  }

  async function saveEdit() {
    if (editingToolId == null) return;
    setError("");
    try {
      await apiPatch(`/api/tools/${editingToolId}`, {
        toolName: editName.trim() || "Tool",
        toolType: editType.trim(),
      });
      cancelEdit();
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function savePartDetails(e) {
    e.preventDefault();
    setError("");
    setSavingPartDetails(true);
    try {
      await apiPatch(`/api/parts/${pid}`, partDetails);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingPartDetails(false);
    }
  }

  async function onDownloadQuotation() {
    if (tools.length === 0) return;
    setError("");
    setDownloadingQuotation(true);
    try {
      const fullTools = [];
      for (const t of tools) {
        const r = await apiGet(`/api/tools/${t.id}`);
        fullTools.push(r.tool);
      }
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = 297;
      const pageH = 210;

      let firstPage = true;
      for (let i = 0; i < fullTools.length; i++) {
        const tool = fullTools[i];
        for (let page = 1; page <= 3; page++) {
          setCaptureState({ tool, page, part });
          await new Promise((r) => setTimeout(r, 450));
          if (!captureRef.current) continue;
          const canvas = await html2canvas(captureRef.current, {
            scale: 2.5,
            useCORS: true,
            logging: false,
            backgroundColor: "#ffffff",
          });
          setCaptureState(null);
          if (!firstPage) pdf.addPage("a4", "l");
          firstPage = false;
          const imgData = canvas.toDataURL("image/jpeg", 0.92);
          pdf.addImage(imgData, "JPEG", 0, 0, pageW, pageH);
        }
      }

      pdf.addPage("a4", "l");
      const margin = 14;
      const tableLeft = margin;
      const tableWidth = pageW - 2 * margin;
      const col1Width = tableWidth * 0.65;
      const col2Width = tableWidth - col1Width;
      const rowH = 9;
      let y = 18;

      pdf.setFontSize(14);
      pdf.setFont(undefined, "bold");
      pdf.text("Consolidated Summary", tableLeft, y);
      y += 10;
      pdf.setFont(undefined, "normal");
      pdf.setFontSize(10);
      pdf.text(`Part: ${part?.partName || `Part ${pid}`}`, tableLeft, y);
      y += 14;

      const drawLine = (x1, y1, x2, y2) => {
        pdf.setDrawColor(0, 0, 0);
        pdf.setLineWidth(0.4);
        pdf.line(x1, y1, x2, y2);
      };
      const xRight = tableLeft + tableWidth;
      const col2Left = tableLeft + col1Width;
      const tableTop = y;
      const cellPad = 5;
      const textY = (rowIndex) => tableTop + (rowIndex + 0.5) * rowH + 1;

      let total = 0;
      const numToolRows = fullTools.length;
      const totalRows = 1 + numToolRows + 2;
      const tableBottom = tableTop + totalRows * rowH;

      for (let r = 0; r <= totalRows; r++) {
        drawLine(tableLeft, tableTop + r * rowH, xRight, tableTop + r * rowH);
      }
      drawLine(tableLeft, tableTop, tableLeft, tableBottom);
      drawLine(col2Left, tableTop, col2Left, tableBottom);
      drawLine(xRight, tableTop, xRight, tableBottom);

      pdf.setFont(undefined, "bold");
      pdf.setFontSize(10);
      pdf.text("Tool Type", tableLeft + cellPad, textY(0));
      pdf.text("Tool Cost", col2Left + cellPad, textY(0));

      pdf.setFont(undefined, "normal");
      fullTools.forEach((t, idx) => {
        const cost = t.computed?.totals?.finalToolCost ?? t.totals?.finalToolCost ?? 0;
        total += Number(cost);
        const rowY = textY(idx + 1);
        pdf.text(t.toolType || t.toolName || "—", tableLeft + cellPad, rowY);
        pdf.text("Rs " + Number(cost).toFixed(2), col2Left + cellPad, rowY);
      });

      pdf.setFont(undefined, "bold");
      pdf.text("Total Tooling Investment", tableLeft + cellPad, textY(numToolRows + 1));
      pdf.text("Rs " + total.toFixed(2), col2Left + cellPad, textY(numToolRows + 1));

      const costPerPart = total / Number(part?.annualVolume || 1);
      pdf.text("Cost Per Part", tableLeft + cellPad, textY(numToolRows + 2));
      pdf.text("Rs " + costPerPart.toFixed(2), col2Left + cellPad, textY(numToolRows + 2));

      const filename = `Quotation_${String(part?.partName || "Part").replace(/\s+/g, "_")}.pdf`;
      pdf.save(filename);
    } catch (e) {
      setError(e?.message || "Quotation download failed");
      setCaptureState(null);
    } finally {
      setDownloadingQuotation(false);
    }
  }

  return (
    <div className="page">
      <div
        ref={captureRef}
        style={{
          position: "fixed",
          left: "-9999px",
          top: 0,
          zIndex: -1,
          pointerEvents: "none",
        }}
      >
        {captureState && <ToolSheetPdfCapture tool={captureState.tool} page={captureState.page} part={captureState.part} />}
      </div>
      <div className="page-header">
        <div>
          <h1>{part ? part.partName : `Part ${pid}`}</h1>
          <p className="muted">
            Annual Volume: <span className="mono">{part?.annualVolume ?? "-"}</span>
          </p>
        </div>
        <div className="header-actions">
          <Link className="linkbtn secondary" to={TOOL_QUOTATION_BASE}>
            Back to Parts
          </Link>
          <Link className="linkbtn outline" to={`${TOOL_QUOTATION_BASE}/parts/${pid}/quotation`}>
            Part Quotation
          </Link>
          <button
            type="button"
            className="outline"
            onClick={onDownloadQuotation}
            disabled={tools.length === 0 || downloadingQuotation}
          >
            {downloadingQuotation ? "Downloading…" : "Download Quotation"}
          </button>
        </div>
      </div>

      {error && <div className="banner error" style={{ marginBottom: 12 }}>{error}</div>}

      <div className="panel">
        <h2>Part Details</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          These values are stored at part level and appear in the header block of every tool under this part.
        </p>
        <form className="row-form" onSubmit={savePartDetails}>
          <div className="field">
            <label>Part Description</label>
            <input
              value={partDetails.partDescription}
              onChange={(e) => setPartDetails((p) => ({ ...p, partDescription: e.target.value }))}
              placeholder="Part description"
            />
          </div>
          <div className="field">
            <label>Tool Life</label>
            <input
              value={partDetails.toolLife}
              onChange={(e) => setPartDetails((p) => ({ ...p, toolLife: e.target.value }))}
              placeholder="Tool life"
            />
          </div>
          <div className="field">
            <label>Sheet Thickness</label>
            <input
              value={partDetails.sheetThickness}
              onChange={(e) => setPartDetails((p) => ({ ...p, sheetThickness: e.target.value }))}
              placeholder="Sheet thickness"
            />
          </div>
          <div className="field">
            <label>Unit</label>
            <input
              value={partDetails.unit}
              onChange={(e) => setPartDetails((p) => ({ ...p, unit: e.target.value }))}
              placeholder="Unit"
            />
          </div>
          <div className="field">
            <label>SS Buyer</label>
            <input
              value={partDetails.ssBuyer}
              onChange={(e) => setPartDetails((p) => ({ ...p, ssBuyer: e.target.value }))}
              placeholder="SS Buyer"
            />
          </div>
          <div className="field">
            <label>Development Referred By</label>
            <input
              value={partDetails.developmentReferredBy}
              onChange={(e) => setPartDetails((p) => ({ ...p, developmentReferredBy: e.target.value }))}
              placeholder="Development referred by"
            />
          </div>
          <div className="field">
            <label>Quote By</label>
            <input
              value={partDetails.quoteBy}
              onChange={(e) => setPartDetails((p) => ({ ...p, quoteBy: e.target.value }))}
              placeholder="Quote by"
            />
          </div>
          <div className="actions">
            <button type="submit" disabled={savingPartDetails}>
              {savingPartDetails ? "Saving…" : "Save Part Details"}
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <h2>Add Tool</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          Tool type options are the saved tool types from Global Settings → 2. Components for tool type.
        </p>
        <form className="row-form" onSubmit={onCreateTool}>
          <div className="field">
            <label>Tool Name</label>
            <input value={toolName} onChange={(e) => setToolName(e.target.value)} />
          </div>
          <div className="field">
            <label>Tool Type</label>
            <select
              value={toolType}
              onChange={(e) => setToolType(e.target.value)}
            >
              <option value="">— Select tool type —</option>
              {toolTypes.map((tt) => (
                <option key={tt} value={tt}>
                  {tt}
                </option>
              ))}
            </select>
            {toolTypes.length === 0 && (
              <p className="muted" style={{ marginTop: 6, fontSize: "0.9em" }}>
                No tool types yet. Add them in Global Settings → 2. Components for tool type, then click Refresh above.
              </p>
            )}
          </div>
          <div className="actions">
            <button type="submit" disabled={!canCreate}>
              Create Tool
            </button>
            <button type="button" className="secondary" onClick={refresh}>
              Refresh
            </button>
          </div>
        </form>
        {error && <div className="banner error">{error}</div>}
      </div>

      <div className="panel">
        <h2>Tools</h2>
        {loading ? (
          <div className="muted">Loading...</div>
        ) : tools.length === 0 ? (
          <div className="muted">No tools yet. Create one above.</div>
        ) : (
          <div className="table">
            <div className="tr head tools">
              <div>Tool Name</div>
              <div>Tool Type</div>
              <div>Status</div>
              <div>Final Tool Cost</div>
              <div>Updated</div>
              <div></div>
            </div>
            {tools.map((t) => (
              <div key={t.id} className="tr tools">
                {editingToolId === t.id ? (
                  <>
                    <div className="tool-cell" data-label="Tool Name">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Tool name"
                        style={{ width: "100%", maxWidth: "200px" }}
                      />
                    </div>
                    <div className="tool-cell" data-label="Tool Type">
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value)}
                        style={{ width: "100%", maxWidth: "200px" }}
                      >
                        <option value="">— Select —</option>
                        {editType && !toolTypes.includes(editType) && (
                          <option value={editType}>{editType}</option>
                        )}
                        {toolTypes.map((tt) => (
                          <option key={tt} value={tt}>{tt}</option>
                        ))}
                      </select>
                    </div>
                    <div className="tool-cell" data-label="Status">{t.status === "approved" ? "Approved" : "Draft"}</div>
                    <div className="mono tool-cell" data-label="Final Cost">₹ {Number(t.totals?.finalToolCost || 0).toFixed(2)}</div>
                    <div className="muted tool-cell" data-label="Updated">{t.updatedAt}</div>
                    <div className="right tool-actions">
                      <button type="button" className="secondary" onClick={cancelEdit}>
                        Cancel
                      </button>
                      <button type="button" onClick={saveEdit}>
                        Save
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mono tool-cell" data-label="Tool Name">{t.toolName}</div>
                    <div className="tool-cell" data-label="Tool Type">{t.toolType}</div>
                    <div className="tool-cell" data-label="Status">{t.status === "approved" ? "Approved" : "Draft"}</div>
                    <div className="mono tool-cell" data-label="Final Cost">
                      ₹ {Number(t.totals?.finalToolCost || 0).toFixed(2)}
                    </div>
                    <div className="muted tool-cell" data-label="Updated">{t.updatedAt}</div>
                    <div className="right tool-actions">
                      <Link className="linkbtn" to={`${TOOL_QUOTATION_BASE}/parts/${pid}/tools/${t.id}`}>
                        Open Sheet
                      </Link>
                      {t.status !== "approved" && (
                        <>
                          <button
                            type="button"
                            className="outline"
                            onClick={() => startEdit(t)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="danger"
                            onClick={async () => {
                              try {
                                await apiDelete(`/api/tools/${t.id}`);
                                refresh();
                              } catch (e) {
                                setError(e.message);
                              }
                            }}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

