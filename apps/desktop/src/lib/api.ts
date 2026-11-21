import { 
  VisitorEntry, 
  CaseRequest, 
  Department, 
  Officer, 
  AuditLog, 
  AISuggestionResponse 
} from './types';

export function getBaseApiUrl(): string {
  const custom = localStorage.getItem('nagarik360_api_url');
  if (custom && custom.trim()) {
    return custom.trim().replace(/\/+$/, '');
  }
  return 'http://localhost:8000';
}

export function setBaseApiUrl(url: string): void {
  localStorage.setItem('nagarik360_api_url', url.trim().replace(/\/+$/, ''));
}

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem('nagarik360_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// Fallback seed records if backend is offline
const FALLBACK_REGISTER: VisitorEntry[] = [
  {
    id: "f8",
    sn: 8,
    arrival_date_bs: "२०८१।०५।२८",
    arrival_time: "1:10 pm",
    departure_time: "2:40 pm",
    visitor_name: "सुजन राई",
    address: "खोटाङ (हाल: काठमाडौँ)",
    mobile_number: "९८४६४४२१२०",
    vehicle_used: "-",
    work_description: "प्रहरी प्रधानमा नाता प्रमाणितका लागि सि.अ. बुझ्नको लागि",
    concerned_department: "प्रशासन शाखा (प्र.अ.)",
    concerned_officer: "प्रशासन अधिकृत",
    work_status: "काम भएको",
    delay_reason: "-",
    follow_up_date_bs: "-",
    follow_up_progress: "प्रक्रिया बुझाइएको, सिफारिस तयार भएको",
    remarks: "कै."
  },
  {
    id: "f9",
    sn: 9,
    arrival_date_bs: "२०८१।०५।२९",
    arrival_time: "12:30 pm",
    departure_time: "2:40 pm",
    visitor_name: "कल्पना तामाङ",
    address: "सोलु",
    mobile_number: "९८२५३३५५२८",
    vehicle_used: "-",
    work_description: "लेनदेन सम्बन्धी छलफलका लागि",
    concerned_department: "लेखा शाखा (लेखा अधिकृत)",
    concerned_officer: "लेखा अधिकृत",
    work_status: "काम भएको",
    delay_reason: "-",
    follow_up_date_bs: "-",
    follow_up_progress: "छलफल सम्पन्न, सहमति भएको",
    remarks: "कै."
  },
  {
    id: "f10",
    sn: 10,
    arrival_date_bs: "२०८१।०५।२४",
    arrival_time: "11:30 am",
    departure_time: "1:20 pm",
    visitor_name: "अमृत दाहाल / राणा तामाङ",
    address: "सुनसरी (हाल: झापा ताप्लेजुङ्ग)",
    mobile_number: "९८०४५२२६४६",
    vehicle_used: "-",
    work_description: "भेटघाटका लागि",
    concerned_department: "प्रशासन शाखा (प्र.नि. शान्ति शर्मा वहद)",
    concerned_officer: "प्र.नि. शान्ति शर्मा वहद",
    work_status: "काम भएको",
    delay_reason: "-",
    follow_up_date_bs: "-",
    follow_up_progress: "भेटघाट तथा परामर्श सम्पन्न",
    remarks: "कै."
  },
  {
    id: "f11",
    sn: 11,
    arrival_date_bs: "२०८१।०५।२४",
    arrival_time: "10:30 am",
    departure_time: "10:30 am",
    visitor_name: "दल ब. खत्री",
    address: "विराटनगर मोरङ",
    mobile_number: "९८४२०९६५०८",
    vehicle_used: "-",
    work_description: "लेनदेन सेवा सम्बन्धमा",
    concerned_department: "लेखा शाखा (लेखा अधिकृत)",
    concerned_officer: "लेखा अधिकृत",
    work_status: "काम भएको",
    delay_reason: "-",
    follow_up_date_bs: "-",
    follow_up_progress: "लेनदेन सेवा फाइल स्वीकृत गरी लेखा प्रक्रियामा गएको",
    remarks: "कै."
  },
  {
    id: "f12",
    sn: 12,
    arrival_date_bs: "२०८१।०५।२८",
    arrival_time: "10:30 am",
    departure_time: "-",
    visitor_name: "सुमित्रा अधिकारी",
    address: "झापा वडा नं ३",
    mobile_number: "९८४१२३४५६७",
    vehicle_used: "पैदल",
    work_description: "नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग",
    concerned_department: "प्रशासन शाखा (प्र.अ.)",
    concerned_officer: "प्रशासन अधिकृत",
    work_status: "काम नभएको",
    delay_reason: "कागजात अपुग भएको (सम्बन्धित वडाको सर्जमिन मुचुल्का बाँकी)",
    follow_up_date_bs: "२०८१।०६।०२",
    follow_up_progress: "-",
    remarks: "आवश्यक कागजात लिएर आउने प्रतिवद्धता"
  },
  {
    id: "f13",
    sn: 13,
    arrival_date_bs: "२०८१।०५।२९",
    arrival_time: "11:00 am",
    departure_time: "12:15 pm",
    visitor_name: "रमेश खड्का",
    address: "धनकुटा",
    mobile_number: "९८१२३४५६७८",
    vehicle_used: "बा २ ज ४५६७",
    work_description: "सवारी दुर्घटना सम्बन्धी सोधपुछ तथा बीमा दाबी प्रक्रिया",
    concerned_department: "ट्राफिक तथा सवारी व्यवस्थापन शाखा",
    concerned_officer: "ट्राफिक निरीक्षक",
    work_status: "काम भएको",
    delay_reason: "-",
    follow_up_date_bs: "-",
    follow_up_progress: "सोधपुछ तथा कानुनी परामर्श प्रदान गरिएको",
    remarks: "कै."
  },
  {
    id: "f14",
    sn: 14,
    arrival_date_bs: "२०८१।०५।३०",
    arrival_time: "09:30 am",
    departure_time: "-",
    visitor_name: "दिपक श्रेष्ठ",
    address: "मोरङ पथरी",
    mobile_number: "९८०१२३४५६७",
    vehicle_used: "को १ च १२३४",
    work_description: "नागरिकता प्रमाणपत्र हराएको सिफारिस र अनुसन्धान सहयोग",
    concerned_department: "नागरिक सहायता कक्ष / प्रशासन शाखा",
    concerned_officer: "सहायक निरीक्षक",
    work_status: "प्रक्रियामा",
    delay_reason: "प्रमाण कागजात प्रमाणीकरण भइरहेको",
    follow_up_date_bs: "२०८१।०६।०१",
    follow_up_progress: "प्रमाण पत्र जाँचधीन",
    remarks: "वडा कार्यालयबाट मुचुल्का मगाइएको"
  }
];

export async function checkServerHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchVisitors(search?: string, status?: string): Promise<{ records: VisitorEntry[], stats: any }> {
  try {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status && status !== 'all') params.append('status', status);

    const res = await fetch(`${getBaseApiUrl()}/api/v1/visitors/?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000)
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('API fetchVisitors fallback to local state:', err);
  }

  // Fallback
  let filtered = [...FALLBACK_REGISTER];
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(f => 
      f.visitor_name.toLowerCase().includes(q) || 
      f.mobile_number.includes(q) || 
      f.work_description.toLowerCase().includes(q)
    );
  }
  if (status && status !== 'all') {
    filtered = filtered.filter(f => f.work_status === status);
  }

  const done = filtered.filter(f => f.work_status === 'काम भएको').length;
  const notDone = filtered.filter(f => f.work_status === 'काम नभएको').length;
  const inProgress = filtered.filter(f => f.work_status === 'प्रक्रियामा').length;
  const onPremises = filtered.filter(f => !f.departure_time || f.departure_time === '-').length;

  return {
    records: filtered,
    stats: {
      total: filtered.length,
      done,
      notDone,
      inProgress,
      onPremises
    }
  };
}

export async function createVisitor(data: Partial<VisitorEntry>): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/visitors/`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(data)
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
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'अद्यावधिक गर्न सकिएन');
  }
  return await res.json();
}

