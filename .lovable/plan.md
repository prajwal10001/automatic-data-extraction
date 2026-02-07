

# Document Extraction Chat UI

A ChatGPT-style interface for uploading documents (PDFs/photos) and extracting structured data, with mock extraction for now.

## Layout
- **Sidebar** (left): List of past extraction sessions/chats with titles, timestamps, and a "New Chat" button. Collapsible on mobile.
- **Main area** (right): Chat conversation view with messages and extracted data.
- **Input bar** (bottom): File upload button (single file), text prompt field for specifying extraction format, and send button.

## Chat Flow
1. User uploads a PDF or photo and types a prompt like "Extract all invoice line items as columns: Item, Qty, Price"
2. A user message bubble appears showing the uploaded file thumbnail/name and the prompt text
3. An assistant message bubble responds with the extracted data displayed as an **editable table**
4. Above/below the table: a **Download CSV** button to export the data

## Features

### Sidebar – Chat History
- List of past sessions with auto-generated titles (e.g., "Invoice Extraction – Feb 7")
- Click to switch between sessions
- Delete session option
- "New Chat" button at top

### Chat Messages
- User messages: show file preview (image thumbnail or PDF icon) + prompt text
- Assistant messages: show extracted data as an editable table, plus a download CSV button
- Loading state with a skeleton/spinner while "extracting"

### Editable Data Table
- Inline-editable cells so users can correct OCR mistakes
- Add/remove rows and columns
- Download as CSV button

### Input Bar
- Attach file button (accepts PDF, PNG, JPG)
- Text input for the extraction prompt/format instructions
- Send button
- File preview chip shown after attaching

### Mock Data
- Since we're building UI only, extraction will return realistic mock data after a short simulated delay
- This makes it easy to swap in a real AI backend later

## Design
- Clean, modern dark/light theme using existing Tailwind design tokens
- Responsive: sidebar collapses to a hamburger menu on mobile
- Smooth transitions and loading animations

