import { useState, useCallback } from "react";
import { ChatSession, ChatMessage, ExtractedData } from "@/types/chat";

const generateId = () => Math.random().toString(36).substring(2, 10);

const MOCK_EXTRACTIONS: Record<string, ExtractedData> = {
  invoice: {
    headers: ["Item", "Qty", "Unit Price", "Total"],
    rows: [
      ["Web Development Services", "40", "$150.00", "$6,000.00"],
      ["UI/UX Design", "20", "$120.00", "$2,400.00"],
      ["Server Hosting (Monthly)", "1", "$89.99", "$89.99"],
      ["SSL Certificate", "1", "$49.00", "$49.00"],
      ["Domain Registration", "1", "$12.99", "$12.99"],
    ],
  },
  default: {
    headers: ["Field", "Value", "Confidence"],
    rows: [
      ["Name", "John Smith", "98%"],
      ["Date", "2026-02-07", "95%"],
      ["Amount", "$8,551.98", "97%"],
      ["Reference", "INV-2026-0142", "99%"],
      ["Status", "Paid", "92%"],
    ],
  },
};

function getMockData(prompt: string): ExtractedData {
  const lower = prompt.toLowerCase();
  if (lower.includes("invoice") || lower.includes("line item") || lower.includes("qty") || lower.includes("price")) {
    return MOCK_EXTRACTIONS.invoice;
  }
  return MOCK_EXTRACTIONS.default;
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
      const fileType = file?.type === "application/pdf" ? "pdf" as const : "image" as const;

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
        text: "Extracting data…",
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

      // Simulate extraction delay
      await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1000));

      const extractedData = getMockData(text);

      const assistantMsg: ChatMessage = {
        id: loadingMsg.id,
        role: "assistant",
        text: "Here's the extracted data. You can edit any cell and download as CSV.",
        extractedData,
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
