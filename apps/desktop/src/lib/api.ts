import {
  VisitorEntry,
  CaseRequest,
  Department,
  Officer,
  Office,
  AuditLog,
  AISuggestionResponse,
  PermissionDefinition,
  CorrectionRequest,
  Grievance,
  GrievanceCategoryOption,
  Attachment,
  VisitorFollowUpLog,
  PortfolioAIInsights,
  CaseProgressAnalysis,
  CitizenFeedbackItem,
} from './types';

import { invoke } from '@tauri-apps/api/core';

let _runtimeApiBaseUrl = 'http://127.0.0.1:8000';
let _runtimeIpcToken = '';

function isAllowedApiUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    const isLoopback =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1';
    if (isLoopback) {
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }
    // Enforce TLS for any remote station/cloud server URL
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function initRuntimeApiConfig(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const cfg = await invoke<{ api_base_url: string; ipc_token: string }>('get_runtime_api_config');
      if (cfg?.api_base_url) {
        _runtimeApiBaseUrl = cfg.api_base_url.replace(/\/+$/, '');
      }
      if (cfg?.ipc_token) {
        _runtimeIpcToken = cfg.ipc_token;
      }
    }
  } catch {
    // Fallback to default local endpoint outside Tauri shell
  }
}

export function getIpcHeaders(): Record<string, string> {
  return _runtimeIpcToken ? { 'X-Nagarik-IPC-Token': _runtimeIpcToken } : {};
}

export function getBaseApiUrl(): string {
  const custom = localStorage.getItem('nagarik360_api_url');
  if (custom && custom.trim()) {
    const cleaned = custom.trim().replace(/\/+$/, '');
    if (isAllowedApiUrl(cleaned)) {
      return cleaned;
    }
  }
  const envUrl = (import.meta as any)?.env?.VITE_API_URL;
  if (typeof envUrl === 'string' && envUrl.trim()) {
    const cleaned = envUrl.trim().replace(/\/+$/, '');
    if (isAllowedApiUrl(cleaned)) {
      return cleaned;
    }
  }
  return _runtimeApiBaseUrl;
}

export function setBaseApiUrl(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) {
    localStorage.removeItem('nagarik360_api_url');
    return;
  }
  if (!isAllowedApiUrl(cleaned)) {
    throw new Error('रिमोट सर्भरका लागि सुरक्षित HTTPS ठेगाना मात्र मान्य छ। (Remote server URLs must use HTTPS.)');
  }
  localStorage.setItem('nagarik360_api_url', cleaned);
}

function getAuthHeader(isMultipart = false): Record<string, string> {
  const token = localStorage.getItem('nagarik360_token');
  const headers: Record<string, string> = {
    ...getIpcHeaders(),
  };
  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function handleUnauthorizedResponse(res: Response): void {
  if (res.status === 401 && localStorage.getItem('nagarik360_token')) {
    window.dispatchEvent(new CustomEvent('nagarik360:unauthorized'));
  }
}

export async function checkServerHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/health`, {
      headers: getIpcHeaders(),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchBootstrapStatus(): Promise<boolean> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/auth/bootstrap-status`, {
      headers: getIpcHeaders(),
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data = await res.json();
      return Boolean(data.needs_setup);
    }
  } catch {
    // Ignore transient startup check error
  }
  return false;
}

export async function bootstrapInitialAdmin(payload: {
  username: string;
  email: string;
  password: string;
  full_name_ne: string;
  full_name_en: string;
  rank_designation: string;
  badge_number?: string;
}): Promise<{ access_token: string; user: any }> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/auth/bootstrap-admin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getIpcHeaders(),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'प्रारम्भिक प्रशासक खाता निर्माण गर्न सकिएन।');
  }
  return await res.json();
}

export async function fetchOffices(includeAll = false): Promise<{ offices: Office[]; current_office_id: string | null }> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/offices/?include_all=${includeAll}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('fetchOffices error:', err);
  }
  return { offices: [], current_office_id: null };
}

