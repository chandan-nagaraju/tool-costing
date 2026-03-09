import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { TOOL_QUOTATION_BASE } from "../config";
import { apiGet } from "../api";

export default function PartQuotationPage() {
  const { partId } = useParams();
  const pid = Number(partId);
  const [part, setPart] = useState(null);
  const [tools, setTools] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setError("");
    Promise.all([
      apiGet("/api/parts").then((r) => r.parts?.find((p) => p.id === pid)),
      apiGet(`/api/parts/${pid}/tools`).then((r) => r.tools || []),
    ])
      .then(([p, t]) => {
        if (!cancelled) {
          setPart(p || null);
          setTools(t || []);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => { cancelled = true; };
  }, [pid]);

  if (error) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <h1>Part Quotation</h1>
            <p className="muted">{error}</p>
          </div>
          <Link className="linkbtn secondary" to={`${TOOL_QUOTATION_BASE}/parts/${pid}`}>
            Back to Part
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Part Quotation</h1>
          <p className="muted">
            {part ? part.partName : "Part"} — single PDF for part and all tools. Sheet layout and formulas will be added here.
          </p>
        </div>
        <div className="header-actions">
          <Link className="linkbtn secondary" to={`${TOOL_QUOTATION_BASE}/parts/${pid}`}>
            Back to Part
          </Link>
        </div>
      </div>

      <div className="panel">
        <h2>Coming soon</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          This page will host the sheet layout and formulas for generating one PDF that includes the part and all its tools.
          You can provide the layout and formulas later to wire up the PDF generation.
        </p>
        {part && (
          <p className="muted" style={{ margin: 0 }}>
            Part: <strong>{part.partName}</strong> · Tools: {tools.length}
          </p>
        )}
      </div>
    </div>
  );
}
