"""
Azure Form Recognizer Service
Handles document analysis using Azure AI Document Intelligence
"""
import os
import base64
import csv
import zipfile
from io import BytesIO, StringIO
import time
from pathlib import Path
from typing import Optional, Dict, Any, List
from dotenv import load_dotenv
from azure.ai.formrecognizer import DocumentAnalysisClient
from azure.core.credentials import AzureKeyCredential
from PIL import Image
from openpyxl import load_workbook

from schemas import (
    ExtractedData, DocumentMetadata, PersonalInfo, FinancialInfo,
    TableData, DocumentSection, ExtractionResponse
)

load_dotenv()

CSV_MIME_TYPES = {
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
}

XLSX_MIME_TYPES = {
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


class AzureFormRecognizerService:
    """Service for extracting data from documents using Azure Form Recognizer"""
    
    def __init__(self):
        self.endpoint = os.getenv("AZURE_FORM_RECOGNIZER_ENDPOINT")
        self.api_key = os.getenv("AZURE_FORM_RECOGNIZER_KEY")
        
        if not self.endpoint or not self.api_key:
            raise ValueError("Azure Form Recognizer credentials not configured")
        
        self.client = DocumentAnalysisClient(
            endpoint=self.endpoint,
            credential=AzureKeyCredential(self.api_key)
        )
    
    def extract_from_url(
        self, 
        document_url: str, 
        model_id: str = "prebuilt-document",
        pages: str = "1"
    ) -> ExtractionResponse:
        """Extract data from a document URL"""
        start_time = time.time()
        
        try:
            poller = self.client.begin_analyze_document_from_url(
                model_id=model_id,
                document_url=document_url,
                pages=pages
            )
            result = poller.result()
            
            extracted_data = self._process_result(result)
            
            return ExtractionResponse(
                success=True,
                data=extracted_data,
                processing_time_seconds=time.time() - start_time
            )
            
        except Exception as e:
            return ExtractionResponse(
                success=False,
                error=str(e),
                processing_time_seconds=time.time() - start_time
            )
    
    def extract_from_bytes(
        self,
        document_bytes: bytes,
        model_id: str = "prebuilt-document",
        pages: str = "1",
        filename: Optional[str] = None,
        mime_type: Optional[str] = None,
    ) -> ExtractionResponse:
        """Extract data from document bytes"""
        start_time = time.time()
        
        try:
            file_kind = self._detect_file_kind(document_bytes, filename, mime_type)
            if file_kind == "csv":
                extracted_data = self._extract_from_csv(document_bytes)
                return ExtractionResponse(
                    success=True,
                    data=extracted_data,
                    processing_time_seconds=time.time() - start_time,
                )
            if file_kind == "xlsx":
                extracted_data = self._extract_from_xlsx(document_bytes)
                return ExtractionResponse(
                    success=True,
                    data=extracted_data,
                    processing_time_seconds=time.time() - start_time,
                )

            document_bytes = self._prepare_document_bytes(document_bytes)
            poller = self.client.begin_analyze_document(
                model_id=model_id,
                document=document_bytes,
                pages=pages
            )
            result = poller.result()
            
            extracted_data = self._process_result(result)
            
            return ExtractionResponse(
                success=True,
                data=extracted_data,
                processing_time_seconds=time.time() - start_time
            )
            
        except Exception as e:
            return ExtractionResponse(
                success=False,
                error=str(e),
                processing_time_seconds=time.time() - start_time
            )

    def _prepare_document_bytes(self, document_bytes: bytes) -> bytes:
        """Convert PSD files to PNG for OCR compatibility."""
        if len(document_bytes) < 4 or document_bytes[:4] != b"8BPS":
            return document_bytes

        try:
            with Image.open(BytesIO(document_bytes)) as img:
                if img.format != "PSD":
                    return document_bytes

                if img.mode in ("RGBA", "LA", "P"):
                    img = img.convert("RGBA")
                    background = Image.new("RGBA", img.size, (255, 255, 255, 255))
                    background.alpha_composite(img)
                    img = background.convert("RGB")
                else:
                    img = img.convert("RGB")

                output = BytesIO()
                img.save(output, format="PNG")
                return output.getvalue()
        except Exception as exc:
            raise ValueError(f"Failed to convert PSD to PNG: {exc}") from exc
    
    def extract_from_base64(
        self, 
        document_base64: str, 
        model_id: str = "prebuilt-document",
        pages: str = "1",
        filename: Optional[str] = None,
        mime_type: Optional[str] = None,
    ) -> ExtractionResponse:
        """Extract data from base64 encoded document"""
        try:
            document_bytes = base64.b64decode(document_base64)
            return self.extract_from_bytes(document_bytes, model_id, pages, filename, mime_type)
        except Exception as e:
            return ExtractionResponse(
                success=False,
                error=f"Failed to decode base64: {str(e)}",
                processing_time_seconds=0.0
            )
    
    def _process_result(self, result) -> ExtractedData:
        """Process Azure Form Recognizer result into ExtractedData"""
        
        # Extract key-value pairs
        key_value_pairs = {}
        if hasattr(result, 'key_value_pairs') and result.key_value_pairs:
            for kv in result.key_value_pairs:
                if kv.key and kv.value:
                    key = kv.key.content if hasattr(kv.key, 'content') else str(kv.key)
                    value = kv.value.content if hasattr(kv.value, 'content') else str(kv.value)
                    key_value_pairs[key] = value
        
        # Extract tables
        tables = []
        if hasattr(result, 'tables') and result.tables:
            for table in result.tables:
                table_data = self._extract_table(table)
                if table_data:
                    tables.append(table_data)
        
        # Extract raw text content
        raw_text = ""
        if hasattr(result, 'content'):
            raw_text = result.content
        
        # Extract document metadata
        metadata = self._extract_metadata(key_value_pairs, raw_text)
        
        # Extract personal info if present
        personal_info = self._extract_personal_info(key_value_pairs)
        
        # Extract financial info if present
        financial_info = self._extract_financial_info(key_value_pairs)
        
        # Extract custom sections from paragraphs
        custom_sections = []
        if hasattr(result, 'paragraphs') and result.paragraphs:
            custom_sections = self._extract_sections(result.paragraphs)
        
        # Calculate confidence score
        confidence_score = 0.0
        if hasattr(result, 'pages') and result.pages:
            confidences = []
            for page in result.pages:
                if hasattr(page, 'words'):
                    for word in page.words:
                        if hasattr(word, 'confidence'):
                            confidences.append(word.confidence)
            if confidences:
                confidence_score = sum(confidences) / len(confidences)
        
        page_count = len(result.pages) if hasattr(result, 'pages') and result.pages else 1
        
        return ExtractedData(
            metadata=metadata,
            personal_info=personal_info if any(vars(personal_info).values()) else None,
            financial_info=financial_info if any(vars(financial_info).values()) else None,
            key_value_pairs=key_value_pairs,
            tables=tables,
            raw_text=raw_text,
            custom_sections=custom_sections,
            page_count=page_count,
            confidence_score=confidence_score
        )

    def _detect_file_kind(
        self,
        document_bytes: bytes,
        filename: Optional[str],
        mime_type: Optional[str],
    ) -> str:
        """Detect file kind for special handling (csv/xlsx)."""
        ext = Path(filename).suffix.lower() if filename else ""
        mime = (mime_type or "").lower()

        if ext == ".csv" or mime in CSV_MIME_TYPES:
            return "csv"
        if ext == ".xlsx" or mime in XLSX_MIME_TYPES:
            return "xlsx"

        if document_bytes.startswith(b"%PDF-"):
            return "pdf"
        if document_bytes.startswith(b"8BPS"):
            return "psd"
        if document_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            return "image"
        if document_bytes.startswith(b"\xff\xd8\xff"):
            return "image"
        if document_bytes.startswith(b"II*\x00") or document_bytes.startswith(b"MM\x00*"):
            return "image"

        if self._is_xlsx_zip(document_bytes):
            return "xlsx"
        if self._looks_like_csv(document_bytes):
            return "csv"
        return "unknown"

    def _is_xlsx_zip(self, document_bytes: bytes) -> bool:
        """Check if a ZIP payload is an XLSX file."""
        if not document_bytes.startswith((b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08")):
            return False
        try:
            with zipfile.ZipFile(BytesIO(document_bytes)) as zf:
                names = set(zf.namelist())
                if "xl/workbook.xml" in names:
                    return True
                if "[Content_Types].xml" in names:
                    content = zf.read("[Content_Types].xml").decode("utf-8", errors="ignore")
                    return "spreadsheetml.sheet" in content
        except zipfile.BadZipFile:
            return False
        return False

    def _looks_like_csv(self, document_bytes: bytes) -> bool:
        """Heuristic check for CSV content."""
        sample = self._decode_text(document_bytes, max_bytes=4096)
        lines = [line for line in sample.splitlines() if line.strip()]
        if len(lines) < 2:
            return False
        candidates = [",", ";", "\t", "|"]
        for delim in candidates:
            counts = [line.count(delim) for line in lines[:5]]
            if min(counts) > 0 and len(set(counts)) == 1:
                return True
        try:
            csv.Sniffer().sniff(sample, delimiters="".join(candidates))
            return True
        except csv.Error:
            return False

    def _decode_text(self, document_bytes: bytes, max_bytes: Optional[int] = None) -> str:
        """Decode bytes into text using common encodings."""
        chunk = document_bytes[:max_bytes] if max_bytes else document_bytes
        for encoding in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                return chunk.decode(encoding)
            except UnicodeDecodeError:
                continue
        return chunk.decode("utf-8", errors="replace")

    def _extract_from_csv(self, document_bytes: bytes) -> ExtractedData:
        """Parse CSV content into table data."""
        text = self._decode_text(document_bytes)
        reader = csv.reader(StringIO(text))
        rows = [row for row in reader if any(cell.strip() for cell in row)]
        headers: List[str] = []
        data_rows: List[List[str]] = []
        if rows:
            headers = [str(cell) for cell in rows[0]]
            data_rows = [[str(cell) for cell in row] for row in rows[1:]]

        metadata = DocumentMetadata(document_type="csv")
        tables = [TableData(headers=headers, rows=data_rows)] if headers or data_rows else []
        return ExtractedData(
            metadata=metadata,
            tables=tables,
            raw_text=text,
            page_count=1,
            confidence_score=1.0,
        )

    def _extract_from_xlsx(self, document_bytes: bytes) -> ExtractedData:
        """Parse XLSX content into table data per sheet."""
        workbook = load_workbook(BytesIO(document_bytes), read_only=True, data_only=True)
        tables: List[TableData] = []
        sections: List[DocumentSection] = []

        for sheet in workbook.worksheets:
            rows: List[List[str]] = []
            max_cols = 0
            for row in sheet.iter_rows(values_only=True):
                row_values = [self._stringify_cell(value) for value in row]
                if any(value != "" for value in row_values):
                    rows.append(row_values)
                    max_cols = max(max_cols, len(row_values))

            if not rows:
                continue

            normalized_rows = [row + [""] * (max_cols - len(row)) for row in rows]
            headers = normalized_rows[0]
            data_rows = normalized_rows[1:] if len(normalized_rows) > 1 else []
            tables.append(TableData(headers=headers, rows=data_rows))
            sections.append(
                DocumentSection(
                    title=f"Sheet: {sheet.title}",
                    content=f"Rows: {len(normalized_rows)} Columns: {max_cols}",
                    confidence=1.0,
                )
            )

        metadata = DocumentMetadata(document_type="xlsx")
        return ExtractedData(
            metadata=metadata,
            tables=tables,
            custom_sections=sections,
            raw_text="",
            page_count=1,
            confidence_score=1.0,
        )

    def _stringify_cell(self, value: Any) -> str:
        """Convert spreadsheet values to strings."""
        if value is None:
            return ""
        return str(value)
    
    def _extract_table(self, table) -> Optional[TableData]:
        """Extract table data from Azure table result"""
        try:
            if not hasattr(table, 'cells') or not table.cells:
                return None
            
            # Determine table dimensions
            max_row = max(cell.row_index for cell in table.cells) + 1
            max_col = max(cell.column_index for cell in table.cells) + 1
            
            # Initialize grid
            grid = [["" for _ in range(max_col)] for _ in range(max_row)]
            
            # Fill grid
            for cell in table.cells:
                content = cell.content if hasattr(cell, 'content') else ""
                grid[cell.row_index][cell.column_index] = content
            
            # First row as headers, rest as data
            headers = grid[0] if grid else []
            rows = grid[1:] if len(grid) > 1 else []
            
            return TableData(headers=headers, rows=rows)
            
        except Exception:
            return None
    
    def _extract_metadata(self, kv_pairs: Dict[str, str], raw_text: str) -> DocumentMetadata:
        """Extract document metadata from key-value pairs"""
        metadata = DocumentMetadata()
        
        # Common metadata field patterns
        type_keywords = ['document type', 'form type', 'type']
        date_keywords = ['date', 'document date', 'issue date', 'created']
        number_keywords = ['document number', 'reference', 'invoice number', 'id', 'no.', 'number']
        issuer_keywords = ['issuer', 'company', 'organization', 'from', 'vendor']
        
        for key, value in kv_pairs.items():
            key_lower = key.lower()
            
            for keyword in type_keywords:
                if keyword in key_lower:
                    metadata.document_type = value
                    break
            
            for keyword in date_keywords:
                if keyword in key_lower:
                    metadata.document_date = value
                    break
            
            for keyword in number_keywords:
                if keyword in key_lower:
                    metadata.document_number = value
                    break
            
            for keyword in issuer_keywords:
                if keyword in key_lower:
                    metadata.issuer = value
                    break
        
        return metadata
    
    def _extract_personal_info(self, kv_pairs: Dict[str, str]) -> PersonalInfo:
        """Extract personal information from key-value pairs"""
        info = PersonalInfo()
        
        name_keywords = ['name', 'full name', 'customer name', 'client name']
        dob_keywords = ['date of birth', 'dob', 'birth date', 'birthday']
        address_keywords = ['address', 'street', 'city', 'postal', 'zip']
        phone_keywords = ['phone', 'telephone', 'mobile', 'contact']
        email_keywords = ['email', 'e-mail', 'mail']
        
        for key, value in kv_pairs.items():
            key_lower = key.lower()
            
            for keyword in name_keywords:
                if keyword in key_lower:
                    info.full_name = value
                    break
            
            for keyword in dob_keywords:
                if keyword in key_lower:
                    info.date_of_birth = value
                    break
            
            for keyword in address_keywords:
                if keyword in key_lower:
                    if info.address:
                        info.address += f", {value}"
                    else:
                        info.address = value
                    break
            
            for keyword in phone_keywords:
                if keyword in key_lower:
                    info.phone = value
                    break
            
            for keyword in email_keywords:
                if keyword in key_lower:
                    info.email = value
                    break
        
        return info
    
    def _extract_financial_info(self, kv_pairs: Dict[str, str]) -> FinancialInfo:
        """Extract financial information from key-value pairs"""
        info = FinancialInfo()
        
        account_keywords = ['account', 'account number', 'acct']
        amount_keywords = ['amount', 'total', 'sum', 'price', 'cost', 'value']
        currency_keywords = ['currency', 'curr']
        trans_date_keywords = ['transaction date', 'payment date', 'due date']
        
        for key, value in kv_pairs.items():
            key_lower = key.lower()
            
            for keyword in account_keywords:
                if keyword in key_lower:
                    info.account_number = value
                    break
            
            for keyword in amount_keywords:
                if keyword in key_lower:
                    info.amount = value
                    break
            
            for keyword in currency_keywords:
                if keyword in key_lower:
                    info.currency = value
                    break
            
            for keyword in trans_date_keywords:
                if keyword in key_lower:
                    info.transaction_date = value
                    break
        
        return info
    
    def _extract_sections(self, paragraphs) -> List[DocumentSection]:
        """Extract custom sections from paragraphs"""
        sections = []
        current_section = None
        current_content = []
        
        for para in paragraphs:
            content = para.content if hasattr(para, 'content') else ""
            role = para.role if hasattr(para, 'role') else None
            
            # Check if this is a heading/title
            if role in ['title', 'sectionHeading', 'pageHeader']:
                # Save previous section
                if current_section and current_content:
                    sections.append(DocumentSection(
                        title=current_section,
                        content="\n".join(current_content),
                        confidence=1.0
                    ))
                current_section = content
                current_content = []
            else:
                current_content.append(content)
        
        # Add last section
        if current_section and current_content:
            sections.append(DocumentSection(
                title=current_section,
                content="\n".join(current_content),
                confidence=1.0
            ))
        
        # If no sections found, create one from all content
        if not sections and paragraphs:
            all_content = "\n".join(
                p.content for p in paragraphs if hasattr(p, 'content')
            )
            if all_content:
                sections.append(DocumentSection(
                    title="Document Content",
                    content=all_content,
                    confidence=1.0
                ))
        
        return sections


# Singleton instance
_service_instance = None

def get_form_recognizer_service() -> AzureFormRecognizerService:
    """Get or create the Form Recognizer service instance"""
    global _service_instance
    if _service_instance is None:
        _service_instance = AzureFormRecognizerService()
    return _service_instance
