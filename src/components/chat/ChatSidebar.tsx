import { Plus, MessageSquare, Trash2, FileText, Sparkles } from "lucide-react";
import { ChatSession } from "@/types/chat";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuAction,
} from "@/components/ui/sidebar";

interface ChatSidebarProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
}

export function ChatSidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
}: ChatSidebarProps) {
  const formatDate = (date: Date) =>
    new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <Sidebar collapsible="offcanvas" className="border-r border-border">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2.5 px-1">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <span className="font-bold text-sm text-foreground tracking-tight">DocExtract</span>
            <p className="text-[10px] text-muted-foreground">AI Document Parser</p>
          </div>
        </div>
        <Button onClick={onNewChat} className="w-full mt-3 gap-2 shadow-sm" size="sm">
          <Plus className="h-4 w-4" />
          New Extraction
        </Button>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-wider font-semibold">History</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {sessions.length === 0 && (
                <p className="px-3 py-8 text-xs text-muted-foreground text-center leading-relaxed">
                  No extractions yet.<br />Upload a document to get started.
                </p>
              )}
              {sessions.map((session) => (
                <SidebarMenuItem key={session.id}>
                  <SidebarMenuButton
                    isActive={session.id === activeSessionId}
                    onClick={() => onSelectSession(session.id)}
                    className="flex-col items-start gap-0.5 h-auto py-2.5 px-3"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium truncate w-full">
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                      <span className="truncate">{session.title}</span>
                    </span>
                    <span className="text-[10px] text-muted-foreground pl-[22px]">
                      {formatDate(session.updatedAt)}
                    </span>
                  </SidebarMenuButton>
                  <SidebarMenuAction
                    showOnHover
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(session.id);
                    }}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </SidebarMenuAction>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
