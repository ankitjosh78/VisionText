from dataclasses import dataclass
from typing import List, Optional, Dict


@dataclass
class VectorEntry:
    id: str
    vector: List[float]
    metadata: Optional[Dict] = None


@dataclass
class SearchResult:
    id: str
    score: Optional[float]
    metadata: Optional[Dict]
