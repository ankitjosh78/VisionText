from .databaseInterface import DatabaseInterface
from qdrant_client import QdrantClient
from qdrant_client.models import (
    VectorParams,
    Distance,
    PointStruct,
    PointIdsList,
    QueryRequest,
)
import threading
import os
import logging
from typing import Optional, List, Any
from .models import VectorEntry, SearchResult

logger = logging.getLogger(__name__)


class QdrantDB(DatabaseInterface):

    _instance = None
    _is_initialized = False
    _lock = threading.Lock()

    def __new__(cls, *args, **kwargs):
        if not cls._instance:
            with cls._lock:
                if not cls._instance:
                    cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):

        if type(self)._is_initialized:
            return
        with type(self)._lock:
            if type(self)._is_initialized:
                return

            try:
                host = os.getenv("QDRANT_HOST", "localhost")
                port = int(os.getenv("QDRANT_PORT", "6333"))
                self.client = QdrantClient(host=host, port=port)
                type(self)._is_initialized = True
                logger.info("Connected to Qdrant at %s:%s", host, port)
            except Exception as e:
                logger.error("Failed to connect to Qdrant: %s", e)
                raise

    def get_or_create_collection(self, collection_name: str, dim: int):
        if not self.client.collection_exists(collection_name):
            self.client.create_collection(
                collection_name=collection_name,
                vectors_config=VectorParams(size=dim, distance=Distance.COSINE),
            )

    def insert(self, collection_name, entries: List[VectorEntry]):
        points = [
            PointStruct(id=entry.id, vector=entry.vector, payload=entry.metadata or {})
            for entry in entries
        ]

        self.client.upsert(collection_name, points)

    def search(
        self,
        collection_name,
        query_vector: List[float],
        filters: Optional[Any] = None,
        top_k=5,
    ) -> List[SearchResult]:
        response = self.client.query_points(
            collection_name=collection_name,
            query=query_vector,
            limit=top_k,
            query_filter=filters or None,
        )

        return [
            SearchResult(id=hit.id, score=hit.score, metadata=hit.payload)
            for hit in response.points
        ]

    def search_batch(
        self, collection_name, query_vectors: List[List[float]], top_k=5
    ) -> List[List[SearchResult]]:
        requests = [QueryRequest(query=v, limit=top_k) for v in query_vectors]
        batch_results = self.client.query_batch_points(
            collection_name=collection_name, requests=requests
        )
        all_results = []
        for response in batch_results:
            results = [
                SearchResult(id=hit.id, score=hit.score, metadata=hit.payload)
                for hit in response.points
            ]
            all_results.append(results)
        return all_results

    def get(self, collection_name, ids):
        hits = self.client.retrieve(collection_name, ids)
        return [
            SearchResult(id=str(hit.id), score=None, metadata=hit.payload)
            for hit in hits
        ]

    def delete(self, collection_name, ids):
        self.client.delete(collection_name, points_selector=PointIdsList(points=ids))

    def count(self, collection_name):
        collection_info = self.client.get_collection(collection_name)
        return collection_info.points_count or 0