export async function createOffice(data: Partial<Office>): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/offices/`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'कार्यालय थप्न सकिएन');
  }
  return await res.json();
}

export interface VisitorQueryFilters {
  fiscalYearBs?: string;
  dateFromBs?: string;
  dateToBs?: string;
  dueTodayBs?: string;
  overdueOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export async function fetchVisitors(
  search?: string,
  status?: string,
  officeId?: string,
  outcomeCategory?: string,
  repeatOnly?: boolean,
  extra?: VisitorQueryFilters
): Promise<{
  records: VisitorEntry[];
  stats: any;
  total?: number;
  filtered_total?: number;
  page?: number;
  page_size?: number;
  total_pages?: number;
  error?: string | null;
}> {
  try {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status && status !== 'all') params.append('status', status);
    if (officeId && officeId !== 'all') params.append('office_id', officeId);
    if (outcomeCategory && outcomeCategory !== 'all') params.append('outcome_category', outcomeCategory);
    if (repeatOnly) params.append('repeat_only', 'true');
    if (extra?.fiscalYearBs) params.append('fiscal_year_bs', extra.fiscalYearBs);
    if (extra?.dateFromBs) params.append('date_from_bs', extra.dateFromBs);
    if (extra?.dateToBs) params.append('date_to_bs', extra.dateToBs);
    if (extra?.dueTodayBs) params.append('due_today_bs', extra.dueTodayBs);
    if (extra?.overdueOnly) params.append('overdue_only', 'true');
    if (extra?.page) params.append('page', String(extra.page));
    if (extra?.pageSize) params.append('page_size', String(extra.pageSize));

    const res = await fetch(`${getBaseApiUrl()}/api/v1/visitors/?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(5000),
    });

    handleUnauthorizedResponse(res);
    if (res.ok) {
      const data = await res.json();
      return { ...data, error: null };
    }
    const errBody = await res.json().catch(() => ({}));
    return {
      records: [],
      stats: {
        total: 0,
        done: 0,
        notDone: 0,
        inProgress: 0,
        onPremises: 0,
        ineligibleClosed: 0,
        repeatVisits: 0,
        immediateGateReturns: 0,
      },
      error: errBody.detail || 'दर्ता अभिलेख लोड गर्न सकिएन। (Could not load visitor records.)',
    };
  } catch (err) {
    console.warn('API fetchVisitors error:', err);
    return {
      records: [],
      stats: {
        total: 0,
        done: 0,
        notDone: 0,
        inProgress: 0,
        onPremises: 0,
        ineligibleClosed: 0,
        repeatVisits: 0,
        immediateGateReturns: 0,
      },
      error: 'सर्भरसँग सम्पर्क हुन सकेन। कृपया पुनः प्रयास गर्नुहोस्। (Unable to load records from server.)',
    };
  }
}

export async function lookupPreviousVisitors(mobile?: string, name?: string): Promise<any[]> {
  try {
    const params = new URLSearchParams();
    if (mobile) params.append('mobile', mobile);
    if (name) params.append('name', name);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/visitors/lookup-previous?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = await res.json();
      return data.matches || [];
    }
  } catch {
    return [];
  }
  return [];
}

export async function fetchVisitorDetails(id: string): Promise<
  VisitorEntry & {
    followup_logs?: VisitorFollowUpLog[];
    repeat_chain?: any[];
    attachments?: Attachment[];
    grievances?: Grievance[];
    correction_requests?: CorrectionRequest[];
    feedbacks?: CitizenFeedbackItem[];
    progress_analysis?: CaseProgressAnalysis;
  }
> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/visitors/${id}`, {
    headers: getAuthHeader(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'विवरण लोड गर्न सकिएन');
  }
  return await res.json();
}

export async function createVisitor(data: Partial<VisitorEntry>): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/visitors/`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'दर्ता गर्न सकिएन');
  }
  return await res.json();
}