export async function fetchAISuggestions(workDescription: string): Promise<AISuggestionResponse> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/ai/suggest`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ work_description: workDescription }),
      signal: AbortSignal.timeout(4000)
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('AI suggestions API unavailable, using local similarity heuristic:', err);
  }

  // Heuristic offline suggestion
  const lower = workDescription.toLowerCase();
  let dept = "प्रशासन शाखा (प्र.अ.)";
  let officer = "प्रशासन अधिकृत";

  if (lower.includes("लेनदेन") || lower.includes("पैसा") || lower.includes("रकम") || lower.includes("लेखा") || lower.includes("बजेट")) {
    dept = "लेखा शाखा (लेखा अधिकृत)";
    officer = "लेखा अधिकृत";
  } else if (lower.includes("सवारी") || lower.includes("गाडी") || lower.includes("दुर्घटना") || lower.includes("ट्राफिक") || lower.includes("लाईसेन्स")) {
    dept = "ट्राफिक तथा सवारी व्यवस्थापन शाखा";
    officer = "ट्राफिक निरीक्षक";
  } else if (lower.includes("चोरी") || lower.includes("कुटपिट") || lower.includes("अनुसन्धान") || lower.includes("मुद्दा") || lower.includes("जाहेरी")) {
    dept = "अनुसन्धान तथा अपराध नियन्त्रण शाखा";
    officer = "प्र.ना.उ. राम प्रसाद पराजुली";
  }

  return {
    matches: [
      {
        id: "f8",
        sn: 8,
        visitor_name: "सुजन राई",
        work_description: "प्रहरी प्रधानमा नाता प्रमाणितका लागि सि.अ. बुझ्नको लागि",
        concerned_department: "प्रशासन शाखा (प्र.अ.)",
        concerned_officer: "प्रशासन अधिकृत",
        work_status: "काम भएको",
        similarity_score: 0.88,
        similarity_percentage: 88,
        confidence_level: "High",
        common_terms: ["नाता प्रमाणित", "प्रहरी प्रधान", "सिफारिस"],
        suggested_action: 'विगतको दर्ता क्र.सं. ८ अनुसार यो काम "प्रशासन शाखा (प्र.अ.)" मा पठाई काम भएको थियो।'
      }
    ],
    recommendedDepartment: dept,
    recommendedOfficer: officer,
    topConfidence: "High",
    summaryReason: "विगतको दर्ता पुस्तिकामा समान प्रकृतिका कार्यसम्पादनको आधारमा सिफारिस गरिएको हो।"
  };
}

export async function fetchDepartments(): Promise<Department[]> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/departments/`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000)
    });
    if (res.ok) {
      const data = await res.json();
      return data.departments || [];
    }
  } catch (err) {
    console.warn('Departments fallback:', err);
  }
  return [
    { id: "1", code: "ADMIN", name_en: "Administration Section", name_ne: "प्रशासन शाखा", head_name: "सन्तोष न्यौपाने (प्रमुख प्रशासकीय अधिकृत)", officer_count: 8, is_active: true },
    { id: "2", code: "ACCOUNTS", name_en: "Accounts & Finance", name_ne: "लेखा शाखा", head_name: "राजेन्द्र शर्मा (लेखा अधिकृत)", officer_count: 4, is_active: true },
    { id: "3", code: "INVESTIGATION", name_en: "Crime Investigation", name_ne: "अनुसन्धान तथा अपराध नियन्त्रण शाखा", head_name: "राम प्रसाद पराजुली (प्र.ना.उ.)", officer_count: 14, is_active: true },
    { id: "4", code: "TRAFFIC", name_en: "Traffic Management", name_ne: "ट्राफिक तथा सवारी व्यवस्थापन शाखा", head_name: "ट्राफिक निरीक्षक", officer_count: 6, is_active: true },
    { id: "5", code: "COMMUNITY", name_en: "Community Police", name_ne: "सामुदायिक प्रहरी सेवा शाखा", head_name: "सुनिता श्रेष्ठ (स.नि.)", officer_count: 5, is_active: true }
  ];
}

