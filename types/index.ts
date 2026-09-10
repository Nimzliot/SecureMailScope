// =============================================================================
// SecureMailScope — Shared TypeScript Types
// =============================================================================

export type CheckStatus = 'PASS' | 'WARNING' | 'FAIL' | 'MISSING' | 'INCONCLUSIVE';
export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
export type RiskLevel = 'CRITICAL' | 'POOR' | 'MODERATE' | 'GOOD' | 'EXCELLENT';
export type AssessmentStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface CheckResult {
  status: CheckStatus;
  score: number;
  maxScore: number;
  details: string;
  technicalDetails: string;
  recommendation: string;
  rawRecord?: string;
}

export interface DkimCheckResult extends CheckResult {
  selector?: string;
  keyType?: string;
  keyLength?: number;
}

export interface AssessmentChecks {
  spf: CheckResult;
  dkim: DkimCheckResult;
  dmarc: CheckResult;
  tls: CheckResult;
  mtaSts: CheckResult;
  tlsRpt: CheckResult;
  dnssec: CheckResult;
}

export interface Finding {
  id?: string;
  assessment_id?: string;
  severity: Severity;
  category: string;
  title: string;
  description: string;
  technicalDetails: string;
  risk: string;
  recommendation: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  created_at?: string;
}

export interface AssessmentResult {
  domain: string;
  score: number;
  riskLevel: RiskLevel;
  checks: AssessmentChecks;
  findings: Finding[];
  completedAt: string;
  demoMode?: boolean;
}

// Supabase DB row types
export interface ProfileRow {
  id: string;
  user_id: string;
  name: string;
  email: string;
  organization?: string;
  created_at: string;
}

export interface DomainRow {
  id: string;
  user_id: string;
  domain: string;
  created_at: string;
}

export interface AssessmentRow {
  id: string;
  domain_id: string;
  domain?: string; // joined
  overall_score: number;
  risk_level: RiskLevel;
  status: AssessmentStatus;
  demo_mode: boolean;
  created_at: string;
  completed_at?: string;
}

export interface AssessmentCheckRow {
  id: string;
  assessment_id: string;
  check_type: string;
  status: CheckStatus;
  score: number;
  max_score: number;
  details: string;
  technical_details: string;
  recommendation: string;
  raw_result?: string;
  created_at: string;
}

export interface FindingRow {
  id: string;
  assessment_id: string;
  severity: Severity;
  category: string;
  title: string;
  description: string;
  technical_details: string;
  risk: string;
  recommendation: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  created_at: string;
}

export interface AiReportRow {
  id: string;
  assessment_id: string;
  summary: string;
  risk_analysis: string;
  recommendations: string;
  created_at: string;
}

// API Request/Response types
export interface AssessmentRequest {
  domain: string;
  dkimSelector?: string;
  demoMode?: boolean;
}

export interface AiAdvisorRequest {
  assessmentId: string;
  question: string;
}

export interface AiAdvisorResponse {
  answer: string;
  assessmentId: string;
}

// Chart data types
export interface ScoreTrendPoint {
  date: string;
  score: number;
  domain: string;
}

export interface FindingSeverityCount {
  severity: Severity;
  count: number;
  color: string;
}

export interface CheckScorePoint {
  check: string;
  score: number;
  maxScore: number;
  status: CheckStatus;
}
