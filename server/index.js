const path = require("path");
const express = require("express");
const cors = require("cors");
const { companyFromHeader } = require("./middleware/company");
const authRouter = require("./routes/auth");
const quotationRouter = require("./routes/quotation");
const partsRouter = require("./routes/parts");
const toolsRouter = require("./routes/tools");
const materialsRouter = require("./routes/materials");
const settingsRouter = require("./routes/settings");

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === "production";
const clientDist = path.join(__dirname, "..", "client", "dist");

app.use(cors());
app.use(express.json());
app.use(companyFromHeader);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api", authRouter);
app.use("/api", quotationRouter);
app.use("/api", partsRouter);
app.use("/api", toolsRouter);
app.use("/api", materialsRouter);
app.use("/api", settingsRouter);

// In production, serve the built React app and SPA fallback
if (isProduction) {
  app.use(express.static(clientDist));
  app.get("*", (req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  app.get("/", (req, res) => {
    res.send("Tool Quotation API Running (dev mode – run client with: npm run dev -w client)");
  });
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  if (isProduction) {
    console.log("Serving frontend from client/dist");
  }
});

