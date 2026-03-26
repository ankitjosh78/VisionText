import torch
import torch.nn.functional as F
from typing import List, Optional, Any
from PIL import Image
from open_clip import create_model_from_pretrained, get_tokenizer


class EmbeddingService:

    def __init__(
        self,
        model_name: str = "hf-hub:timm/ViT-B-16-SigLIP",
        device: str | None = None,
    ):

        self.device = device or (
            "cuda"
            if torch.cuda.is_available()
            else "mps" if torch.backends.mps.is_available() else "cpu"
        )

        self.model, self.preprocess = create_model_from_pretrained(model_name)
        self.tokenizer = get_tokenizer(model_name)

        self.model = self.model.to(self.device)
        self.model.eval()

        self.context_length = self.model.context_length

    @torch.inference_mode
    def encode_image(self, image: Image.Image) -> Any:

        image_tensor = self.preprocess(image).unsqueeze(0).to(self.device)

        image_features = self.model.encode_image(image_tensor)
        image_features = F.normalize(image_features, dim=-1)

        return image_features.cpu().numpy()[0]

    @torch.inference_mode
    def encode_text(self, text: str):

        tokens = self.tokenizer([text], context_length=self.context_length).to(
            self.device
        )

        text_features = self.model.encode_text(tokens)
        text_features = F.normalize(text_features, dim=-1)

        return text_features.cpu().numpy()[0]

    @torch.inference_mode
    def encode_images_batch(self, images: List[Image.Image]) -> List[List[float]]:

        image_tensors = torch.stack(
            [self.preprocess(img) for img in images]
        ).to(self.device)

        image_features = self.model.encode_image(image_tensors)
        image_features = F.normalize(image_features, dim=-1)

        return image_features.cpu().numpy().tolist()

    @torch.inference_mode
    def encode_text_batch(self, texts: List[str]) -> List[List[float]]:

        tokens = self.tokenizer(texts, context_length=self.context_length).to(
            self.device
        )

        text_features = self.model.encode_text(tokens)
        text_features = F.normalize(text_features, dim=-1)

        return text_features.cpu().numpy().tolist()