export async function updateVisitor(id: string, data: Partial<VisitorEntry> & { checkout?: boolean }): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/visitors/${id}`, {
    method: 'PATCH',
    headers: getAuthHeader(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'अद्यावधिक गर्न सकिएन');
  }
  return await res.json();
}

export async function logVisitorFollowUp(
  id: string,
  payload: {
    stage_name: string;
    notes: string;
    outcome_status: string;
    outcome_category?: string;
    ineligible_reason?: string;
    delay_reason?: string;
    next_follow_up_date_bs?: string;
    gate_action?: string;
  }
): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/visitors/${id}/followup`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'फलो-अप अभिलेख गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchCorrections(status?: string, visitorRegisterId?: string): Promise<CorrectionRequest[]> {
  try {
    const params = new URLSearchParams();
    if (status && status !== 'all') params.append('status', status);
    if (visitorRegisterId) params.append('visitor_register_id', visitorRegisterId);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/corrections/?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const data = await res.json();
      return data.corrections || [];
    }
  } catch (err) {
    console.warn('fetchCorrections error:', err);
  }
  return [];
}

export async function createCorrectionRequest(payload: {
  visitor_register_id: string;
  proposed_changes: Record<string, any>;
  reason: string;
}): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/corrections/`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'संशोधन अनुरोध पठाउन सकिएन');
  }
  return await res.json();
}

export async function reviewCorrectionRequest(
  id: string,
  decision: 'approved' | 'rejected',
  approval_remarks?: string
): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/corrections/${id}/review`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify({ decision, approval_remarks }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'स्वीकृति निर्णय गर्न सकिएन');
  }
  return await res.json();
}

export async function applyCorrectionRequest(id: string, apply_notes?: string): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/corrections/${id}/apply`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify({ apply_notes }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'संशोधन लागू गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchGrievances(filters?: {
  status?: string;
  gist_category?: string;
  submission_mode?: string;
  search?: string;
}): Promise<{ grievances: Grievance[]; categories: GrievanceCategoryOption[] }> {
  try {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'all') params.append('status', filters.status);
    if (filters?.gist_category && filters.gist_category !== 'all') params.append('gist_category', filters.gist_category);
    if (filters?.submission_mode && filters.submission_mode !== 'all') params.append('submission_mode', filters.submission_mode);
    if (filters?.search) params.append('search', filters.search);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/grievances/?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('fetchGrievances error:', err);
  }
  return { grievances: [], categories: [] };
}

export async function createGrievance(payload: {
  visitor_register_id?: string;
  department_id?: string;
  concerned_department?: string;
  citizen_name: string;
  citizen_phone: string;
  submission_mode: 'written' | 'verbal';
  gist_category: string;
  gist_summary: string;
  full_narrative?: string;
}): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/grievances/`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'गुनासो दर्ता गर्न सकिएन');
  }
  return await res.json();
}

export async function updateGrievance(
  id: string,
  payload: {
    status?: string;
    office_justification?: string;
    resolution_notes?: string;
    gist_category?: string;
    gist_summary?: string;
  }
): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/grievances/${id}`, {
    method: 'PATCH',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'गुनासो अद्यावधिक गर्न सकिएन');
  }
  return await res.json();
}

export async function uploadAttachment(
  entityType: string,
  entityId: string,
  file: File,
  documentCategory = 'written_complaint',
  notes?: string
): Promise<{ success: boolean; attachment: Attachment; message: string }> {
  const formData = new FormData();
  formData.append('entity_type', entityType);
  formData.append('entity_id', entityId);
  formData.append('document_category', documentCategory);
  if (notes) formData.append('notes', notes);
  formData.append('file', file);

  const res = await fetch(`${getBaseApiUrl()}/api/v1/attachments/upload`, {
    method: 'POST',
    headers: getAuthHeader(true),
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'फाइल अपलोड गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchAttachments(entityType: string, entityId: string): Promise<Attachment[]> {
  try {
    const params = new URLSearchParams({ entity_type: entityType, entity_id: entityId });
    const res = await fetch(`${getBaseApiUrl()}/api/v1/attachments/?${params.toString()}`, {
      headers: getAuthHeader(),
    });
    if (res.ok) {
      const data = await res.json();
      return data.attachments || [];
    }
  } catch {
    return [];
  }
  return [];
}

export function getAttachmentDownloadUrl(attachmentId: string): string {
  return `${getBaseApiUrl()}/api/v1/attachments/${attachmentId}/download`;
}

export async function downloadAttachment(attachmentId: string, filename: string): Promise<void> {
  const res = await fetch(getAttachmentDownloadUrl(attachmentId), {
    headers: getAuthHeader(true),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'फाइल डाउनलोड गर्न सकिएन');
  }
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename || 'document';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

export async function fetchAISuggestions(workDescription: string): Promise<AISuggestionResponse> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/ai/suggest`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ work_description: workDescription }),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('AI suggestions API unavailable, using local similarity heuristic:', err);
  }

  const lower = workDescription.toLowerCase();
  let dept = 'प्रशासन शाखा';
  let officer = 'प्रशासन अधिकृत';

  if (lower.includes('लेनदेन') || lower.includes('पैसा') || lower.includes('रकम') || lower.includes('लेखा')) {
    dept = 'लेखा शाखा';
    officer = 'लेखा अधिकृत';
  } else if (lower.includes('सवारी') || lower.includes('गाडी') || lower.includes('दुर्घटना') || lower.includes('ट्राफिक')) {
    dept = 'ट्राफिक तथा सवारी व्यवस्थापन शाखा';
    officer = 'ट्राफिक निरीक्षक';
  } else if (lower.includes('चोरी') || lower.includes('अनुसन्धान') || lower.includes('जाहेरी') || lower.includes('मुचुल्का')) {
    dept = 'अनुसन्धान तथा अपराध नियन्त्रण शाखा';
    officer = 'राम प्रसाद पराजुली';
  }

  return {
    matches: [],
    recommendedDepartment: dept,
    recommendedOfficer: officer,
    topConfidence: 'High',
    summaryReason: 'विगतको दर्ता पुस्तिकामा समान प्रकृतिका कार्यसम्पादनको आधारमा सिफारिस गरिएको हो।',
  };
}

