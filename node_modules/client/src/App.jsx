import { Navigate, Route, Routes } from "react-router-dom";
import "./App.css";
import AppShell from "./components/AppShell";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import PartsPage from "./pages/PartsPage";
import PartToolsPage from "./pages/PartToolsPage";
import PartQuotationPage from "./pages/PartQuotationPage";
import ToolSheetPage from "./pages/ToolSheetPage";
import SettingsPage from "./pages/SettingsPage";
import PlaceholderPage from "./pages/PlaceholderPage";

export default function App() {
  return (
    <div className="app-layout">
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="tool-quotation" element={<PartsPage />} />
          <Route path="tool-quotation/settings" element={<SettingsPage />} />
          <Route path="tool-quotation/parts/:partId" element={<PartToolsPage />} />
          <Route path="tool-quotation/parts/:partId/quotation" element={<PartQuotationPage />} />
          <Route path="tool-quotation/parts/:partId/tools/:toolId" element={<ToolSheetPage />} />
          <Route path=":module" element={<PlaceholderPage />} />
        </Route>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  );
}
