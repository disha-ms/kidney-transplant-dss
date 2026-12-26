from typing import List, Dict, Any, Optional
from .vector_store import vector_store
# pyrefly: ignore [missing-import]
from ..app.schemas import EvidenceItem

def retrieve_evidence(query: str, top_k: int = 3, topic: Optional[str] = None) -> List[EvidenceItem]:
    """
    Formulates a search query and retrieves the top-k most relevant evidence
    passages from the vectorized local knowledge base.
    """
    print(f"RAG Retrieval: Querying evidence for: '{query}'")
    raw_results = vector_store.search(query, top_k=top_k)
    
    evidence_items = []
    for item in raw_results:
        metadata = item["metadata"]
        evidence_items.append(
            EvidenceItem(
                source=metadata.get("source", "Unknown Document"),
                page=metadata.get("page"),
                passage=item["text"],
                relevance_score=item["relevance_score"],
                topic=topic or metadata.get("topic")
            )
        )
        
    return evidence_items
