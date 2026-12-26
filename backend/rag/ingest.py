import os
import re
from typing import List, Dict, Any
from .vector_store import vector_store

# Try importing pypdf for PDF extraction. Pure Python, no native binaries.
try:
    import pypdf
    HAS_PYPDF = True
except ImportError:
    HAS_PYPDF = False

def split_text_into_chunks(text: str, source_name: str, max_chunk_size: int = 1500) -> List[Dict[str, Any]]:
    """
    Intelligently splits clinical guideline documents into complete, coherent semantic units:
    1. Preserves section integrity (e.g. [Section X: ...]).
    2. Keeps lists, sentences, and paragraphs intact without mid-sentence or mid-word truncation.
    3. Retains clean line breaks and bullet point structure for clean visual rendering.
    """
    chunks = []
    
    # Normalize carriage returns
    text = text.replace('\r\n', '\n').strip()
    if not text:
        return []

    # Detect if document is divided into structured sections (e.g. [Section X: ...] or ### Headers)
    section_pattern = re.compile(r'(?:^|\n)(?=\[(?:Section\s+\d+|KDIGO|UNOS|BANFF)[^\]]*\]|#{1,3}\s+)', re.IGNORECASE)
    raw_sections = [s.strip() for s in section_pattern.split(text) if s.strip()]

    # If no explicit sections were found, fall back to paragraph double-newlines
    if len(raw_sections) <= 1:
        raw_sections = [p.strip() for p in text.split('\n\n') if p.strip()]

    chunk_idx = 0
    for section in raw_sections:
        # Ignore title banners and artifacts
        if "===" in section or (len(section) < 100 and "[" not in section):
            continue

        # Extract title if present (e.g. [Section 1: ABO Blood Group Compatibility])
        title_match = re.search(r'\[([^\]]+)\]', section)
        section_title = title_match.group(1).strip() if title_match else f"Guideline Topic {chunk_idx + 1}"

        # If section is within comfortable max size, keep it as one complete, unbroken passage
        if len(section) <= max_chunk_size:
            chunks.append({
                "text": section,
                "metadata": {
                    "source": source_name,
                    "page": 1,
                    "chunk_id": f"{source_name}_chunk_{chunk_idx}",
                    "topic": section_title
                }
            })
            chunk_idx += 1
        else:
            # If section is larger than max_chunk_size, split cleanly on paragraph or sentence boundaries
            paragraphs = [p.strip() for p in section.split('\n\n') if p.strip()]
            current_chunk = []
            current_len = 0
            
            for p in paragraphs:
                if current_len + len(p) + 2 <= max_chunk_size:
                    current_chunk.append(p)
                    current_len += len(p) + 2
                else:
                    if current_chunk:
                        chunk_text = "\n\n".join(current_chunk)
                        chunks.append({
                            "text": chunk_text,
                            "metadata": {
                                "source": source_name,
                                "page": 1,
                                "chunk_id": f"{source_name}_chunk_{chunk_idx}",
                                "topic": section_title
                            }
                        })
                        chunk_idx += 1
                        current_chunk = []
                        current_len = 0
                    
                    # If paragraph itself is too large, split cleanly by sentences without cutting words
                    if len(p) > max_chunk_size:
                        sentences = re.split(r'(?<=[.!?])\s+', p)
                        sub_chunk = []
                        sub_len = 0
                        for s in sentences:
                            if sub_len + len(s) + 1 <= max_chunk_size:
                                sub_chunk.append(s)
                                sub_len += len(s) + 1
                            else:
                                if sub_chunk:
                                    chunks.append({
                                        "text": " ".join(sub_chunk),
                                        "metadata": {
                                            "source": source_name,
                                            "page": 1,
                                            "chunk_id": f"{source_name}_chunk_{chunk_idx}",
                                            "topic": section_title
                                        }
                                    })
                                    chunk_idx += 1
                                sub_chunk = [s]
                                sub_len = len(s)
                        if sub_chunk:
                            chunks.append({
                                "text": " ".join(sub_chunk),
                                "metadata": {
                                    "source": source_name,
                                    "page": 1,
                                    "chunk_id": f"{source_name}_chunk_{chunk_idx}",
                                    "topic": section_title
                                }
                            })
                            chunk_idx += 1
                    else:
                        current_chunk.append(p)
                        current_len = len(p)
            
            if current_chunk:
                chunk_text = "\n\n".join(current_chunk)
                chunks.append({
                    "text": chunk_text,
                    "metadata": {
                        "source": source_name,
                        "page": 1,
                        "chunk_id": f"{source_name}_chunk_{chunk_idx}",
                        "topic": section_title
                    }
                })
                chunk_idx += 1

    return chunks

def extract_text_from_pdf(pdf_path: str) -> List[Dict[str, Any]]:
    """Extracts text from PDF page by page, converting each page to clean semantic chunks."""
    chunks = []
    source_name = os.path.basename(pdf_path)
    
    if not HAS_PYPDF:
        print(f"RAG Ingestion: pypdf not installed. Cannot parse {source_name}. Fallback to basic text parsing.")
        try:
            with open(pdf_path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
            return split_text_into_chunks(text, source_name)
        except Exception as e:
            print(f"Failed to read PDF as raw text: {e}")
            return []
            
    try:
        reader = pypdf.PdfReader(pdf_path)
        for page_idx, page in enumerate(reader.pages):
            page_text = page.extract_text() or ""
            if len(page_text.strip()) < 20:
                continue
            page_chunks = split_text_into_chunks(page_text, source_name)
            for c in page_chunks:
                c["metadata"]["page"] = page_idx + 1
            chunks.extend(page_chunks)
    except Exception as e:
        print(f"RAG Ingestion: Error parsing PDF file {pdf_path}: {e}")
        
    return chunks

def ingest_knowledge_base():
    """Scans knowledge_base/ directory and ingests all PDF/TXT files into vector store."""
    kb_dir = "knowledge_base"
    os.makedirs(kb_dir, exist_ok=True)
    
    files = os.listdir(kb_dir)
    print(f"RAG Ingestion: Scanning '{kb_dir}' directory. Found {len(files)} files.")
    
    all_chunks = []
    ingested_files = []
    
    for filename in sorted(files):
        file_path = os.path.join(kb_dir, filename)
        if not os.path.isfile(file_path):
            continue
            
        print(f"RAG Ingestion: Processing '{filename}'...")
        if filename.endswith(".txt"):
            try:
                with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                    text = f.read()
                file_chunks = split_text_into_chunks(text, filename)
                all_chunks.extend(file_chunks)
                ingested_files.append(filename)
                print(f"Ingested '{filename}' ({len(file_chunks)} complete semantic chunks).")
            except Exception as e:
                print(f"Error reading TXT file {filename}: {e}")
        elif filename.endswith(".pdf"):
            file_chunks = extract_text_from_pdf(file_path)
            all_chunks.extend(file_chunks)
            if file_chunks:
                ingested_files.append(filename)
                print(f"Ingested '{filename}' ({len(file_chunks)} chunks).")
        else:
            print(f"RAG Ingestion: Skipping unsupported file format for '{filename}'")
            
    if all_chunks:
        vector_store.add_documents(all_chunks)
        print(f"RAG Ingestion: Successfully indexed {len(all_chunks)} chunks from {len(ingested_files)} documents.")
    else:
        print("RAG Ingestion: No new chunks to index.")
        
    return ingested_files

if __name__ == "__main__":
    ingest_knowledge_base()
