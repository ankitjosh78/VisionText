import logging
from PIL import Image
from typing import List
from .embedding_service import EmbeddingService
from database.databaseInterface import DatabaseInterface
from database.models import VectorEntry

logger = logging.getLogger(__name__)


class IngestService:

    def __init__(self, db: DatabaseInterface, embedding_service: EmbeddingService):
        self.db = db
        self.embedding_service = embedding_service

    def ingest_image(
        self,
        collection_name: str,
        image_id: str,
        image_path: str,
        metadata: dict | None = None,
    ):
        image = Image.open(image_path).convert("RGB")
        embedding = self.embedding_service.encode_image(image)
        entry = VectorEntry(
            id=image_id,
            vector=embedding.tolist(),
            metadata=metadata or {},
        )

        self.db.insert(collection_name, [entry])

    def ingest_images_batch(
        self,
        collection_name: str,
        images: List[dict],
    ):

        pil_images = [Image.open(item["path"]).convert("RGB") for item in images]
        embeddings = self.embedding_service.encode_images_batch(pil_images)

        entries = [
            VectorEntry(
                id=images[i]["id"],
                vector=embeddings[i],
                metadata=images[i].get("metadata", {}),
            )
            for i in range(len(images))
        ]

        self.db.insert(collection_name, entries)
