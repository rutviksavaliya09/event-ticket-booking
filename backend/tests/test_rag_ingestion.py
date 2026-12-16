from pathlib import Path

import pytest

from app.rag.ingestion import (
    SourceDocument,
    chunk_text,
    ingest_documents,
    ingest_knowledge_base,
    load_documents,
)


class FakeCollection:
    def __init__(self):
        self.documents = {}
        self.upsert_calls = []
        self.delete_calls = []

    def get(self, ids=None, where=None, include=None):
        if ids is not None:
            selected = [item_id for item_id in ids if item_id in self.documents]
        elif where is not None:
            selected = [
                item_id
                for item_id, item in self.documents.items()
                if all(item["metadata"].get(key) == value for key, value in where.items())
            ]
        else:
            selected = list(self.documents)
        return {
            "ids": selected,
            "metadatas": [self.documents[item_id]["metadata"] for item_id in selected],
        }

    def upsert(self, *, ids, documents, metadatas):
        self.upsert_calls.append(list(ids))
        for item_id, document, metadata in zip(ids, documents, metadatas, strict=True):
            self.documents[item_id] = {"document": document, "metadata": dict(metadata)}

    def delete(self, *, ids):
        self.delete_calls.append(list(ids))
        for item_id in ids:
            self.documents.pop(item_id, None)


def test_load_documents_reads_categories_and_event_ids(tmp_path: Path):
    (tmp_path / "events").mkdir()
    (tmp_path / "faqs").mkdir()
    (tmp_path / "policies").mkdir()
    (tmp_path / "events" / "event-27.md").write_text(
        "\ufeffAn evening concert.", encoding="utf-8"
    )
    (tmp_path / "faqs" / "ticketing.txt").write_text(
        "Frequently asked questions.", encoding="utf-8"
    )
    (tmp_path / "policies" / "event_27.md").write_text(
        "Booking policy.", encoding="utf-8"
    )

    documents = load_documents(tmp_path)

    assert [(item.source, item.doc_type, item.event_id) for item in documents] == [
        ("events/event-27.md", "event_description", 27),
        ("faqs/ticketing.txt", "faq", None),
        ("policies/event_27.md", "booking_policy", 27),
    ]


def test_load_documents_rejects_event_description_without_event_id(tmp_path: Path):
    events_dir = tmp_path / "events"
    events_dir.mkdir()
    (events_dir / "concert.md").write_text("Description", encoding="utf-8")

    with pytest.raises(ValueError, match="Event description filename"):
        load_documents(tmp_path)


def test_load_documents_skips_empty_and_unsupported_files(tmp_path: Path, caplog):
    faqs_dir = tmp_path / "faqs"
    faqs_dir.mkdir()
    (faqs_dir / "empty.md").write_text(" \n ", encoding="utf-8")
    (faqs_dir / "ignored.pdf").write_bytes(b"not supported")

    assert load_documents(tmp_path) == []
    assert "Skipping empty knowledge document" in caplog.text


def test_chunk_text_uses_overlap_and_checks_configuration():
    assert chunk_text("one two three four five", chunk_size=3, overlap=1) == [
        "one two three",
        "three four five",
    ]
    assert chunk_text(" \n ") == []
    with pytest.raises(ValueError, match="chunk_size"):
        chunk_text("text", chunk_size=0)
    with pytest.raises(ValueError, match="overlap"):
        chunk_text("text", chunk_size=2, overlap=2)


def test_ingestion_is_idempotent_and_stores_source_metadata():
    collection = FakeCollection()
    document = SourceDocument(
        text="A description of event 42.",
        source="events/42.md",
        doc_type="event_description",
        event_id=42,
    )

    first = ingest_documents([document], collection)
    second = ingest_documents([document], collection)

    assert first.chunks_upserted == 1
    assert second.chunks_upserted == 0
    assert second.chunks_unchanged == 1
    assert len(collection.documents) == 1
    metadata = next(iter(collection.documents.values()))["metadata"]
    assert metadata["source"] == "events/42.md"
    assert metadata["doc_type"] == "event_description"
    assert metadata["event_id"] == 42


def test_ingestion_updates_changed_content_and_removes_stale_chunks():
    collection = FakeCollection()
    source = "faqs/ticketing.md"
    original = SourceDocument(
        text="one two three four five six",
        source=source,
        doc_type="faq",
    )
    changed = SourceDocument(
        text="replacement text",
        source=source,
        doc_type="faq",
    )

    ingest_documents([original], collection, chunk_size=3, overlap=0)
    result = ingest_documents([changed], collection, chunk_size=3, overlap=0)

    assert result.chunks_upserted == 1
    assert result.chunks_removed == 1
    assert len(collection.documents) == 1
    assert next(iter(collection.documents.values()))["document"] == "replacement text"


def test_ingest_knowledge_base_does_not_initialize_chroma_for_empty_sources(tmp_path: Path):
    for directory in ("events", "faqs", "policies"):
        (tmp_path / directory).mkdir()

    result = ingest_knowledge_base(
        source_dir=tmp_path,
        persist_directory=tmp_path / "chroma",
    )

    assert result.documents_read == 0
    assert not (tmp_path / "chroma").exists()


def test_ingestion_logs_and_propagates_collection_failures(caplog):
    class BrokenCollection(FakeCollection):
        def upsert(self, *, ids, documents, metadatas):
            raise RuntimeError("vector store unavailable")

    document = SourceDocument(
        text="A policy.",
        source="policies/booking.md",
        doc_type="booking_policy",
    )
    with pytest.raises(RuntimeError, match="vector store unavailable"):
        ingest_documents([document], BrokenCollection())

    assert "Failed to ingest knowledge document" in caplog.text
