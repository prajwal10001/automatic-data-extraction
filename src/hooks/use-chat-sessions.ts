import { useState, useCallback } from "react";
import { ChatSession, ChatMessage, ExtractedData } from "@/types/chat";
import { BACKEND_URL, extractDocumentData, testBackendConnection, chatWithBackend, type ExtractionResult, type ChatApiResponse } from "@/lib/backendApi";
import { getFileKind } from "@/lib/fileSupport";

const generateId = () => Math.random().toString(36).substring(2, 10);

/**
 * Convert backend extraction result to table format
 */
function convertExtractionToTable(result: ExtractionResult): ExtractedData {
  if (!result.success || !result.data) {
    return {
      headers: ["Error"],
      rows: [[result.error || "Extraction failed"]],
    };
  }

  const data = result.data;
  const allRows: string[][] = [];
  const addRow = (category: string, field: string, value: string) => {
    allRows.push([category, field, value]);
  };

  // Add document metadata
  const metadata = data.document_metadata ?? data.metadata;
  if (metadata) {
    Object.entries(metadata).forEach(([key, value]) => {
      addRow("Document Metadata", key, String(value));
    });
  }

  // Add personal information
  const personal = data.personal_information ?? data.personal_info;
  if (personal) {
    Object.entries(personal).forEach(([key, value]) => {
      addRow("Personal Info", key, String(value));
    });
  }

  // Add financial information
  const financial = data.financial_information ?? data.financial_info;
  if (financial) {
    Object.entries(financial).forEach(([key, value]) => {
      addRow("Financial Info", key, String(value));
    });
  }

  // Add key-value pairs
  if (data.key_value_pairs) {
    Object.entries(data.key_value_pairs).forEach(([key, value]) => {
      addRow("Form Field", key, String(value));
    });
  }

  // Add tables if present
  if (data.tables && data.tables.length > 0) {
    data.tables.forEach((table: any, idx: number) => {
      const tableLabel = `Table ${idx + 1}`;
      if (Array.isArray(table)) {
        table.forEach((row: any, ri: number) => {
          if (Array.isArray(row)) {
            addRow(tableLabel, `Row ${ri + 1}`, row.map(String).join(" | "));
          }
        });
        return;
      }
      const headers = Array.isArray(table?.headers) ? table.headers.map(String) : [];
      const rows = Array.isArray(table?.rows) ? table.rows : [];
      if (headers.length > 0) {
        addRow(tableLabel, "Headers", headers.join(" | "));
      }
      rows.forEach((row: any, ri: number) => {
        if (Array.isArray(row)) {
          addRow(tableLabel, `Row ${ri + 1}`, row.map(String).join(" | "));
        }
      });
    });
  }

  // Add custom sections if present
  if (data.custom_sections && Array.isArray(data.custom_sections)) {
    data.custom_sections.forEach((section: any, idx: number) => {
      const title = section?.title ? String(section.title) : `Section ${idx + 1}`;
      const content = section?.content ? String(section.content) : "";
      if (content) {
        addRow("Section", title, content);
      }
    });
  }

  // Add raw text if present
  if (data.raw_text) {
    addRow("Raw Text", "Content", String(data.raw_text));
  }

  return {
    headers: ["Category", "Field", "Value"],
    rows: allRows.length > 0 ? allRows : [["No data", "No data extracted", ""]],
  };
}

function generateTitle(fileName?: string, prompt?: string): string {
  const date = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (fileName) {
    const name = fileName.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
    return `${name} – ${date}`;
  }
  if (prompt && prompt.length > 30) return `${prompt.slice(0, 28)}… – ${date}`;
  if (prompt) return `${prompt} – ${date}`;
  return `Extraction – ${date}`;
}

