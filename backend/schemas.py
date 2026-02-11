"""
Data Extraction Schemas
Pydantic models for structured data extraction with multiple sections
"""
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime


class DocumentSection(BaseModel):
    """A single section extracted from a document"""
    title: str = Field(..., description="Section title or header")
    content: str = Field(..., description="Section content/text")
    confidence: float = Field(default=1.0, description="Extraction confidence score 0-1")


class PersonalInfo(BaseModel):
    """Personal information section"""
    full_name: Optional[str] = Field(None, description="Full name of the person")
    date_of_birth: Optional[str] = Field(None, description="Date of birth")
    address: Optional[str] = Field(None, description="Address information")
    phone: Optional[str] = Field(None, description="Phone number")
    email: Optional[str] = Field(None, description="Email address")


class FinancialInfo(BaseModel):
    """Financial information section"""
    account_number: Optional[str] = Field(None, description="Account number")
    amount: Optional[str] = Field(None, description="Amount or value")
    currency: Optional[str] = Field(None, description="Currency type")
    transaction_date: Optional[str] = Field(None, description="Transaction date")


class DocumentMetadata(BaseModel):
    """Document metadata section"""
    document_type: Optional[str] = Field(None, description="Type of document (invoice, form, receipt, etc.)")
    document_date: Optional[str] = Field(None, description="Document date")
    document_number: Optional[str] = Field(None, description="Document ID or reference number")
    issuer: Optional[str] = Field(None, description="Document issuer/organization")


class TableData(BaseModel):
    """Table data extracted from document"""
    headers: List[str] = Field(default_factory=list, description="Table column headers")
    rows: List[List[str]] = Field(default_factory=list, description="Table rows data")


class ExtractedData(BaseModel):
    """Complete extracted data with multiple sections"""
    # Section 1: Document Metadata
    metadata: DocumentMetadata = Field(
        default_factory=DocumentMetadata,
        description="Document metadata and identification"
    )
    
    # Section 2: Personal Information (if applicable)
    personal_info: Optional[PersonalInfo] = Field(
        None,
        description="Personal information extracted from document"
    )
    
    # Section 3: Financial Information (if applicable)
    financial_info: Optional[FinancialInfo] = Field(
        None,
        description="Financial information extracted from document"
    )
    
    # Section 4: Key-Value Pairs
    key_value_pairs: Dict[str, str] = Field(
        default_factory=dict,
        description="Key-value pairs extracted from the document"
    )
    
    # Section 5: Tables
    tables: List[TableData] = Field(
        default_factory=list,
        description="Tables extracted from the document"
    )
    
    # Section 6: Raw Text Content
    raw_text: str = Field(
        default="",
        description="Raw text content from the document"
    )
    
    # Section 7: Custom Sections
    custom_sections: List[DocumentSection] = Field(
        default_factory=list,
        description="Additional custom sections identified in the document"
    )
    
    # Extraction metadata
    extraction_timestamp: str = Field(
        default_factory=lambda: datetime.now().isoformat(),
        description="When the extraction was performed"
    )
    page_count: int = Field(default=1, description="Number of pages processed")
    confidence_score: float = Field(default=0.0, description="Overall extraction confidence")


class ExtractionRequest(BaseModel):
    """Request model for document extraction"""
    document_url: Optional[str] = Field(None, description="URL of the document to extract")
    document_base64: Optional[str] = Field(None, description="Base64 encoded document content")
    model_id: str = Field(default="prebuilt-document", description="Azure Form Recognizer model ID")
    pages: str = Field(default="1", description="Page range to process (e.g., '1', '1-3', '1,2,5')")


class ExtractionResponse(BaseModel):
    """Response model for extraction results"""
    success: bool = Field(..., description="Whether extraction was successful")
    data: Optional[ExtractedData] = Field(None, description="Extracted data")
    error: Optional[str] = Field(None, description="Error message if extraction failed")
    processing_time_seconds: float = Field(default=0.0, description="Processing time in seconds")


class ChatTableData(BaseModel):
    """Clean table data returned by the multi-agent system"""
    headers: List[str] = Field(default_factory=list)
    rows: List[List[str]] = Field(default_factory=list)


class ChatResponse(BaseModel):
    """Response model for the /api/chat endpoint"""
    text: str = Field(..., description="User-friendly bot message")
    table: Optional[ChatTableData] = Field(None, description="Clean table data if applicable")
    summary: Optional[str] = Field(None, description="Markdown summary from LLM")
    session_id: str = Field(..., description="Session ID for context continuity")
