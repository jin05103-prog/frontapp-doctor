export type RiskKind = "MATERNAL" | "PRETERM";

export interface FeatureSpec {
  key: string;
  label: string;
  unit: string;
  groups: RiskKind[];
  enabled: boolean;
  source: "visit" | "baseline" | "legacy";
  supported_versions: string[];
  minimum: number;
  maximum: number;
  step: number;
  note?: string | null;
  input_hidden?: boolean;
}

export interface FeatureSchemaDTO {
  version: string;
  provisional: boolean;
  features: FeatureSpec[];
}

export type ExamBaselineSource = "MATERNAL_REGISTRATION" | "CLINICIAN_BASELINE";

export interface ExamBaselineDTO {
  values: Record<string, number>;
  value_sources: Partial<Record<string, ExamBaselineSource>>;
  pregnancy_history: {
    previous_births?: number;
    previous_preterm_births?: number;
    previous_miscarriages?: number;
  };
}

export interface DoctorRecordCreateDTO {
  submission_key: string;
  visit_date: string;
  title: string;
  notes: string;
  test_results: string;
  private_memo?: string;
  feature_schema_version: string;
  features: Record<string, number | null>;
  next_appointment?: {
    scheduled_at: string;
    title: string;
    memo: string;
  } | null;
}

export interface FeatureContributionDTO {
  key: string;
  value: number;
  direction: "increase" | "decrease";
}

export interface ScoreContributionDTO {
  key: string;
  label?: string;
  unit?: string;
  value: number;
  score_impact_points: number;
}

export interface RiskPredictionDTO {
  id: number | null;
  record_version: number | null;
  feature_schema_version: string | null;
  created_at: string | null;
  risk_kind: RiskKind;
  status: "NOT_CONFIGURED" | "PENDING" | "SUCCEEDED" | "FAILED" | "INSUFFICIENT_DATA";
  model_version: string | null;
  output_kind: "PROBABILITY" | "RISK_INDEX" | null;
  output_definition: string | null;
  probability: number | null;
  score_0_100: number | null;
  predicted_at: string | null;
  predicted_delivery_date?: string | null;
  result: {
    risk_level?: 0 | 1 | 2;
    class_scores?: number[];
    predicted_delivery_weeks?: number;
    model_score_0_100?: number;
    out_of_range?: { key: string; label: string; value: number; min: number; max: number }[];
    applied_rules?: { description: string; min_risk_level: 0 | 1 | 2 }[];
    missing?: string[];
    reason?: string | null;
  } | null;
  explanation: {
    items?: FeatureContributionDTO[];
    score_contributions?: ScoreContributionDTO[];
  } | null;
}

export type ReviewItem = "verify_inputs" | "review_context" | "plan_follow_up";
export interface RiskReviewDTO {
  risk_kind: RiskKind;
  record_version: number;
  note_text: string;
  checked_items: ReviewItem[];
  version: number;
  updated_at: string | null;
}

export interface DoctorRecordDTO {
  id: number;
  record_version: number;
  updated_at: string | null;
  pregnancy_id: number;
  title: string;
  visited_at: string;
  notes: string;
  test_results: string;
  private_memo?: string;
  feature_schema_version: string;
  feature_values: Record<string, number | null>;
  predictions: RiskPredictionDTO[];
  reviews: RiskReviewDTO[];
}

export interface DoctorRecordCorrectionDTO extends Omit<
  DoctorRecordCreateDTO,
  "next_appointment"
> {
  expected_record_version: number;
  correction_reason: string;
}
export interface RecordRevision {
  id: number;
  record_version: number;
  reason: string;
  created_at: string;
  snapshot: {
    title: string;
    visited_at: string;
    notes: string | null;
    test_results: string | null;
    private_memo?: string | null;
    feature_schema_version: string;
    feature_values: Record<string, number | null>;
    fetus_id: number | null;
    confirmed_due_date: string | null;
    ehg: string | null;
    original_created_at: string;
  };
  changes: {
    field: string;
    before: string | number | null;
    after: string | number | null;
    before_present: boolean;
    after_present: boolean;
  }[];
  predictions: RiskPredictionDTO[];
  reviews: RiskReviewDTO[];
}
export interface RecordHistory {
  current_version: number;
  page: number;
  page_size: number;
  total: number;
  revisions: RecordRevision[];
}
