export type UserRole = 
  | 'super_admin' 
  | 'reception_staff' 
  | 'department_head' 
  | 'department_officer' 
  | 'auditor';

export interface User {
  id: string;
  username: string;
  email: string;
  full_name_en: string;
  full_name_ne: string;
  rank_designation: string;
  role: UserRole;
  badge_number?: string;
  department_id?: string;
  department_name?: string;
  phone_number?: string;
  is_active?: boolean;
}

export interface VisitorEntry {
  id: string;
  sn: number;
  arrival_date_bs: string;
  arrival_time: string;
  departure_time?: string;
  visitor_name: string;
  address: string;
  mobile_number: string;
  vehicle_used?: string;
  work_description: string;
  concerned_department: string;
  concerned_officer?: string;
  work_status: string; // 'काम भएको' | 'काम नभएको' | 'प्रक्रियामा'
  delay_reason?: string;
  follow_up_date_bs?: string;
  follow_up_progress?: string;
  remarks?: string;
  created_at?: string;
}

export interface CaseRequest {
  id: string;
  case_id: string;
  title: string;
  citizen_name: string;
  citizen_phone: string;
  description: string;
  category: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'registered' | 'under_review' | 'assigned' | 'in_progress' | 'waiting_for_info' | 'on_hold' | 'resolved' | 'closed' | 'reopened' | 'rejected';
  department_id?: string;
  department_name?: string;
  assigned_officer_id?: string;
  assigned_officer_name?: string;
  registration_date_bs: string;
  expected_completion_date?: string;
  created_at?: string;
}

export interface Department {
  id: string;
  code: string;
  name_en: string;
  name_ne: string;
  description_en?: string;
  description_ne?: string;
  head_name?: string;
  head_officer_id?: string;
  officer_count?: number;
  is_active: boolean;
}

export interface Officer {
  id: string;
  badge_number: string;
  username: string;
  email: string;
  full_name_en: string;
  full_name_ne: string;
  rank_designation: string;
  role: string;
  department_id?: string;
  department_name: string;
  phone_number: string;
  is_active: boolean;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  username: string;
  user_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details?: Record<string, any>;
  ip_address: string;
  workstation_name: string;
  created_at: string;
}

export interface AISimilarityMatch {
  id: string;
  sn: number;
  visitor_name: string;
  work_description: string;
  concerned_department: string;
  concerned_officer?: string;
  work_status: string;
  delay_reason?: string;
  follow_up_progress?: string;
  similarity_score: number;
  similarity_percentage: number;
  confidence_level: 'High' | 'Moderate' | 'Low';
  common_terms: string[];
  suggested_action: string;
}

export interface AISuggestionResponse {
  matches: AISimilarityMatch[];
  recommendedDepartment: string;
  recommendedOfficer: string;
  topConfidence: string;
  summaryReason: string;
}
