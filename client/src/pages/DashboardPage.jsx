import { Link } from "react-router-dom";

const modules = [
  { to: "/app/tool-quotation", title: "Tool Quotation", desc: "Parts, tools, cost sheets & PDF export", live: true },
  { to: "/app/production", title: "Production", desc: "Production planning & tracking", live: false },
  { to: "/app/quality", title: "Quality", desc: "Quality checks & inspections", live: false },
  { to: "/app/store", title: "Store", desc: "Inventory & store management", live: false },
  { to: "/app/dispatch", title: "Dispatch", desc: "Dispatch & delivery tracking", live: false },
];

export default function DashboardPage() {
  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Choose a module to get started</p>
        </div>
      </div>
      <div className="dashboard-grid">
        {modules.map((m) => (
          <Link
            key={m.to}
            to={m.to}
            className={"dashboard-card" + (m.live ? " dashboard-card--live" : "")}
          >
            <h3>{m.title}</h3>
            <p className="muted">{m.desc}</p>
            {m.live ? (
              <span className="dashboard-card__badge">Live</span>
            ) : (
              <span className="dashboard-card__badge dashboard-card__badge--soon">Coming soon</span>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
