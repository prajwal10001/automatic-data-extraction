import { useState, useRef, type FormEvent } from "react";
import { Paperclip, Send, X, FileText, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ACCEPTED_FILE_TYPES, getFileKind } from "@/lib/fileSupport";

interface ChatInputProps {
  onSend: (text: string, file?: File) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !file) return;
    onSend(text.trim(), file ?? undefined);
    setText("");
    setFile(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
    e.target.value = "";
  };

  const fileKind = file ? getFileKind(file) : null;
  const isImage = fileKind === "image";

  return (
    <form onSubmit={handleSubmit} className="border-t border-border bg-card/80 backdrop-blur-sm p-3 md:p-4">
      {file && (
        <div className="flex items-center gap-2 mb-2.5 px-1">
          <div className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-foreground shadow-sm">
            {isImage ? <ImageIcon className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
            <span className="truncate max-w-[200px]">{file.name}</span>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="text-muted-foreground hover:text-destructive transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_FILE_TYPES}
          className="hidden"
          onChange={handleFileChange}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 h-10 w-10 text-muted-foreground hover:text-primary hover:bg-accent transition-colors"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
        >
          <Paperclip className="h-5 w-5" />
        </Button>
        <div className="flex-1 relative">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Describe what data to extract…"
            rows={1}
            disabled={disabled}
            className="w-full resize-none rounded-xl border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50 min-h-[42px] max-h-[120px] transition-all shadow-sm"
            style={{ height: "auto", overflow: "hidden" }}
            onInput={(e) => {
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = Math.min(el.scrollHeight, 120) + "px";
              el.style.overflow = el.scrollHeight > 120 ? "auto" : "hidden";
            }}
          />
        </div>
        <Button
          type="submit"
          size="icon"
          className="shrink-0 h-10 w-10 shadow-sm"
          disabled={disabled || (!text.trim() && !file)}
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}
