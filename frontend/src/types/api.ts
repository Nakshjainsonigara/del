export type PaperStatus = "processing" | "ready" | "error";

export interface PaperSummary {
  id: string;
  title?: string | null;
  subject?: string | null;
  grade?: string | null;
  year?: string | null;
  status: PaperStatus;
  question_count: number;
}

export interface DiagramArtifact {
  description?: string | null;
  python_code?: string | null;
  image_base64?: string | null;
}

export interface QuestionPart {
  label: string;
  prompt_latex: string;
  marks?: number | null;
  diagram?: DiagramArtifact | null;
}

export interface QuestionResponse {
  id: string;
  question_number: string;
  prompt_latex: string;
  marks?: number | null;
  diagram?: DiagramArtifact | null;
  answer_latex?: string | null;
  answer_explanation?: string | null;
  answer_status: string;
  approved: boolean;
  sub_questions: QuestionPart[];
}

export interface MarkingStep {
  label: string;
  description: string;
  marks?: number | null;
  guidance?: string | null;
}

export interface MarkingScheme {
  question_number: string;
  total_marks?: number | null;
  steps: MarkingStep[];
  examiner_notes?: string | null;
}

export interface PaperMetadata {
  title?: string | null;
  subject?: string | null;
  grade?: string | null;
  year?: string | null;
  source_filename?: string | null;
}

export interface PaperDetail {
  id: string;
  metadata: PaperMetadata;
  status: PaperStatus;
  questions: QuestionResponse[];
  marking_schemes: MarkingScheme[];
}

export interface UploadResponse {
  paper: PaperDetail;
}

export interface AnswerResponse {
  question: QuestionResponse;
  marking_scheme?: MarkingScheme | null;
}

export interface ApproveResponse {
  question: QuestionResponse;
}
