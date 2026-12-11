export type ClassificationCode =
  | "A_DIAMOND"
  | "B_JEWELLERY"
  | "C_BOTH"
  | "D_KNOWLEDGE"
  | "E_POTENTIAL"
  | "F_NON_RELEVANT";

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: "ADMIN" | "HR_MANAGER" | "RECRUITER" | "VIEWER";
  department: string;
  organization_name?: string;
}

export interface HODItem {
  id: number;
  name: string;
  designation: string;
  department: string;
  reporting_manager: string;
  email: string;
  phone: string;
  is_active: boolean;
  open_count: number;
  in_progress_count: number;
  hired_count: number;
  total_candidates: number;
}

export interface CandidateListItem {
  id: number;
  candidate_code: string;
  full_name: string;
  phone: string;
  email: string;
  location: string;
  current_company: string;
  current_designation: string;
  manual_designation: string;
  assigned_hod: number | null;
  assigned_hod_name?: string;
  assigned_hod_designation?: string;
  assigned_hod_department?: string;
  assigned_hod_reporting_manager?: string;
  total_experience_years: number;
  diamond_experience_years: number;
  jewellery_experience_years: number;
  classification: ClassificationCode;
  hr_override_classification: ClassificationCode | null;
  effective_classification: ClassificationCode;
  classification_reason: string;
  ai_screening_score: number;
  diamond_relevance_score: number;
  jewellery_relevance_score: number;
  screening_confidence: number;
  hr_review_recommendation: string;
  hr_status: string;
  source_name: string;
  source_type: string;
  skills_list: string[];
  certifications_list: string[];
  primary_resume_id: number | null;
  primary_resume_filename: string | null;
  qualification?: string;
  qualification_display?: string;
  candidate_type?: string;
  candidate_type_display?: string;
  current_ctc?: string;
  expected_ctc?: string;
  notice_period?: string;
  shortlisted_at?: string | null;
  interview_scheduled_at?: string | null;
  interview_rating?: number | null;
  interview_decision?: string;
  interview_remark?: string;
  hr_round_at?: string | null;
  hr_round_by?: string;
  hr_round_decision?: string;
  offer_ctc?: string;
  joining_date_text?: string;
  hr_round_notes?: string;
  created_at: string;
  updated_at?: string;
}

export interface CandidateDetail extends CandidateListItem {
  employment_history: Array<{
    id: number;
    company_name: string;
    designation: string;
    start_date_text: string;
    end_date_text: string;
    duration_months: number;
    is_current: boolean;
    industry_type: string;
    responsibilities: string;
    verified_diamond_context: boolean;
    verified_jewellery_context: boolean;
  }>;
  education: Array<{
    id: number;
    institution: string;
    degree: string;
    field_of_study: string;
    graduation_year: string;
  }>;
  skills: Array<{
    id: number;
    skill_name: string;
    category: string;
    proficiency: string;
    evidence_snippet: string;
  }>;
  certifications: Array<{
    id: number;
    name: string;
    issuing_body: string;
    year: string;
    credential_id: string;
    is_industry_recognized: boolean;
  }>;
  resumes: Array<{
    id: number;
    original_filename: string;
    file_size_bytes: number;
    mime_type: string;
    extracted_text: string;
    extraction_method: string;
    ocr_used: boolean;
    page_count: number;
    is_primary: boolean;
    uploaded_at: string;
    download_url: string;
    preview_url: string;
  }>;
  screening_results: Array<{
    id: number;
    model_used: string;
    analysis_mode: string;
    total_score: number;
    diamond_score: number;
    jewellery_score: number;
    experience_points: number;
    skills_points: number;
    responsibilities_points: number;
    certifications_points: number;
    achievements_points: number;
    classification: string;
    confidence_score: number;
    evidence: string[];
    missing_information: string[];
    extracted_summary: string;
    prompt_injection_detected: boolean;
    prompt_injection_notes: string;
    reviewed_by_name?: string;
    override_reason: string;
    created_at: string;
  }>;
  notes: Array<{
    id: number;
    author_name: string;
    note: string;
    is_pinned: boolean;
    created_at: string;
  }>;
  interviews: Array<{
    id: number;
    stage: string;
    scheduled_at: string;
    mode: string;
    status: string;
    feedback: string;
    rating: number | null;
  }>;
  whatsapp_messages: Array<{
    id: number;
    wa_message_id: string;
    sender_phone: string;
    sender_name: string;
    caption: string;
    original_filename: string;
    processing_status: string;
    is_mock: boolean;
    received_at: string;
  }>;
  history?: Array<{
    timestamp: string;
    text: string;
    action: string;
  }>;
}

export interface DashboardData {
  kpis: {
    total_resumes_received: number;
    total_candidates_analyzed: number;
    diamond_industry_candidates: number;
    jewellery_industry_candidates: number;
    both_industries_candidates: number;
    diamond_knowledge_candidates: number;
    potential_candidates: number;
    non_relevant_candidates: number;
    shortlisted_candidates: number;
    pending_processing: number;
    average_ai_score?: number;
    hired_candidates?: number;
    interview_scheduled_candidates?: number;
    whatsapp_intake_count?: number;
    portal_intake_count?: number;
  };
  charts: {
    industry_distribution: Array<{ name: string; code: string; value: number }>;
    diamond_vs_jewellery: Array<{ segment: string; diamond: number; jewellery: number }>;
    experience_ranges: Array<{ range: string; count: number }>;
    skill_distribution: Array<{ skill_name: string; category: string; count: number }>;
    employer_distribution: Array<{ current_company: string; count: number }>;
    monthly_intake: Array<{ month: string; count: number }>;
    recruitment_pipeline: Array<{ stage: string; status: string; count: number }>;
  };
}

export interface SkillTaxonomyItem {
  id: number;
  name: string;
  category: "DIAMOND" | "JEWELLERY" | "BOTH" | "GENERAL";
  sub_category: string;
  aliases: string[];
  weight: number;
  is_certification: boolean;
  is_active: boolean;
  description: string;
}

export interface ScoringConfig {
  id: number;
  name: string;
  experience_weight: number;
  skills_weight: number;
  responsibilities_weight: number;
  certifications_weight: number;
  achievements_weight: number;
  openai_model: string;
  min_shortlist_score: number;
  total_weight: number;
}