export function useChatSessions() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  const createSession = useCallback(() => {
    const id = generateId();
    const session: ChatSession = {
      id,
      title: "New Extraction",
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(id);
    return id;
  }, []);

  const deleteSession = useCallback(
    (id: string) => {
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) {
        setActiveSessionId(null);
      }
    },
    [activeSessionId]
  );

  const sendMessage = useCallback(
    async (text: string, file?: File) => {
      let sessionId = activeSessionId;
      if (!sessionId) {
        sessionId = generateId();
        const session: ChatSession = {
          id: sessionId,
          title: generateTitle(file?.name, text),
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        setSessions((prev) => [session, ...prev]);
        setActiveSessionId(sessionId);
      }

      const fileUrl = file ? URL.createObjectURL(file) : undefined;
      const fileType = file ? getFileKind(file) : undefined;

      const userMsg: ChatMessage = {
        id: generateId(),
        role: "user",
        text,
        fileName: file?.name,
        fileType: file ? fileType : undefined,
        fileUrl,
        timestamp: new Date(),
      };

      const loadingMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        text: file ? "Extracting and analyzing document…" : "Thinking…",
        isLoading: true,
        timestamp: new Date(),
      };

      const capturedSessionId = sessionId;

      setSessions((prev) =>
        prev.map((s) =>
          s.id === capturedSessionId
            ? {
                ...s,
                title: s.messages.length === 0 ? generateTitle(file?.name, text) : s.title,
                messages: [...s.messages, userMsg, loadingMsg],
                updatedAt: new Date(),
              }
            : s
        )
      );

      // Call backend /api/chat for extraction + LLM synthesis
      let extractedData: ExtractedData | undefined;
      let responseText: string;
      let summary: string | undefined;
      try {
        const backendOk = await testBackendConnection();
        if (!backendOk) {
          extractedData = {
            headers: ["Error"],
            rows: [[
              `Backend is not reachable at ${BACKEND_URL}. Start it with: cd backend && python app.py`,
            ]],
          };
          responseText = "Backend is not reachable. Start the backend and try again.";
        } else {
          try {
            const chatResponse: ChatApiResponse = await chatWithBackend(
              text,
              file,
              capturedSessionId,
            );
            responseText = chatResponse.text;
            summary = chatResponse.summary || undefined;
            if (chatResponse.table && chatResponse.table.headers && chatResponse.table.rows) {
              extractedData = chatResponse.table;
            }
          } catch (error) {
            // Fallback: if /api/chat fails and there's a file, try raw extraction
            if (file) {
              try {
                const result = await extractDocumentData(file);
                extractedData = convertExtractionToTable(result);
                responseText = result.success
                  ? "Document extracted successfully! (LLM synthesis unavailable — showing raw data)"
                  : `Extraction failed: ${result.error}`;
              } catch (fallbackError) {
                extractedData = {
                  headers: ["Error"],
                  rows: [[fallbackError instanceof Error ? fallbackError.message : "Unknown error"]],
                };
                responseText = "Failed to extract document.";
              }
            } else {
              responseText = error instanceof Error ? error.message : "Failed to get response from backend.";
            }
          }
        }
      } catch (err) {
        console.error("Unexpected error in sendMessage:", err);
        responseText = "An unexpected error occurred. Check the browser console for details.";
      }

      const assistantMsg: ChatMessage = {
        id: loadingMsg.id,
        role: "assistant",
        text: responseText,
        extractedData,
        summary,
        timestamp: new Date(),
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === capturedSessionId
            ? {
                ...s,
                messages: s.messages.map((m) => (m.id === loadingMsg.id ? assistantMsg : m)),
                updatedAt: new Date(),
              }
            : s
        )
      );
    },
    [activeSessionId]
  );

  const updateExtractedData = useCallback(
    (messageId: string, data: ExtractedData) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === messageId ? { ...m, extractedData: data } : m
                ),
              }
            : s
        )
      );
    },
    [activeSessionId]
  );

  return {
    sessions,
    activeSession,
    activeSessionId,
    setActiveSessionId,
    createSession,
    deleteSession,
    sendMessage,
    updateExtractedData,
  };
}