export async function fetchOfficers(): Promise<Officer[]> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/officers/`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000)
    });
    if (res.ok) {
      const data = await res.json();
      return data.officers || [];
    }
  } catch (err) {
    console.warn('Officers fallback:', err);
  }
  return [
    { id: "1", badge_number: "POL-ADM-001", username: "admin", email: "admin@police.gov.np", full_name_en: "Santosh Neupane", full_name_ne: "सन्तोष न्यौपाने", rank_designation: "प्रमुख प्रशासकीय अधिकृत", role: "super_admin", department_name: "प्रशासन शाखा", phone_number: "९८५१०००००१", is_active: true },
    { id: "2", badge_number: "POL-REC-002", username: "reception", email: "reception@police.gov.np", full_name_en: "Sunita Shrestha", full_name_ne: "सुनिता श्रेष्ठ", rank_designation: "सहायक निरीक्षक", role: "reception_staff", department_name: "सामुदायिक प्रहरी सेवा शाखा", phone_number: "९८५१०००००२", is_active: true },
    { id: "3", badge_number: "POL-ACT-003", username: "lekhadhikari", email: "lekha@police.gov.np", full_name_en: "Rajendra Sharma", full_name_ne: "राजेन्द्र शर्मा", rank_designation: "लेखा अधिकृत", role: "department_head", department_name: "लेखा शाखा", phone_number: "९८५१०००००३", is_active: true },
    { id: "4", badge_number: "POL-DSP-004", username: "dsp_ram", email: "ram@police.gov.np", full_name_en: "Ram Prasad Parajuli", full_name_ne: "राम प्रसाद पराजुली", rank_designation: "प्रहरी नायव उपरीक्षक (प्र.ना.उ.)", role: "department_officer", department_name: "अनुसन्धान तथा अपराध नियन्त्रण शाखा", phone_number: "९८५१०००००४", is_active: true }
  ];
}

export async function fetchRequests(status?: string): Promise<CaseRequest[]> {
  try {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    const res = await fetch(`${getBaseApiUrl()}/api/v1/requests/?${params.toString()}`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000)
    });
    if (res.ok) {
      const data = await res.json();
      return data.requests || [];
    }
  } catch (err) {
    console.warn('Requests fallback:', err);
  }
  return [
    {
      id: "req-1",
      case_id: "POL-2081-1001",
      title: "नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग",
      citizen_name: "सुमित्रा अधिकारी",
      citizen_phone: "९८४१२३४५६७",
      description: "नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग गरिएको तर वडाको सर्जमिन मुचुल्का अपुग रहेकाले रोकिएको।",
      category: "सिफारिस",
      priority: "high",
      status: "waiting_for_info",
      department_name: "प्रशासन शाखा",
      assigned_officer_name: "सन्तोष न्यौपाने",
      registration_date_bs: "२०८१।०५।२८"
    }
  ];
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/audit/`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(3000)
    });
    if (res.ok) {
      const data = await res.json();
      return data.logs || [];
    }
  } catch (err) {
    console.warn('Audit logs fallback:', err);
  }
  return [
    {
      id: "a1",
      username: "admin",
      user_role: "super_admin",
      action: "LOGIN",
      entity_type: "user",
      entity_id: "u1",
      ip_address: "127.0.0.1",
      workstation_name: "Police-Station-Workstation-01",
      created_at: new Date().toISOString()
    },
    {
      id: "a2",
      username: "reception",
      user_role: "reception_staff",
      action: "REGISTER_ENTRY_CREATED",
      entity_type: "visitor_register",
      entity_id: "14",
      details: { sn: 14, visitor: "दिपक श्रेष्ठ" },
      ip_address: "127.0.0.1",
      workstation_name: "Police-Station-Workstation-01",
      created_at: new Date(Date.now() - 3600000).toISOString()
    }
  ];
}