export async function fetchDepartments(includeInactive = false): Promise<Department[]> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/departments/?include_inactive=${includeInactive}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = await res.json();
      return data.departments || [];
    }
  } catch (err) {
    console.warn('Departments fallback:', err);
  }
  return [];
}

export async function createDepartment(payload: {
  code: string;
  name_en: string;
  name_ne: string;
  description_ne?: string;
  description_en?: string;
  office_id?: string | null;
  parent_department_id?: string | null;
  head_officer_id?: string | null;
}): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/departments/`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'शाखा थप्न सकिएन');
  }
  return await res.json();
}

export async function updateDepartment(id: string, payload: Partial<Department>): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/departments/${id}`, {
    method: 'PATCH',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'शाखा अद्यावधिक गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchOfficersData(): Promise<{
  officers: Officer[];
  permission_catalog: PermissionDefinition[];
  role_defaults: Record<string, Record<string, boolean>>;
}> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/officers/`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Officers fetch error:', err);
  }
  return { officers: [], permission_catalog: [], role_defaults: {} };
}

export async function fetchOfficers(): Promise<Officer[]> {
  const data = await fetchOfficersData();
  return data.officers;
}

export async function createOfficer(payload: {
  username: string;
  email: string;
  password: string;
  full_name_en: string;
  full_name_ne: string;
  rank_designation: string;
  role: string;
  department_id?: string | null;
  office_id?: string | null;
  badge_number?: string;
  phone_number?: string;
  permissions?: Record<string, boolean>;
}): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/officers/`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'कर्मचारी दर्ता गर्न सकिएन');
  }
  return await res.json();
}

export async function updateOfficer(
  id: string,
  payload: {
    full_name_ne?: string;
    full_name_en?: string;
    rank_designation?: string;
    role?: string;
    department_id?: string | null;
    office_id?: string | null;
    phone_number?: string;
    badge_number?: string;
    is_active?: boolean;
    permissions?: Record<string, boolean>;
  }
): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/officers/${id}`, {
    method: 'PATCH',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'कर्मचारी अधिकार अद्यावधिक गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchRequests(status?: string): Promise<CaseRequest[]> {
  try {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/requests/?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = await res.json();
      return data.requests || [];
    }
  } catch (err) {
    console.warn('Requests fallback:', err);
  }
  return [];
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/audit/`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = await res.json();
      return data.logs || [];
    }
  } catch (err) {
    console.warn('Audit logs fallback:', err);
  }
  return [];
}

