# RAG knowledge sources

Place UTF-8 Markdown (`.md`) or text (`.txt`) documents in these directories:

- `events/`: one event description per file. Name files with the event ID,
  such as `42.md` or `event-42.md`; the ID is stored as Chroma metadata.
- `faqs/`: FAQ documents. Use `event-42.md` when a FAQ applies to one event;
  otherwise it is treated as a general FAQ.
- `policies/`: booking policy documents. Use `event-42.md` for an event-specific
  policy; otherwise it is treated as a general booking policy.

Subdirectories are scanned recursively. Each document is split into overlapping
word-based chunks. Chroma metadata records the relative source path, document
type, chunk number, content hash, and an event ID when applicable.

Run ingestion from the `backend/` directory:

```powershell
python -m app.rag.ingestion
```

The Sentence Transformers model `all-MiniLM-L6-v2` is downloaded on first use
if it is not already cached. Chroma's persistent data is stored separately in
`backend/chroma_store/`; the application's SQLite database is not used or
modified by ingestion.
