export interface ExtractedData {
  headers: string[];
  rows: string[][];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  fileName?: string;
  fileType?: "pdf" | "image";
  fileUrl?: string;
  extractedData?: ExtractedData;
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
