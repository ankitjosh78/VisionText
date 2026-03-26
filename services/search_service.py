import logging
from PIL import Image
from .embedding_service import EmbeddingService
from database.databaseInterface import DatabaseInterface
from typing import List, Optional

logger = logging.getLogger(__name__)

_RRF_K = 60


class SearchService:

    def __init__(self, db: DatabaseInterface, embedding_service: EmbeddingService):
        self.db = db
        self.embedding_service = embedding_service

    def _matched_tags(self, result, query_words: List[str]) -> List[str]:
        tags = result.metadata.get("tags", []) if result.metadata else []
        if not isinstance(tags, list):
            return []
        matched = []
        for tag in tags:
            tag_lower = str(tag).lower()
            for word in query_words:
                if word.lower() in tag_lower or tag_lower in word.lower():
                    if tag not in matched:
                        matched.append(tag)
        return matched

    def _rrf_rerank(self, results, query_words: List[str]) -> list:
        if not results:
            return results

        tag_info = [self._matched_tags(r, query_words) for r in results]

        tag_rank_order = sorted(range(len(results)), key=lambda i: len(tag_info[i]), reverse=True)
        tag_rank = {idx: rank for rank, idx in enumerate(tag_rank_order)}

        rrf_scores = [
            (1 / (_RRF_K + i) + 1 / (_RRF_K + tag_rank[i]), i)
            for i in range(len(results))
        ]
        rrf_scores.sort(key=lambda x: x[0], reverse=True)

        reranked = []
        for _, i in rrf_scores:
            result = results[i]
            if tag_info[i]:
                result.metadata = {
                    **(result.metadata or {}),
                    "tag_match": True,
                    "matched_tags": tag_info[i],
                }
            reranked.append(result)

        return reranked

    def search_by_text(
        self,
        collection_name: str,
        query: str,
        top_k: int = 5,
    ):
        embedding = self.embedding_service.encode_text(query)
        results = self.db.search(
            collection_name=collection_name,
            query_vector=embedding.tolist(),
            top_k=top_k * 2,
        )

        query_words = [w.strip() for w in query.split() if w.strip()]
        return self._rrf_rerank(results, query_words)[:top_k]

    def search_by_image(
        self,
        collection_name: str,
        image_path: str,
        top_k: int = 5,
        tags: Optional[List[str]] = None,
    ):
        image = Image.open(image_path).convert("RGB")
        embedding = self.embedding_service.encode_image(image)

        fetch_k = top_k * 2 if tags else top_k
        results = self.db.search(
            collection_name=collection_name,
            query_vector=embedding.tolist(),
            top_k=fetch_k,
        )

        if tags:
            results = self._rrf_rerank(results, tags)[:top_k]

        return results

    def search_text_batch(
        self,
        collection_name: str,
        queries: List[str],
        top_k: int = 5,
    ):
        embeddings = self.embedding_service.encode_text_batch(queries)
        batch_results = self.db.search_batch(
            collection_name=collection_name,
            query_vectors=embeddings,
            top_k=top_k * 2,
        )

        reranked = []
        for query, results in zip(queries, batch_results):
            query_words = [w.strip() for w in query.split() if w.strip()]
            reranked.append(self._rrf_rerank(results, query_words)[:top_k])

        return reranked
