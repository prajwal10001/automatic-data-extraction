export interface ExtractedData {
  headers: string[];
  rows: string[][];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  fileName?: string;
  fileType?: "pdf" | "image" | "psd" | "csv" | "xlsx";
  fileUrl?: string;
  extractedData?: ExtractedData;
  summary?: string;
  isLoading?: boolean;
  timestamp: Date;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}