export async function askPoliceAI(query: string): Promise<{ answer: string; factual_data?: any }> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/ai/query`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(4000)
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Police AI query fallback:', err);
  }
  return {
    answer: "हाल दर्ता पुस्तिकामा १ वटा काम नभएको (सुमित्रा अधिकारी - सर्जमिन मुचुल्का अपुग) र १ वटा प्रक्रियामा रहेको (दिपक श्रेष्ठ - नागरिकता प्रमाण पत्र प्रमाणीकरण) केस छन्। बाँकी ५ वटा सेवाग्राहीको काम सफलतापूर्वक सम्पन्न भएको छ।"
  };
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
  delay_reasons: Array<{
    reason: string;
    count: number;
  }>;
}

export async function fetchReportSummary(): Promise<ReportSummary | null> {
  try {
    const res = await fetch(`${getBaseApiUrl()}/api/v1/reports/summary`, {
      headers: getAuthHeader(),
      signal: AbortSignal.timeout(4000)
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
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'केस अद्यावधिक गर्न सकिएन');
  }
  return await res.json();
}

export async function addCaseMilestone(id: string, payload: { milestone: string; description: string; next_action?: string }): Promise<any> {
  const res = await fetch(`${getBaseApiUrl()}/api/v1/requests/${id}/milestones`, {
    method: 'POST',
    headers: getAuthHeader(),
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'प्रगति चरण अभिलेख गर्न सकिएन');
  }
  return await res.json();
}
