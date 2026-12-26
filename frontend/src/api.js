// Central API client for the Kidney Transplant DSS backend

const BASE = '/api'

async function request(method, path, body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  }
  if (body) opts.body = JSON.stringify(body)
  const res = await fetch(`${BASE}${path}`, opts)
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const err = await res.json()
      detail = err.detail || JSON.stringify(err)
    } catch {}
    throw new Error(detail)
  }
  return res.json()
}

export const api = {
  health:       ()      => request('GET',  '/health'),
  assess:       (body)  => request('POST', '/assess', body),
  getAssessments: (skip=0, limit=50) => request('GET', `/assessments?skip=${skip}&limit=${limit}`),
  getAssessment:  (id)  => request('GET',  `/assessments/${id}`),
  getDonors:    (skip=0, limit=50) => request('GET', `/donors?skip=${skip}&limit=${limit}`),
  getDonor:     (id)               => request('GET', `/donors/${id}`),
  getRecipients:(skip=0, limit=50) => request('GET', `/recipients?skip=${skip}&limit=${limit}`),
  getRecipient: (id)               => request('GET', `/recipients/${id}`),
  getModelMetrics: () => request('GET', '/model/metrics'),
  getRagDocuments: () => request('GET', '/rag/documents'),
  ingestRag:    () => request('POST', '/rag/ingest'),
  systemValidate: () => request('GET', '/system/validate'),
}
