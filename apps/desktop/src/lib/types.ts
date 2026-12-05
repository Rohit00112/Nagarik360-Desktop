export type UserRole =
  | 'super_admin'
  | 'office_chief'
  | 'grievance_officer'
  | 'reception_staff'
  | 'department_head'
  | 'department_officer'
  | 'taluk_monitor'
  | 'auditor';

export type PermissionMap = Record<string, boolean>;

export interface PermissionDefinition {
  key: string;
  label_ne: string;
  label_en: string;
  group: string;
}

export interface Office {
  id: string;
  code: string;
  name_en: string;
  name_ne: string;
  office_type: string;
  hierarchy_level: number;
  parent_office_id?: string | null;
  parent_office_name?: string | null;
  district_name?: string | null;
  child_count?: number;
  monitoring_step?: number | null;
  is_active: boolean;
}

export interface User {
  id: string;
  username: string;
  email: string;
  full_name_en: string;
  full_name_ne: string;
  rank_designation: string;
  role: UserRole;
  badge_number?: string;
  department_id?: string | null;
  department_name?: string | null;
  office_id?: string | null;
  office_name?: string | null;
  office_name_en?: string | null;
  office_type?: string | null;
  hierarchy_level?: number | null;
  phone_number?: string;
  is_active?: boolean;
  must_change_password?: boolean;
  permissions?: PermissionMap;
}

export interface ApprovedCorrectionSummary {
  id: string;
  reason: string;
  approved_by_name?: string;
  approved_by_designation?: string;
  applied_by_name?: string;
  applied_at?: string;
}

export interface VisitorEntry {
  id: string;
  sn: number;
  fiscal_year_bs?: string | null;
  registration_code?: string | null;
  qr_verification_tag?: string | null;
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
  office_id?: string | null;
  office_name?: string | null;
  department_id?: string | null;
  created_by_id?: string | null;
  registered_date_ad?: string | null;
  outcome_category?: 'completed' | 'ineligible_closed' | 'legitimate_pending' | 'in_progress';
  ineligible_reason?: string | null;
  gate_action?: 'none' | 'immediate_return' | 'scheduled_followup';
  workflow_type?: string;
  expected_days?: number | null;
  expected_completion_date_ad?: string | null;
  actual_completion_date_ad?: string | null;
  completed_at?: string | null;
  delay_days?: number;
  parent_visit_id?: string | null;
  root_visit_id?: string | null;
  visit_sequence?: number;
  is_repeat_visit?: boolean;
  is_same_day?: boolean;
  can_direct_edit?: boolean;
  can_log_followup?: boolean;
  attachment_count?: number;
  grievance_count?: number;
  pending_correction_count?: number;
  applied_correction_count?: number;
  latest_approved_correction?: ApprovedCorrectionSummary | null;
  created_at?: string;
}

export interface VisitorFollowUpLog {
  id: string;
  stage_name: string;
  notes: string;
  outcome_status: string;
  next_follow_up_date_bs?: string;
  delay_days_snapshot: number;
  logged_by_name?: string;
  created_at?: string;
}

export interface Attachment {
  id: string;
  entity_type?: string;
  entity_id?: string;
  original_filename: string;
  content_type: string;
  file_size: number;
  document_category: string;
  notes?: string | null;
  uploaded_by_name?: string | null;
  created_at?: string;
}

export interface CorrectionRequest {
  id: string;
  visitor_register_id: string;
  visitor_sn?: number;
  visitor_name?: string;
  office_id?: string | null;
  office_name?: string | null;
  requested_by_name: string;
  requested_by_role: string;
  old_values: Record<string, any>;
  proposed_changes: Record<string, any>;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'applied';
  approved_by_name?: string | null;
  approved_by_designation?: string | null;
  approval_remarks?: string | null;
  approved_at?: string | null;
  applied_by_name?: string | null;
  applied_at?: string | null;
  created_at?: string;
}

export interface Grievance {
  id: string;
  grievance_code: string;
  visitor_register_id?: string | null;
  visitor_sn?: number | null;
  visitor_outcome?: string | null;
  office_id?: string | null;
  office_name?: string | null;
  department_id?: string | null;
  concerned_department?: string | null;
  citizen_name: string;
  citizen_phone: string;
  submission_mode: 'written' | 'verbal';
  gist_category: string;
  gist_summary: string;
  full_narrative?: string | null;
  status: 'open' | 'under_review' | 'resolved' | 'justified_closed';
  office_justification?: string | null;
  resolution_notes?: string | null;
  recorded_by_name?: string | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  attachments?: Attachment[];
  created_at?: string;
}

