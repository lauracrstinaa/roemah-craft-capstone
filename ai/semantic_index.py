from threading import Lock

import faiss
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


class SemanticIndex:
    """Multilingual E5 mean-pooled embeddings with exact cosine search."""

    def __init__(self, model_directory, texts):
        self.tokenizer = Tokenizer.from_file(str(model_directory / "tokenizer.json"))
        self.tokenizer.enable_truncation(max_length=128)
        self.tokenizer.enable_padding()
        self.lock = Lock()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        options.inter_op_num_threads = 1
        # Bound peak memory on the CPU service during startup and inference.
        options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_DISABLE_ALL
        options.enable_cpu_mem_arena = False
        options.enable_mem_pattern = False
        options.add_session_config_entry("session.disable_prepacking", "1")
        model_path = model_directory / "model.onnx"
        ort_path = model_directory / "model.ort"
        if ort_path.is_file():
            model_path = ort_path
            options.add_session_config_entry("session.use_memory_mapped_ort_model", "1")
            options.add_session_config_entry("session.use_ort_model_bytes_directly", "1")
            options.add_session_config_entry("session.use_ort_model_bytes_for_initializers", "1")
        self.session = ort.InferenceSession(
            str(model_path),
            sess_options=options,
            providers=["CPUExecutionProvider"],
        )
        batch_size = 2
        self.index = None
        for start in range(0, len(texts), batch_size):
            passages = [f"passage: {text}" for text in texts[start:start + batch_size]]
            vectors = self.encode(passages)
            if self.index is None:
                self.index = faiss.IndexFlatIP(vectors.shape[1])
            self.index.add(vectors)

    def encode(self, texts):
        with self.lock:
            batch = self.tokenizer.encode_batch(texts)
        mask = np.asarray([item.attention_mask for item in batch], dtype=np.int64)
        inputs = {
            "input_ids": np.asarray([item.ids for item in batch], dtype=np.int64),
            "attention_mask": mask,
            "token_type_ids": np.asarray([item.type_ids for item in batch], dtype=np.int64),
        }
        model_inputs = {item.name: inputs[item.name] for item in self.session.get_inputs()}
        (hidden, *_) = self.session.run(None, model_inputs)
        if hidden.ndim == 3:
            hidden = (hidden * mask[:, :, None]).sum(axis=1) / mask.sum(axis=1)[:, None]
        vectors = np.ascontiguousarray(hidden, dtype=np.float32)
        faiss.normalize_L2(vectors)
        return vectors

    def scores(self, question):
        vector = self.encode([f"query: {question}"])
        scores, indices = self.index.search(vector, self.index.ntotal)
        return {int(index): float(score) for index, score in zip(indices[0], scores[0])}
