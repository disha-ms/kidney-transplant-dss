import os
import json
import numpy as np
from typing import List, Dict, Any, Tuple

# We try to import sentence-transformers for deep embeddings. If missing, we fall back to TF-IDF.
try:
    if os.getenv("DISABLE_SENTENCE_TRANSFORMERS", "").strip().lower() in ("1", "true", "yes"):
        HAS_SENTENCE_TRANSFORMERS = False
    else:
        from sentence_transformers import SentenceTransformer
        HAS_SENTENCE_TRANSFORMERS = True
except ImportError:
    HAS_SENTENCE_TRANSFORMERS = False

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    HAS_SKLEARN_RAG = True
except ImportError:
    HAS_SKLEARN_RAG = False

INDEX_FILE = "vector_store/index.json"
EMBEDDINGS_FILE = "vector_store/embeddings.npy"

class VectorStore:
    def __init__(self):
        self.chunks: List[Dict[str, Any]] = []
        self.embeddings: Any = None
        self.vectorizer: Any = None
        self.tfidf_matrix: Any = None
        self.model: Any = None
        
        # Initialize directories
        os.makedirs("vector_store", exist_ok=True)
        os.makedirs("knowledge_base", exist_ok=True)
        
        # Load embedding model if available
        if HAS_SENTENCE_TRANSFORMERS:
            try:
                # Load a lightweight local embedding model
                self.model = SentenceTransformer("all-MiniLM-L6-v2")
                print("RAG System: sentence-transformers model loaded.")
            except Exception as e:
                print(f"RAG System: Failed to load sentence-transformers model: {e}. Falling back to TF-IDF.")
                self.model = None

        self.load()

    def load(self):
        """Loads index metadata and embedding vectors from disk."""
        if os.path.exists(INDEX_FILE):
            try:
                with open(INDEX_FILE, "r", encoding="utf-8") as f:
                    self.chunks = json.load(f)
                print(f"RAG System: Loaded {len(self.chunks)} document chunks from index.")
                
                # Load embeddings or fit TF-IDF matrix
                if self.model is not None and os.path.exists(EMBEDDINGS_FILE):
                    try:
                        self.embeddings = np.load(EMBEDDINGS_FILE)
                        print("RAG System: Loaded vector embeddings.")
                    except Exception as e:
                        print(f"RAG System: Failed to load embeddings.npy: {e}")
                        self.build_index_representation()
                else:
                    self.build_index_representation()
            except Exception as e:
                print(f"RAG System: Error loading index file: {e}")
        else:
            print("RAG System: No existing index found. Starting fresh.")

    def save(self):
        """Saves chunks and embeddings to disk."""
        os.makedirs("vector_store", exist_ok=True)
        with open(INDEX_FILE, "w", encoding="utf-8") as f:
            json.dump(self.chunks, f, indent=4, ensure_ascii=False)
            
        if self.model is not None and self.embeddings is not None:
            np.save(EMBEDDINGS_FILE, self.embeddings)
            
        print(f"RAG System: Saved index with {len(self.chunks)} chunks.")

    def add_documents(self, new_chunks: List[Dict[str, Any]]):
        """Adds new document chunks to the store and updates representations."""
        # Clean current chunks for duplicates from the same sources if overriding
        sources_to_add = {c["metadata"]["source"] for c in new_chunks}
        self.chunks = [c for c in self.chunks if c["metadata"]["source"] not in sources_to_add]
        
        self.chunks.extend(new_chunks)
        self.build_index_representation()
        self.save()

    def build_index_representation(self):
        """Generates embedding vectors or TF-IDF matrix based on loaded chunks."""
        if not self.chunks:
            self.embeddings = None
            self.tfidf_matrix = None
            self.vectorizer = None
            return

        texts = [c["text"] for c in self.chunks]

        if self.model is not None:
            try:
                print("RAG System: Computing sentence-transformer embeddings...")
                self.embeddings = self.model.encode(texts, show_progress_bar=False)
            except Exception as e:
                print(f"RAG System: Error generating embeddings: {e}. Falling back to TF-IDF.")
                self._build_tfidf(texts)
        else:
            self._build_tfidf(texts)

    def _build_tfidf(self, texts: List[str]):
        if HAS_SKLEARN_RAG:
            print("RAG System: Building TF-IDF index representation...")
            self.vectorizer = TfidfVectorizer(stop_words='english')
            self.tfidf_matrix = self.vectorizer.fit_transform(texts)
        else:
            print("RAG System: Warning - Scikit-learn not available. Search will be unavailable.")

    def search(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """Retrieves top-k relevant chunks matching the query with relevance scores."""
        if not self.chunks:
            return []

        # Ensure top_k doesn't exceed total chunks
        top_k = min(top_k, len(self.chunks))

        # Check sentence-transformers search
        if self.model is not None and self.embeddings is not None:
            try:
                query_vector = self.model.encode([query], show_progress_bar=False)
                # Compute Cosine Similarities
                dot_product = np.dot(self.embeddings, query_vector.T).squeeze()
                norm_embeddings = np.linalg.norm(self.embeddings, axis=1)
                norm_query = np.linalg.norm(query_vector)
                
                # Prevent divide by zero
                similarities = dot_product / (norm_embeddings * norm_query + 1e-8)
                
                # If only 1 chunk, squeeze might make it scalar
                if isinstance(similarities, (int, float, np.float32, np.float64)):
                    similarities = np.array([similarities])
                    
                top_indices = np.argsort(similarities)[::-1][:top_k]
                
                results = []
                for idx in top_indices:
                    results.append({
                        "text": self.chunks[idx]["text"],
                        "metadata": self.chunks[idx]["metadata"],
                        "relevance_score": round(float(similarities[idx]), 4)
                    })
                return results
            except Exception as e:
                print(f"RAG System: Embedding search failed: {e}. Trying TF-IDF fallback.")

        # TF-IDF fallback search
        if HAS_SKLEARN_RAG and self.vectorizer is not None and self.tfidf_matrix is not None:
            try:
                query_vector = self.vectorizer.transform([query])
                similarities = cosine_similarity(query_vector, self.tfidf_matrix).squeeze()
                
                # Handle single chunk comparison
                if isinstance(similarities, (int, float, np.float32, np.float64)):
                    similarities = np.array([similarities])
                    
                top_indices = np.argsort(similarities)[::-1][:top_k]
                
                results = []
                for idx in top_indices:
                    # Filter out zero similarity if we want, but return sorted results
                    results.append({
                        "text": self.chunks[idx]["text"],
                        "metadata": self.chunks[idx]["metadata"],
                        "relevance_score": round(float(similarities[idx]), 4)
                    })
                return results
            except Exception as e:
                print(f"RAG System: TF-IDF search failed: {e}")
                
        return []

# Singleton instance
vector_store = VectorStore()
