import { useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatMessages } from "@/components/chat/ChatMessages";
import { ChatInput } from "@/components/chat/ChatInput";
import { useChatSessions } from "@/hooks/use-chat-sessions";
import { FileText } from "lucide-react";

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
    await sendMessage(text, file);
    setIsSending(false);
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <ChatSidebar
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={setActiveSessionId}
          onNewChat={createSession}
          onDeleteSession={deleteSession}
        />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-12 flex items-center gap-3 border-b border-border px-3 bg-background shrink-0">
            <SidebarTrigger />
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              <span className="font-medium text-sm text-foreground">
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
