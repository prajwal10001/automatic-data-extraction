import { useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatMessages } from "@/components/chat/ChatMessages";
import { ChatInput } from "@/components/chat/ChatInput";
import { useChatSessions } from "@/hooks/use-chat-sessions";
import { Sparkles } from "lucide-react";

const Index = () => {
  const {
    sessions,
    activeSession,
    activeSessionId,
    setActiveSessionId,
    createSession,
    deleteSession,
    sendMessage,
    updateExtractedData,
  } = useChatSessions();

  const [isSending, setIsSending] = useState(false);

  const handleSend = async (text: string, file?: File) => {
    setIsSending(true);
    try {
      await sendMessage(text, file);
    } catch (err) {
      console.error("sendMessage failed:", err);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <ChatSidebar
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={setActiveSessionId}
          onNewChat={createSession}
          onDeleteSession={deleteSession}
        />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center gap-3 border-b border-border px-4 bg-card/80 backdrop-blur-sm shrink-0 shadow-sm">
            <SidebarTrigger />
            <div className="h-5 w-px bg-border" />
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="font-semibold text-sm text-foreground tracking-tight">
                {activeSession?.title ?? "DocExtract"}
              </span>
            </div>
          </header>
          <ChatMessages
            messages={activeSession?.messages ?? []}
            onUpdateData={updateExtractedData}
          />
          <ChatInput onSend={handleSend} disabled={isSending} />
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Index;
