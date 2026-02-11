"""
Data Extraction Agent using Agno Framework
Provides agentic streaming capabilities with Azure OpenAI
"""
import os
import json
import base64
from typing import Optional, List, Dict, Any
from dotenv import load_dotenv

from agno.agent import Agent
from agno.models.azure import AzureOpenAI
from agno.tools import tool
from agno.db.sqlite import SqliteDb

from schemas import ExtractedData, ExtractionRequest, ExtractionResponse
from form_recognizer_service import get_form_recognizer_service

load_dotenv()


# ============================================================================
# EXTRACTION TOOLS
# ============================================================================

@tool
def extract_document_from_url(
    document_url: str,
    model_id: str = "prebuilt-document",
    pages: str = "1"
) -> str:
    """
    Extract data from a document using its URL.
    
    Args:
        document_url: The URL of the document to extract data from
        model_id: Azure Form Recognizer model ID (default: prebuilt-document)
        pages: Page range to process (default: "1" for testing)
    
    Returns:
        JSON string containing the extracted data with multiple sections
    """
    try:
        service = get_form_recognizer_service()
        result = service.extract_from_url(document_url, model_id, pages)
        return result.model_dump_json(indent=2)
    except Exception as e:
        return json.dumps({
            "success": False,
            "error": str(e)
        })


@tool
def extract_document_from_base64(
    document_base64: str,
    model_id: str = "prebuilt-document",
    pages: str = "1",
    filename: Optional[str] = None,
    mime_type: Optional[str] = None,
) -> str:
    """
    Extract data from a base64 encoded document.
    
    Args:
        document_base64: Base64 encoded document content
        model_id: Azure Form Recognizer model ID (default: prebuilt-document)
        pages: Page range to process (default: "1" for testing)
        filename: Optional original file name (used for CSV/XLSX detection)
        mime_type: Optional MIME type (used for CSV/XLSX detection)
    
    Returns:
        JSON string containing the extracted data with multiple sections
    """
    try:
        service = get_form_recognizer_service()
        result = service.extract_from_base64(document_base64, model_id, pages, filename, mime_type)
        return result.model_dump_json(indent=2)
    except Exception as e:
        return json.dumps({
            "success": False,
            "error": str(e)
        })


@tool
def analyze_extracted_data(extracted_json: str) -> str:
    """
    Analyze and summarize previously extracted document data.
    
    Args:
        extracted_json: JSON string of previously extracted data
    
    Returns:
        A natural language summary of the extracted data
    """
    try:
        data = json.loads(extracted_json)
        
        if not data.get("success", False):
            return f"Extraction failed: {data.get('error', 'Unknown error')}"
        
        extracted = data.get("data", {})
        
        summary_parts = ["## Document Extraction Summary\n"]
        
        # Metadata section
        metadata = extracted.get("metadata", {})
        if any(metadata.values()):
            summary_parts.append("### 📄 Document Information")
            if metadata.get("document_type"):
                summary_parts.append(f"- **Type:** {metadata['document_type']}")
            if metadata.get("document_date"):
                summary_parts.append(f"- **Date:** {metadata['document_date']}")
            if metadata.get("document_number"):
                summary_parts.append(f"- **Reference:** {metadata['document_number']}")
            if metadata.get("issuer"):
                summary_parts.append(f"- **Issuer:** {metadata['issuer']}")
            summary_parts.append("")
        
        # Personal info section
        personal = extracted.get("personal_info")
        if personal and any(personal.values()):
            summary_parts.append("### 👤 Personal Information")
            if personal.get("full_name"):
                summary_parts.append(f"- **Name:** {personal['full_name']}")
            if personal.get("email"):
                summary_parts.append(f"- **Email:** {personal['email']}")
            if personal.get("phone"):
                summary_parts.append(f"- **Phone:** {personal['phone']}")
            if personal.get("address"):
                summary_parts.append(f"- **Address:** {personal['address']}")
            summary_parts.append("")
        
        # Financial info section
        financial = extracted.get("financial_info")
        if financial and any(financial.values()):
            summary_parts.append("### 💰 Financial Information")
            if financial.get("amount"):
                summary_parts.append(f"- **Amount:** {financial['amount']}")
            if financial.get("account_number"):
                summary_parts.append(f"- **Account:** {financial['account_number']}")
            if financial.get("currency"):
                summary_parts.append(f"- **Currency:** {financial['currency']}")
            summary_parts.append("")
        
        # Key-value pairs
        kv_pairs = extracted.get("key_value_pairs", {})
        if kv_pairs:
            summary_parts.append("### 🔑 Key-Value Pairs")
            for key, value in list(kv_pairs.items())[:10]:  # Limit to 10 items
                summary_parts.append(f"- **{key}:** {value}")
            if len(kv_pairs) > 10:
                summary_parts.append(f"- *...and {len(kv_pairs) - 10} more fields*")
            summary_parts.append("")
        
        # Tables
        tables = extracted.get("tables", [])
        if tables:
            summary_parts.append(f"### 📊 Tables Found: {len(tables)}")
            for i, table in enumerate(tables[:3]):  # Limit to 3 tables
                headers = table.get("headers", [])
                rows = table.get("rows", [])
                summary_parts.append(f"- **Table {i+1}:** {len(headers)} columns, {len(rows)} rows")
            summary_parts.append("")
        
        # Custom sections
        sections = extracted.get("custom_sections", [])
        if sections:
            summary_parts.append("### 📑 Document Sections")
            for section in sections[:5]:  # Limit to 5 sections
                title = section.get("title", "Untitled")
                content_preview = section.get("content", "")[:100]
                summary_parts.append(f"- **{title}**: {content_preview}...")
            summary_parts.append("")
        
        # Statistics
        summary_parts.append("### 📈 Extraction Statistics")
        summary_parts.append(f"- **Pages Processed:** {extracted.get('page_count', 1)}")
        summary_parts.append(f"- **Confidence Score:** {extracted.get('confidence_score', 0):.2%}")
        summary_parts.append(f"- **Processing Time:** {data.get('processing_time_seconds', 0):.2f}s")
        
        return "\n".join(summary_parts)
        
    except json.JSONDecodeError:
        return "Error: Invalid JSON data provided"
    except Exception as e:
        return f"Error analyzing data: {str(e)}"


