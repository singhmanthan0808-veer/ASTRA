import pytest

from app.routers.rag import _hash, _vector_literal, chunk_text
from app.schemas.rag import RagDocumentUpsertRequest, RagSearchRequest


def test_chunk_text_returns_overlapping_chunks_without_losing_text():
    text = " ".join(f"word{i}" for i in range(1600))
    chunks = chunk_text(text, chunk_size=1000, overlap=100)
    assert len(chunks) >= 2
    assert all(0 < len(chunk) <= 1000 for chunk in chunks)
    assert set(chunks[0].split()[-20:]) & set(chunks[1].split()[:20])


def test_chunk_text_empty_returns_no_chunks():
    assert chunk_text("   \n\t  ") == []


def test_chunk_text_rejects_invalid_overlap():
    with pytest.raises(ValueError):
        chunk_text("some text", chunk_size=100, overlap=100)


def test_vector_literal_requires_exact_dimensions():
    with pytest.raises(ValueError):
        _vector_literal([0.1, 0.2])
    literal = _vector_literal([0.0] * 1536)
    assert literal.startswith("[") and literal.endswith("]")
    assert literal.count(",") == 1535


def test_hash_is_stable_and_does_not_store_plaintext():
    digest = _hash("ASTRA retrieval query")
    assert digest == _hash("ASTRA retrieval query")
    assert len(digest) == 64
    assert "ASTRA" not in digest


def test_document_schema_rejects_blank_content():
    with pytest.raises(ValueError):
        RagDocumentUpsertRequest(
            source_type="LESSON", source_id="lesson-1", title="Intro", content="  "
        )


def test_search_schema_enforces_limits():
    with pytest.raises(ValueError):
        RagSearchRequest(query="Explain retrieval", limit=99)
