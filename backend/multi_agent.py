"""
Multi-Agent Synthesis System
Three specialized agents orchestrated by a coordinator:
- TableAgent: produces clean CSV/table data
- SummaryAgent: produces markdown bullet points / paragraph summaries
- ChatAgent: answers follow-up questions about previously extracted data
"""

import os
import json
from typing import Optional, Dict, Any, List
from dotenv import load_dotenv
from openai import AzureOpenAI

load_dotenv()

# ---------------------------------------------------------------------------
# Azure OpenAI client (reuses same env vars as extraction_agent.py)
# ---------------------------------------------------------------------------

_client: Optional[AzureOpenAI] = None


def _get_client() -> AzureOpenAI:
    global _client
    if _client is None:
        _client = AzureOpenAI(
            azure_endpoint=os.getenv("AZURE_OPENAI_ENDPOINT", ""),
            api_key=os.getenv("AZURE_OPENAI_API_KEY", ""),
            api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2025-01-01-preview"),
        )
    return _client


def _get_deployment() -> str:
    return os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-35-turbo")


# ---------------------------------------------------------------------------
# Helper: call Azure OpenAI chat completion
# ---------------------------------------------------------------------------

def _chat(system: str, user: str, history: Optional[List[Dict[str, str]]] = None) -> str:
    """Send a chat completion request and return the assistant content."""
    messages: list[dict[str, str]] = [{"role": "system", "content": system}]
    if history:
        messages.extend(history)
    messages.append({"role": "user", "content": user})

    client = _get_client()
    resp = client.chat.completions.create(
        model=_get_deployment(),
        messages=messages,
        temperature=0.3,
        max_tokens=4096,
    )
    return resp.choices[0].message.content or ""


# ---------------------------------------------------------------------------
# TableAgent
# ---------------------------------------------------------------------------

TABLE_SYSTEM = """\
You are a data-table specialist. You receive raw extracted document data and a user query.
Your job is to produce CLEAN, well-structured table data as JSON.

Rules:
- Output ONLY valid JSON with this shape: {"headers": ["col1","col2",...], "rows": [["v1","v2",...], ...]}
- Normalise messy data: trim whitespace, fix obvious typos, unify date formats.
- If the data contains multiple tables, merge them if they share structure, otherwise pick the most relevant one for the user query.
- If the user asks for specific columns, only include those.
- If no tabular data is present, create a key-value table with columns ["Field", "Value"].
- Never include markdown, explanations, or code fences — just the JSON object.
"""


def run_table_agent(extracted_json: str, user_query: str) -> Dict[str, Any]:
    """Return {"headers": [...], "rows": [...]}."""
    prompt = f"## Extracted Data\n```json\n{extracted_json}\n```\n\n## User Query\n{user_query}"
    raw = _chat(TABLE_SYSTEM, prompt)
    # Strip markdown fences if the model wraps them anyway
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1] if "\n" in raw else raw[3:]
    if raw.endswith("```"):
        raw = raw[:-3]
    raw = raw.strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"headers": ["Field", "Value"], "rows": [["raw_response", raw]]}


# ---------------------------------------------------------------------------
# SummaryAgent
# ---------------------------------------------------------------------------

SUMMARY_SYSTEM = """\
You are a document summary specialist. You receive raw extracted document data and a user query.
Produce a clear, user-friendly markdown summary.

Rules:
- Use bullet points for key facts and short paragraphs for context.
- Highlight the most important information first.
- If the user asks for specific insights, focus on those.
- Keep it concise — aim for 5-15 bullet points plus a short intro sentence.
- Use markdown formatting (bold, bullet points, headers).
"""


def run_summary_agent(extracted_json: str, user_query: str) -> str:
    """Return a markdown summary string."""
    prompt = f"## Extracted Data\n```json\n{extracted_json}\n```\n\n## User Query\n{user_query}"
    return _chat(SUMMARY_SYSTEM, prompt)


# ---------------------------------------------------------------------------
# ChatAgent
# ---------------------------------------------------------------------------

CHAT_SYSTEM = """\
You are a friendly document assistant. The user has uploaded and extracted data from a document.
You can see the extracted data in the conversation context.
Answer the user's follow-up questions about the document data in a helpful, concise way.
If the user asks for data in table form, suggest they upload the file again or say you can show key info.
Keep answers short and informative.
"""


def run_chat_agent(user_query: str, extracted_json: str, history: Optional[List[Dict[str, str]]] = None) -> str:
    """Return a conversational response about previously extracted data."""
    context = f"## Previously Extracted Data\n```json\n{extracted_json}\n```\n\n## User Question\n{user_query}"
    return _chat(CHAT_SYSTEM, context, history)


# ---------------------------------------------------------------------------
# Orchestrator
# ---------------------------------------------------------------------------

def process_with_agents(
    extracted_data: Optional[Dict[str, Any]],
    user_message: str,
    session_history: Optional[List[Dict[str, str]]] = None,
) -> Dict[str, Any]:
    """
    Orchestrate the multi-agent system.

    Args:
        extracted_data: Raw extracted data dict from Form Recognizer (or None for text-only queries).
        user_message: The user's message / query.
        session_history: Previous chat messages for context [{"role": "user"|"assistant", "content": "..."}].

    Returns:
        {"text": str, "table": {"headers": [...], "rows": [...]}, "summary": str}
    """
    extracted_json = json.dumps(extracted_data, default=str) if extracted_data else "{}"

    if extracted_data:
        # File was just extracted — run all three agents
        # Table agent
        table = run_table_agent(extracted_json, user_message)

        # Summary agent
        summary = run_summary_agent(extracted_json, user_message)

        # Build a friendly text response
        text = _chat(
            "You are a helpful document extraction assistant. "
            "The user uploaded a document and you extracted data from it. "
            "Write a brief, friendly 1-2 sentence response confirming what was extracted. "
            "Mention the type of document and key highlights. Do not repeat the full data.",
            f"User query: {user_message}\n\nExtracted data summary:\n{summary}",
        )

        return {
            "text": text,
            "table": table,
            "summary": summary,
        }
    else:
        # Text-only query — use ChatAgent
        text = run_chat_agent(user_message, extracted_json, session_history)
        return {
            "text": text,
            "table": None,
            "summary": None,
        }
