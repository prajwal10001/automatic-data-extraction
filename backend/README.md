# Automatic Document Extraction Backend

This backend provides an AI-powered document extraction system using:
- **Azure Form Recognizer** for document analysis
- **Azure OpenAI** for intelligent processing
- **Agno Framework** for agentic streaming with UI

## Setup

### 1. Install Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Configure Environment

Create a `.env` file with your Azure credentials (already created):

```env
# Azure Form Recognizer
AZURE_FORM_RECOGNIZER_ENDPOINT=your_endpoint
AZURE_FORM_RECOGNIZER_KEY=your_key

# Azure OpenAI
AZURE_OPENAI_ENDPOINT=your_endpoint
AZURE_OPENAI_API_KEY=your_key
AZURE_OPENAI_API_VERSION=2025-01-01-preview
AZURE_OPENAI_DEPLOYMENT=gpt-35-turbo
```

### 3. Run the Server

```bash
python app.py
```

Server will start at `http://localhost:7777`

### 4. Connect Agent UI

In a separate terminal:

```bash
npx create-agent-ui@latest
```

Then connect to `localhost:7777` in the Agent UI.

## Features

### Multiple Section Extraction

The agent extracts data into organized sections:

1. **Document Metadata** - Type, date, reference numbers
2. **Personal Information** - Names, addresses, contact info
3. **Financial Information** - Amounts, account numbers, transactions
4. **Key-Value Pairs** - All form fields
5. **Tables** - Structured tabular data
6. **Custom Sections** - Document-specific sections
7. **Raw Text** - Full document text

### Available Commands in Chat

- "Extract data from this document: [URL]"
- "What models are available for extraction?"
- "Analyze the previous extraction results"
- "Extract only page 1 from [URL]"

### Supported Document Types

- PDFs
- Images (JPEG, PNG, TIFF, BMP)
- PSD (auto-converted to PNG for OCR)
- Office documents (DOCX, XLSX, PPTX)
- CSV files (parsed directly into tables)
- HTML files

## Architecture

```
backend/
├── app.py                    # Main entry point with Agno Playground
├── extraction_agent.py       # Agno Agent with tools
├── form_recognizer_service.py # Azure Form Recognizer integration
├── schemas.py                # Pydantic data models
├── requirements.txt          # Python dependencies
└── .env                      # Environment variables
```
