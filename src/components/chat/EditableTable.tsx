import { useState, useCallback } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { ExtractedData } from "@/types/chat";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface EditableTableProps {
  data: ExtractedData;
  onUpdate: (data: ExtractedData) => void;
}

export function EditableTable({ data, onUpdate }: EditableTableProps) {
  const [editingCell, setEditingCell] = useState<{ row: number; col: number } | null>(null);

  const handleCellChange = useCallback(
    (rowIdx: number, colIdx: number, value: string) => {
      const newRows = data.rows.map((row, ri) =>
        ri === rowIdx ? row.map((cell, ci) => (ci === colIdx ? value : cell)) : [...row]
      );
      onUpdate({ ...data, rows: newRows });
    },
    [data, onUpdate]
  );

  const handleHeaderChange = useCallback(
    (colIdx: number, value: string) => {
      const newHeaders = data.headers.map((h, i) => (i === colIdx ? value : h));
      onUpdate({ ...data, headers: newHeaders });
    },
    [data, onUpdate]
  );

  const addRow = () => {
    const newRow = data.headers.map(() => "");
    onUpdate({ ...data, rows: [...data.rows, newRow] });
  };

  const removeRow = (idx: number) => {
    onUpdate({ ...data, rows: data.rows.filter((_, i) => i !== idx) });
  };

  const addColumn = () => {
    onUpdate({
      headers: [...data.headers, `Column ${data.headers.length + 1}`],
      rows: data.rows.map((row) => [...row, ""]),
    });
  };

  const removeColumn = (colIdx: number) => {
    onUpdate({
      headers: data.headers.filter((_, i) => i !== colIdx),
      rows: data.rows.map((row) => row.filter((_, i) => i !== colIdx)),
    });
  };

  const downloadCSV = () => {
    const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const csvContent = [
      data.headers.map(escape).join(","),
      ...data.rows.map((row) => row.map(escape).join(",")),
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "extracted-data.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                {data.headers.map((header, i) => (
                  <TableHead key={i} className="relative group min-w-[100px]">
                    <input
                      className="w-full bg-transparent font-semibold text-xs outline-none text-foreground"
                      value={header}
                      onChange={(e) => handleHeaderChange(i, e.target.value)}
                    />
                    {data.headers.length > 1 && (
                      <button
                        onClick={() => removeColumn(i)}
                        className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 bg-destructive text-destructive-foreground rounded-full p-0.5 transition-opacity"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </TableHead>
                ))}
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((row, ri) => (
                <TableRow key={ri} className="group/row">
                  {row.map((cell, ci) => (
                    <TableCell
                      key={ci}
                      className="p-0 cursor-text"
                      onClick={() => setEditingCell({ row: ri, col: ci })}
                    >
                      <input
                        className="w-full px-3 py-2 bg-transparent text-sm outline-none text-foreground focus:bg-accent/50 transition-colors"
                        value={cell}
                        onChange={(e) => handleCellChange(ri, ci, e.target.value)}
                        onFocus={() => setEditingCell({ row: ri, col: ci })}
                        onBlur={() => setEditingCell(null)}
                      />
                    </TableCell>
                  ))}
                  <TableCell className="p-1 w-8">
                    <button
                      onClick={() => removeRow(ri)}
                      className="opacity-0 group-hover/row:opacity-100 text-muted-foreground hover:text-destructive transition-opacity p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={addRow} className="gap-1 text-xs">
          <Plus className="h-3 w-3" /> Row
        </Button>
        <Button variant="outline" size="sm" onClick={addColumn} className="gap-1 text-xs">
          <Plus className="h-3 w-3" /> Column
        </Button>
        <div className="flex-1" />
        <Button size="sm" onClick={downloadCSV} className="gap-1.5">
          <Download className="h-3.5 w-3.5" /> Download CSV
        </Button>
      </div>
    </div>
  );
}
