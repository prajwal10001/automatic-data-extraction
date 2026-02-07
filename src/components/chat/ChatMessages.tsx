import { useEffect, useRef } from "react";
import { FileText, ImageIcon, Bot, User } from "lucide-react";
import { ChatMessage, ExtractedData } from "@/types/chat";
import { EditableTable } from "./EditableTable";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface ChatMessagesProps {
  messages: ChatMessage[];
  onUpdateData: (messageId: string, data: ExtractedData) => void;
}

export function ChatMessages({ messages, onUpdateData }: ChatMessagesProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-lg space-y-6">
          <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-accent flex items-center justify-center shadow-sm">
            <FileText className="h-10 w-10 text-primary" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground tracking-tight">Extract Data from Documents</h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
              Upload a PDF or image and describe what data to extract. Results appear as an editable table you can export as CSV.
            </p>
          </div>
          <div className="grid gap-3 text-sm max-w-sm mx-auto">
            <div className="rounded-xl border border-border bg-card p-4 text-left hover:border-primary/30 transition-colors cursor-default shadow-sm">
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">Example</span>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">"Extract all invoice line items with columns: Item, Quantity, Price"</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 text-left hover:border-primary/30 transition-colors cursor-default shadow-sm">
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">Example</span>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">"Extract name, date, and amount from this receipt"</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={cn(
            "flex gap-3 max-w-3xl animate-in fade-in slide-in-from-bottom-2 duration-300",
            msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
          )}
        >
          <div
            className={cn(
              "shrink-0 w-8 h-8 rounded-lg flex items-center justify-center shadow-sm",
              msg.role === "user"
                ? "bg-primary text-primary-foreground"
                : "bg-gradient-to-br from-accent to-muted text-accent-foreground"
            )}
          >
            {msg.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
          </div>
          <div
            className={cn(
              "rounded-2xl px-4 py-3 max-w-[85%] space-y-3 shadow-sm",
              msg.role === "user"
                ? "bg-primary text-primary-foreground rounded-tr-sm"
                : "bg-card border border-border text-foreground rounded-tl-sm"
            )}
          >
            {msg.fileName && (
              <div
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium",
                  msg.role === "user"
                    ? "bg-primary-foreground/15"
                    : "bg-accent text-accent-foreground"
                )}
              >
                {msg.fileType === "pdf" ? (
                  <FileText className="h-3.5 w-3.5" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                <span className="truncate max-w-[200px]">{msg.fileName}</span>
              </div>
            )}
            {msg.fileUrl && msg.fileType === "image" && (
              <img
                src={msg.fileUrl}
                alt="Uploaded"
                className="rounded-lg max-h-48 object-cover shadow-sm"
              />
            )}
            <p className="text-sm leading-relaxed">{msg.text}</p>
            {msg.isLoading && (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <div className="animate-spin h-3.5 w-3.5 border-2 border-primary border-t-transparent rounded-full" />
                  Extracting data…
                </div>
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            )}
            {msg.extractedData && (
              <EditableTable
                data={msg.extractedData}
                onUpdate={(data) => onUpdateData(msg.id, data)}
              />
            )}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
