const { DEFAULT_COMPANY_ID } = require("../db/sqlite");

/**
 * Sets req.companyId from X-Company-Id header, or DEFAULT_COMPANY_ID (1) if missing.
 * Use after auth so authenticated user's company can override; for now header is optional.
 */
function companyFromHeader(req, res, next) {
  const raw = req.get("X-Company-Id");
  const id = raw ? parseInt(raw, 10) : DEFAULT_COMPANY_ID;
  req.companyId = Number.isFinite(id) && id > 0 ? id : DEFAULT_COMPANY_ID;
  next();
}

module.exports = { companyFromHeader };
