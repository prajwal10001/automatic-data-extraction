"""
Main Application - Agno Agent with Streaming UI
Automatic Data Extraction with Azure Form Recognizer + Azure OpenAI
"""
import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Fix Windows encoding for console output
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8')

# Load environment variables
load_dotenv()

# Ensure tmp directory exists for SQLite storage
Path("tmp").mkdir(exist_ok=True)

from fastapi import UploadFile, File as FastAPIFile, Form
from fastapi.responses import JSONResponse
from typing import Optional

from agno.os import AgentOS
from extraction_agent import get_agent
from form_recognizer_service import get_form_recognizer_service
from multi_agent import process_with_agents
from schemas import ChatResponse, ChatTableData


# ============================================================================
# CREATE AGENTOS APP FOR AGENT UI
# ============================================================================

# Get the extraction agent
agent = get_agent()

# Create AgentOS app with CORS enabled for frontend
agent_os = AgentOS(
    agents=[agent],
    cors_allowed_origins=[
        "http://localhost:8080",
        "http://localhost:8081",
        "http://localhost:5173",
        "http://localhost:3000",
    ]
)
app = agent_os.get_app()


# ============================================================================
# DIRECT EXTRACTION ENDPOINT (bypasses LLM, calls Form Recognizer directly)
# ============================================================================

@app.post("/api/extract")
async def extract_document(file: UploadFile = FastAPIFile(...)):
    """Direct file extraction — no LLM roundtrip needed."""
    try:
        contents = await file.read()
        service = get_form_recognizer_service()
        result = service.extract_from_bytes(
            document_bytes=contents,
            filename=file.filename,
            mime_type=file.content_type,
        )
        return JSONResponse(content=result.model_dump(mode="json"))
    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": str(e)},
        )


# ============================================================================
# SESSION STORAGE (in-memory, keyed by session_id)
# ============================================================================

_sessions: dict[str, dict] = {}


def _get_session(session_id: str) -> dict:
    if session_id not in _sessions:
        _sessions[session_id] = {"extracted_data": None, "history": []}
    return _sessions[session_id]


# ============================================================================
# CHAT ENDPOINT — combines extraction + LLM synthesis
# ============================================================================

@app.post("/api/chat")
async def chat_endpoint(
    message: str = Form(default=""),
    session_id: str = Form(default=""),
    file: Optional[UploadFile] = FastAPIFile(None),
):
    """
    Multi-agent chat endpoint.
    - If file attached: extract → synthesize with agents → respond
    - If text only: use ChatAgent for follow-up questions about extracted data
    """
    try:
        if not session_id:
            import uuid
            session_id = str(uuid.uuid4())[:8]

        session = _get_session(session_id)
        extracted_data = None

        # If a file is attached, run extraction first
        if file and file.filename:
            contents = await file.read()
            service = get_form_recognizer_service()
            extraction_result = service.extract_from_bytes(
                document_bytes=contents,
                filename=file.filename,
                mime_type=file.content_type,
            )
            if extraction_result.success and extraction_result.data:
                extracted_data = extraction_result.data.model_dump(mode="json")
                session["extracted_data"] = extracted_data
            else:
                return JSONResponse(content=ChatResponse(
                    text=f"Extraction failed: {extraction_result.error or 'Unknown error'}",
                    table=None,
                    summary=None,
                    session_id=session_id,
                ).model_dump(mode="json"))

        # Use previously extracted data for text-only queries
        if not extracted_data:
            extracted_data = session.get("extracted_data")

        # Run multi-agent synthesis
        user_message = message or "Extract and summarize this document"
        result = process_with_agents(
            extracted_data=extracted_data,
            user_message=user_message,
            session_history=session.get("history"),
        )

        # Update session history
        session["history"].append({"role": "user", "content": user_message})
        session["history"].append({"role": "assistant", "content": result["text"]})
        # Keep history bounded
        if len(session["history"]) > 20:
            session["history"] = session["history"][-20:]

        # Build response
        table_data = None
        if result.get("table") and isinstance(result["table"], dict):
            table_data = ChatTableData(
                headers=result["table"].get("headers", []),
                rows=result["table"].get("rows", []),
            )

        response = ChatResponse(
            text=result["text"],
            table=table_data,
            summary=result.get("summary"),
            session_id=session_id,
        )
        return JSONResponse(content=response.model_dump(mode="json"))

    except Exception as e:
        return JSONResponse(
            status_code=500,
            content=ChatResponse(
                text=f"An error occurred: {str(e)}",
                table=None,
                summary=None,
                session_id=session_id or "",
            ).model_dump(mode="json"),
        )


# ============================================================================
# RUN SERVER
# ============================================================================

if __name__ == "__main__":
    print("\n" + "="*60)
    print("Document Extraction Agent Server")
    print("="*60)
    print("\nServer running at: http://localhost:7777")
    print("Connect Agent UI to: localhost:7777")
    print("\nTo connect Agent UI, run in another terminal:")
    print("   npx create-agent-ui@latest")
    print("   Then run: cd agent-ui && npm run dev")
    print("   Open: http://localhost:3000")
    print("\nAvailable Tools:")
    print("   - extract_document_from_url: Extract from document URL")
    print("   - extract_document_from_base64: Extract from uploaded file")
    print("   - analyze_extracted_data: Summarize extraction results")
    print("   - list_available_models: Show available Azure models")
    print("="*60 + "\n")
    
    agent_os.serve("app:app", reload=True)
