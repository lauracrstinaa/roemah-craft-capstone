from pathlib import Path
from shutil import copyfileobj
from urllib.request import urlopen

REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"
BASE = f"https://huggingface.co/intfloat/multilingual-e5-small/resolve/{REVISION}/onnx"
DIRECTORY = Path(__file__).resolve().parents[1] / ".local/e5"

if __name__ == "__main__":
    DIRECTORY.mkdir(parents=True, exist_ok=True)
    for remote, name in (("model_qint8_avx512_vnni.onnx", "model.onnx"), ("tokenizer.json", "tokenizer.json")):
        destination = DIRECTORY / name
        temporary = destination.with_suffix(".download")
        with urlopen(f"{BASE}/{remote}?download=true", timeout=60) as source, temporary.open("wb") as target:
            copyfileobj(source, target)
        temporary.replace(destination)
        print(f"{destination.name}: {destination.stat().st_size:,} bytes")
