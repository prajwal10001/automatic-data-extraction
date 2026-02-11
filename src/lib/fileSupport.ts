export type SupportedFileKind = "pdf" | "image" | "psd" | "csv" | "xlsx";

export const ACCEPTED_FILE_TYPES = ".pdf,.png,.jpg,.jpeg,.webp,.psd,.csv,.xlsx";

const PSD_MIME_TYPES = new Set([
  "image/vnd.adobe.photoshop",
  "image/psd",
  "application/psd",
  "application/x-photoshop",
]);

export function getFileKind(file: File): SupportedFileKind {
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (file.type === "text/csv" || file.type === "application/csv" || file.type === "application/vnd.ms-excel" || name.endsWith(".csv")) {
    return "csv";
  }
  if (
    file.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    name.endsWith(".xlsx")
  ) {
    return "xlsx";
  }
  if (PSD_MIME_TYPES.has(file.type) || name.endsWith(".psd")) return "psd";
  return "image";
}
