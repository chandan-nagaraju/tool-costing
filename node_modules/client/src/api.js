let _companyId = 1;

export function setCompanyId(id) {
  _companyId = id == null ? 1 : Number(id);
}

export function getCompanyId() {
  return _companyId;
}

function apiHeaders(extra = {}) {
  return {
    "X-Company-Id": String(getCompanyId() || 1),
    ...extra,
  };
}

export async function apiGet(path) {
  const res = await fetch(path, { method: "GET", headers: apiHeaders() });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `GET ${path} failed (${res.status})`);
  }
  return await res.json();
}

export async function apiPost(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: apiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `POST ${path} failed (${res.status})`);
  }
  return await res.json();
}

export async function apiPut(path, body) {
  const res = await fetch(path, {
    method: "PUT",
    headers: apiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `PUT ${path} failed (${res.status})`);
  }
  return await res.json();
}

export async function apiPatch(path, body) {
  const res = await fetch(path, {
    method: "PATCH",
    headers: apiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `PATCH ${path} failed (${res.status})`);
  }
  return await res.json();
}

export async function apiDelete(path) {
  const res = await fetch(path, { method: "DELETE", headers: apiHeaders() });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `DELETE ${path} failed (${res.status})`);
  }
  return await res.json();
}

