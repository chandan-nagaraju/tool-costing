import { useParams } from "react-router-dom";

const titles = {
  production: "Production",
  quality: "Quality",
  store: "Store",
  dispatch: "Dispatch",
};

export default function PlaceholderPage() {
  const { module } = useParams();
  const title = titles[module] || "Module";

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p className="muted">This module is planned. You can start building it when ready.</p>
        </div>
      </div>
      <div className="panel">
        <p className="muted" style={{ margin: 0 }}>
          Coming soon. Use the sidebar to switch to Tool Quotation or other sections.
        </p>
      </div>
    </div>
  );
}
