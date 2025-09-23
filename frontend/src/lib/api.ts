import type {
  AnswerResponse,
  ApproveResponse,
  PaperDetail,
  PaperSummary,
  UploadResponse,
} from "@/types/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api";

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export async function listPapers(): Promise<PaperSummary[]> {
  const response = await fetch(`${API_BASE_URL}/papers`);
  return handleResponse<PaperSummary[]>(response);
}

export async function getPaper(paperId: string): Promise<PaperDetail> {
  const response = await fetch(`${API_BASE_URL}/papers/${paperId}`);
  return handleResponse<PaperDetail>(response);
}

export async function uploadPaper(formData: FormData): Promise<UploadResponse> {
  const response = await fetch(`${API_BASE_URL}/papers`, {
    method: "POST",
    body: formData,
  });
  return handleResponse<UploadResponse>(response);
}

export async function generateAnswer(paperId: string, questionId: string): Promise<AnswerResponse> {
  const response = await fetch(`${API_BASE_URL}/papers/${paperId}/questions/${questionId}/answer`, {
    method: "POST",
  });
  return handleResponse<AnswerResponse>(response);
}

export async function toggleApproval(paperId: string, questionId: string): Promise<ApproveResponse> {
  const response = await fetch(`${API_BASE_URL}/papers/${paperId}/questions/${questionId}/approve`, {
    method: "POST",
  });
  return handleResponse<ApproveResponse>(response);
}