export interface GrievanceCategoryOption {
  code: string;
  label_ne: string;
  label_en: string;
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
  office_id?: string | null;
  office_name?: string | null;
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
  office_id?: string | null;
  office_name?: string | null;
  parent_department_id?: string | null;
  parent_department_name?: string | null;
  hierarchy_level?: number;
  display_order?: number;
  head_name?: string;
  head_officer_id?: string | null;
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
  department_id?: string | null;
  department_name: string;
  office_id?: string | null;
  office_name?: string;
  phone_number: string;
  is_active: boolean;
  permissions?: PermissionMap;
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

export interface ProgressChecklistItem {
  label_ne: string;
  label_en: string;
}

export interface RemainingChecklistItem {
  label_ne: string;
  label_en: string;
  priority: 'high' | 'medium' | 'low';
}

export interface CaseProgressAnalysis {
  visitor_id: string;
  sn: number;
  visitor_name: string;
  workflow_type: string;
  work_status: string;
  outcome_category: string;
  concerned_department?: string;
  arrival_date_bs?: string;
  work_description?: string;
  delay_days: number;
  completion_percentage: number;
  completed_items: ProgressChecklistItem[];
  remaining_items: RemainingChecklistItem[];
  suggested_next_action_ne: string;
  suggested_next_action_en: string;
  needs_attention: boolean;
}

export interface TopicGroupSummary {
  cluster_id: string;
  topic_ne: string;
  topic_en: string;
  total: number;
  completed: number;
  pending: number;
  avg_completion_pct: number;
  sample_cases: Array<{
    sn: number;
    visitor_name: string;
    work_status: string;
    completion_percentage: number;
  }>;
  suggested_action_ne: string;
  suggested_action_en: string;
}

export interface CitizenFeedbackItem {
  id: string;
  feedback_code: string;
  visitor_register_id?: string | null;
  visitor_sn?: number | null;
  linked_case_status?: string | null;
  linked_case_outcome?: string | null;
  office_id?: string | null;
  office_name?: string | null;
  department_id?: string | null;
  concerned_department?: string | null;
  citizen_name: string;
  citizen_phone?: string | null;
  rating: number;
  satisfaction_level: 'satisfied' | 'neutral' | 'dissatisfied';
  service_speed: 'fast' | 'normal' | 'slow';
  staff_behavior: 'polite' | 'neutral' | 'rude';
  feedback_category: string;
  comments: string;
  ai_sentiment: 'positive' | 'neutral' | 'negative';
  ai_topics: string[];
  validity_status: 'valid' | 'invalid' | 'pending_review';
  validity_reason?: string | null;
  validated_by_name?: string | null;
  validated_at?: string | null;
  work_status: 'not_started' | 'in_progress' | 'completed';
  work_progress_pct: number;
  action_taken?: string | null;
  recorded_by_name?: string | null;
  created_at?: string | null;
}

export interface ValidFeedbackTrackerItem {
  id: string;
  feedback_code: string;
  citizen_name: string;
  visitor_sn?: number | null;
  linked_case_completion_pct?: number | null;
  concerned_department?: string | null;
  rating: number;
  ai_sentiment: string;
  work_status: 'not_started' | 'in_progress' | 'completed';
  work_progress_pct: number;
  action_taken?: string | null;
  comments: string;
  suggested_next_action_ne: string;
  suggested_next_action_en: string;
}

export interface AIRecommendationItem {
  priority: 'high' | 'medium' | 'low';
  area_ne: string;
  area_en: string;
  suggestion_ne: string;
  suggestion_en: string;
}

export interface PortfolioAIInsights {
  progress_summary: {
    total: number;
    completed_count: number;
    pending_count: number;
    ineligible_closed_count: number;
    overdue_count: number;
    missing_checkout_count: number;
    overall_completion_pct: number;
    completed_highlights: Array<{
      sn: number;
      visitor_name: string;
      concerned_department: string;
      completion_percentage: number;
      completed_count: number;
    }>;
    remaining_priorities: CaseProgressAnalysis[];
  };
  topic_groups: TopicGroupSummary[];
  feedback_insights: {
    total_feedback: number;
    avg_rating: number;
    valid_count: number;
    invalid_count: number;
    pending_review_count: number;
    valid_work_completed: number;
    valid_work_in_progress: number;
    valid_work_not_started: number;
    valid_avg_work_pct: number;
    valid_feedback_tracker: ValidFeedbackTrackerItem[];
    sentiment_counts: Record<string, number>;
    speed_counts: Record<string, number>;
    behavior_counts: Record<string, number>;
    top_themes: Array<{ topic: string; label_ne: string; label_en: string; count: number }>;
    grievance_open_count: number;
    grievance_gists: Array<{ gist: string; count: number }>;
    ai_recommendations: AIRecommendationItem[];
  };
}

export interface StorageSyncStatus {
  local_storage: {
    mode: 'local_embedded' | 'station_server';
    status: string;
    size_bytes?: number | null;
    record_counts: {
      visitors: number;
      grievances: number;
      feedbacks: number;
      cases: number;
      offices: number;
      officers: number;
    };
    local_backup_count: number;
    last_local_backup_at?: string | null;
    last_local_backup_file?: string | null;
  };
  cloud_backup: {
    configured: boolean;
    masked_url: string;
    auto_sync_enabled: boolean;
    sync_interval_seconds: number;
    status: 'not_configured' | 'synced' | 'syncing' | 'offline' | 'error';
    last_sync_at?: string | null;
    last_sync_mode?: string | null;
    last_pushed_count: number;
    last_pulled_count: number;
    last_error?: string | null;
  };
  workstation_id?: string | null;
}