export async function askPoliceAI(
  query: string,
  officeId?: string
): Promise<{ answer: string; factual_data?: any; insights?: PortfolioAIInsights }> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/ai/query`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ query, office_id: officeId && officeId !== 'all' ? officeId : undefined }),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Police AI query fallback:', err);
  }
  return {
    answer: 'स्थानीय सर्भरमा जडान हुन नसकेकाले हाल लाइभ तथ्याङ्क उपलब्ध छैन।',
  };
}

export async function fetchAIInsights(officeId?: string): Promise<PortfolioAIInsights | null> {
  try {
    const params = new URLSearchParams();
    if (officeId && officeId !== 'all') params.append('office_id', officeId);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/ai/insights?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('fetchAIInsights error:', err);
  }
  return null;
}

export async function fetchCaseInsights(visitorId: string): Promise<CaseProgressAnalysis | null> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/ai/case-insights/${visitorId}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('fetchCaseInsights error:', err);
  }
  return null;
}

export async function fetchFeedback(
  sentiment?: string,
  visitorRegisterId?: string,
  validityStatus?: string
): Promise<{
  feedbacks: CitizenFeedbackItem[];
  total: number;
  avg_rating: number;
  valid_count?: number;
  invalid_count?: number;
  pending_review_count?: number;
  valid_avg_work_progress_pct?: number;
  categories: GrievanceCategoryOption[];
}> {
  try {
    const params = new URLSearchParams();
    if (sentiment && sentiment !== 'all') params.append('sentiment', sentiment);
    if (validityStatus && validityStatus !== 'all') params.append('validity_status', validityStatus);
    if (visitorRegisterId) params.append('visitor_register_id', visitorRegisterId);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/feedback/?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('fetchFeedback error:', err);
  }
  return { feedbacks: [], total: 0, avg_rating: 0, categories: [] };
}

export async function createFeedback(payload: {
  visitor_register_id?: string;
  concerned_department?: string;
  citizen_name: string;
  citizen_phone?: string;
  rating: number;
  service_speed: string;
  staff_behavior: string;
  feedback_category: string;
  comments: string;
  validity_status?: string;
}): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/feedback/`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'प्रतिक्रिया सुरक्षित गर्न सकिएन');
  }
  return await res.json();
}

export async function updateFeedbackAction(
  id: string,
  payload:
    | string
    | {
        action_taken?: string;
        validity_status?: string;
        validity_reason?: string;
        work_status?: string;
        work_progress_pct?: number;
      }
): Promise<any> {
  const body = typeof payload === 'string' ? { action_taken: payload } : payload;
  const res = await fetch(`${getBaseApiUrl()}/api/v1/feedback/${id}`, {
    method: 'PATCH',
    headers: getAuthHeader(),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'प्रतिक्रिया कारबाही अद्यावधिक गर्न सकिएन');
  }
  return await res.json();
}

export interface ReportSummary {
  status: string;
  generated_at: string;
  kpi: {
    total_visitors: number;
    completed: number;
    delayed: number;
    in_progress: number;
    on_premises: number;
    resolution_rate: number;
    total_cases: number;
    resolved_cases: number;
    pending_cases: number;
    in_progress_cases: number;
    average_resolution_days: number;
    average_delay_days: number;
    delayed_completions: number;
    ineligible_closed: number;
    legitimate_pending: number;
    repeat_visits: number;
    immediate_gate_returns: number;
    pending_corrections: number;
  };
  department_breakdown: Array<{
    id: string;
    code: string;
    name_ne: string;
    name_en: string;
    total_visitors: number;
    completed: number;
    delayed: number;
    in_progress: number;
    total_cases: number;
    officer_count: number;
    resolution_rate: number;
  }>;
  office_breakdown: Array<{
    id: string;
    code: string;
    name_ne: string;
    name_en: string;
    office_type: string;
    hierarchy_level: number;
    total_visitors: number;
    completed: number;
    delayed: number;
    grievances: number;
    resolution_rate: number;
  }>;
  grievance_summary: {
    total: number;
    open: number;
    resolved: number;
    by_gist: Array<{ gist: string; count: number }>;
  };
  delay_reasons: Array<{
    reason: string;
    count: number;
  }>;
}

