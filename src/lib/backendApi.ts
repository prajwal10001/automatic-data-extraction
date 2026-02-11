/**
 * Backend API Service
 * Connects to backend for document extraction
 */

export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:7777";

export interface ExtractionResult {
  success: boolean;
  data?: {
    document_metadata?: any;
    personal_information?: any;
    financial_information?: any;
    metadata?: any;
    personal_info?: any;
    financial_info?: any;
    key_value_pairs?: any;
    tables?: any[];
    custom_sections?: any[];
    raw_text?: string;
  };
  error?: string;
}

/**
 * Call backend /api/extract endpoint directly (bypasses LLM).
 * Sends the file as multipart upload — no base64, no token limits.
 */
export async function extractDocumentData(file: File): Promise<ExtractionResult> {
  try {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${BACKEND_URL}/api/extract`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Backend error ${response.status}: ${text}`);
    }

    const result = await response.json();
    console.log("Backend response:", result);
    return result;
  } catch (error) {
    console.error("Extraction error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Chat response from /api/chat
 */
export interface ChatApiResponse {
  text: string;
  table?: { headers: string[]; rows: string[][] } | null;
  summary?: string | null;
  session_id: string;
}

/**
 * Call the multi-agent /api/chat endpoint.
 * Sends a message and optional file, returns synthesized text + table + summary.
 */
export async function chatWithBackend(
  message: string,
  file?: File,
  sessionId?: string,
): Promise<ChatApiResponse> {
  const formData = new FormData();
  formData.append("message", message);
  formData.append("session_id", sessionId || "");
  if (file) {
    formData.append("file", file);
  }

  const response = await fetch(`${BACKEND_URL}/api/chat`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Backend error ${response.status}: ${text}`);
  }

  return response.json();
}

/**
 * Test backend connection
 */
export async function testBackendConnection(): Promise<boolean> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/extract`, {
      method: "OPTIONS",
    });
    // Also accept CORS preflight (204) or method-not-allowed (405) as "reachable"
    return response.status < 500;
  } catch {
    // Fallback: try the AgentOS health route
    try {
      const response = await fetch(`${BACKEND_URL}/agents`, { method: "GET" });
      return response.ok;
    } catch {
      return false;
    }
  }
}
