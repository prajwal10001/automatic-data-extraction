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
        <div className="text-center max-w-md space-y-4">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <FileText className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-xl font-semibold text-foreground">Extract Data from Documents</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Upload a PDF or image and describe the data you want to extract. The extracted data will appear as an editable table you can download as CSV.
          </p>
          <div className="grid gap-2 text-xs text-muted-foreground">
            <div className="rounded-lg border border-border p-3 text-left">
              <span className="font-medium text-foreground">Try:</span> "Extract all invoice line items with columns: Item, Quantity, Price"
            </div>
            <div className="rounded-lg border border-border p-3 text-left">
              <span className="font-medium text-foreground">Try:</span> "Extract name, date, and amount from this receipt"
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={cn(
            "flex gap-3 max-w-3xl",
            msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
          )}
        >
          <div
            className={cn(
              "shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
              msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            )}
          >
            {msg.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
          </div>
          <div
            className={cn(
              "rounded-2xl px-4 py-3 max-w-[85%] space-y-3",
              msg.role === "user"
                ? "bg-primary text-primary-foreground rounded-tr-md"
                : "bg-muted text-foreground rounded-tl-md"
            )}
          >
            {msg.fileName && (
              <div
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs",
                  msg.role === "user"
                    ? "bg-primary-foreground/15"
                    : "bg-background border border-border"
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
                className="rounded-lg max-h-48 object-cover"
              />
            )}
            <p className="text-sm leading-relaxed">{msg.text}</p>
            {msg.isLoading && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <div className="animate-spin h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full" />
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