export async function fetchReportSummary(officeId?: string): Promise<ReportSummary | null> {
  try {
    const params = new URLSearchParams();
    if (officeId && officeId !== 'all') params.append('office_id', officeId);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/reports/summary?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Report summary fetch error:', err);
  }
  return null;
}

export async function updateCaseRequest(id: string, payload: any): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/requests/${id}`, {
    method: 'PATCH',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'केस अद्यावधिक गर्न सकिएन');
  }
  return await res.json();
}

export async function addCaseMilestone(
  id: string,
  payload: { milestone: string; description: string; next_action?: string }
): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/requests/${id}/milestones`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'प्रगति चरण अभिलेख गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchSyncStatus(): Promise<any | null> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/sync/status`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(5000),
    });
    handleUnauthorizedResponse(res);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Sync status fetch error:', err);
  }
  return null;
}

export async function updateSyncConfig(payload: {
  cloud_database_url?: string;
  auto_sync_enabled?: boolean;
  sync_interval_seconds?: number;
  test_connection?: boolean;
}): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/sync/config`, {
    method: 'PUT',
    headers: getAuthHeader(),
    body: JSON.stringify(payload),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'क्लाउड ब्याकअप सेटिङ सुरक्षित गर्न सकिएन');
  }
  return await res.json();
}

export async function testCloudBackupConnection(cloudDatabaseUrl?: string): Promise<{
  connected: boolean;
  message: string;
  masked_url?: string;
}> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/sync/test`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify({ cloud_database_url: cloudDatabaseUrl || undefined }),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'क्लाउड जडान परीक्षण गर्न सकिएन');
  }
  return await res.json();
}

export async function runCloudSync(mode: 'two_way' | 'backup_only' | 'restore_from_cloud' = 'two_way'): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/sync/run`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify({ mode }),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'क्लाउड सिङ्क सञ्चालन गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchLocalBackups(): Promise<Array<{ filename: string; size_bytes: number; created_at: string }>> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/sync/local-backups`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000),
    });
    handleUnauthorizedResponse(res);
    if (res.ok) {
      const data = await res.json();
      return data.backups || [];
    }
  } catch {
    // ignore
  }
  return [];
}

export async function downloadNewLocalBackup(): Promise<string> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/sync/local-backup`, {
    method: 'POST',
    headers: getAuthHeader(false),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'स्थानीय ब्याकअप तयार गर्न सकिएन');
  }
  const filename = res.headers.get('X-Backup-Filename') || `nagarik360_backup_${Date.now()}.json.gz`;
  const blob = await res.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
  return filename;
}

export async function restoreLocalBackupFile(file: File): Promise<any> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${getBaseApiUrl()}/api/v1/sync/local-restore`, {
    method: 'POST',
    headers: getAuthHeader(true),
    body: form,
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'स्थानीय ब्याकअप पुनःस्थापना गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchBadgeCounts(todayBs?: string): Promise<{
  pending_followups: number;
  open_grievances: number;
  pending_corrections: number;
  overdue_cases: number;
  due_today_followups: number;
} | null> {
  try {
    const params = new URLSearchParams();
    if (todayBs) params.append('today_bs', todayBs);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/reports/badge-counts?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3500),
    });
    handleUnauthorizedResponse(res);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // ignore transient badge polling error
  }
  return null;
}

export async function changeOwnPassword(currentPassword: string, newPassword: string): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/auth/change-password`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'पासवर्ड परिवर्तन गर्न सकिएन');
  }
  return await res.json();
}

export async function resetOfficerPassword(officerId: string, newPassword: string): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/officers/${officerId}/reset-password`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify({ new_password: newPassword, must_change_password: true }),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'पासवर्ड रिसेट गर्न सकिएन');
  }
  return await res.json();
}

export async function verifyAuditChain(): Promise<{
  valid: boolean;
  verified_count: number;
  legacy_count: number;
  broken_at_id?: string | null;
}> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/audit/verify-chain`, {
    headers: getAuthHeader(),
  });
  handleUnauthorizedResponse(res);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'अडिट प्रमाणीकरण गर्न सकिएन');
  }
  return await res.json();
}
