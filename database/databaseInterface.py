from abc import ABC, abstractmethod
from typing import List, Any, Optional
from .models import VectorEntry, SearchResult


class DatabaseInterface(ABC):

    @abstractmethod
    def get_or_create_collection(self, collection_name: str, dim: int):
        pass

    @abstractmethod
    def insert(self, collection_name: str, entries: List[VectorEntry]):
        pass

    @abstractmethod
    def search(
        self, collection_name: str, query: List[float], filters: Optional[Any], top_k
    ) -> List[SearchResult]:
        pass

    @abstractmethod
    def search_batch(
        self, collection_name, query_vectors: List[List[float]], top_k=5
    ) -> List[List[SearchResult]]:
        pass

    @abstractmethod
    def get(self, collection_name: str, ids: List[str]) -> List[SearchResult]:
        pass

    @abstractmethod
    def delete(self, collection_name: str, ids: List[str]):
        pass

    @abstractmethod
    def count(self, collection_name: str) -> int:
        pass