@tool
def list_available_models() -> str:
    """
    List available Azure Form Recognizer models for document extraction.
    
    Returns:
        Information about available models and their use cases
    """
    models = """
## Available Azure Form Recognizer Models

### Prebuilt Models (Ready to use)
| Model ID | Description | Best For |
|----------|-------------|----------|
| `prebuilt-document` | General document analysis | Any document type |
| `prebuilt-layout` | Layout extraction | Tables, text structure |
| `prebuilt-read` | OCR and text extraction | Scanned documents |
| `prebuilt-invoice` | Invoice processing | Invoices, bills |
| `prebuilt-receipt` | Receipt processing | Receipts |
| `prebuilt-idDocument` | ID document extraction | Passports, driver licenses |
| `prebuilt-businessCard` | Business card extraction | Business cards |
| `prebuilt-tax.us.w2` | W-2 forms | US tax forms |

### Custom Models
You can also use custom trained model IDs if you have them configured.

### Usage
Specify the model_id parameter when extracting:
```
extract_document_from_url(url, model_id="prebuilt-invoice")
```
"""
    return models


# ============================================================================
# CREATE AGENT
# ============================================================================

def create_extraction_agent() -> Agent:
    """Create and configure the data extraction agent"""
    
    # Azure OpenAI configuration
    azure_endpoint = os.getenv("AZURE_OPENAI_ENDPOINT")
    azure_api_key = os.getenv("AZURE_OPENAI_API_KEY")
    azure_deployment = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-35-turbo")
    azure_api_version = os.getenv("AZURE_OPENAI_API_VERSION", "2025-01-01-preview")
    
    if not azure_endpoint or not azure_api_key:
        raise ValueError("Azure OpenAI credentials not configured")
    
    # Create the agent with Azure OpenAI model
    agent = Agent(
        name="Document Extraction Agent",
        description="An intelligent agent for extracting and analyzing data from documents using Azure Form Recognizer",
        model=AzureOpenAI(
            id=azure_deployment,
            api_key=azure_api_key,
            azure_endpoint=azure_endpoint,
            api_version=azure_api_version,
        ),
        tools=[
            extract_document_from_url,
            extract_document_from_base64,
            analyze_extracted_data,
            list_available_models,
        ],
        db=SqliteDb(db_file="tmp/extraction_agent.db"),
        add_history_to_context=True,
        num_history_runs=5,
        markdown=True,
        add_datetime_to_context=True,
        instructions=[
            "You are a document extraction specialist.",
            "Help users extract data from documents using Azure Form Recognizer.",
            "Always explain what data was extracted and organize it into clear sections.",
            "For testing, only process page 1 unless the user specifies otherwise.",
            "Provide helpful summaries of extracted information.",
            "If extraction fails, explain the error and suggest solutions.",
        ],
    )
    
    return agent


# Create a global agent instance for the app
extraction_agent = None

def get_agent() -> Agent:
    """Get or create the extraction agent"""
    global extraction_agent
    if extraction_agent is None:
        extraction_agent = create_extraction_agent()
    return extraction_agent
