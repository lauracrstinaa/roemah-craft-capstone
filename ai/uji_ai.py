import csv
import json
import os
from pathlib import Path

from fastapi.testclient import TestClient
from api import app

os.environ["AI_SERVICE_KEY"] = "local-evaluation"
with TestClient(app) as client:
    with Path(__file__).with_name("Skenario_Uji.csv").open(encoding="utf-8-sig") as file:
        cases = list(csv.DictReader(file))
    for row in cases:
        payload = json.loads(row["json"])
        response = client.post(row["endpoint"], json=payload)
        assert response.status_code == int(row["http"]), row["id"]
        if response.status_code == 200:
            body = response.json()
            assert (body.get(row["field"]) or body["status"]) == row["harapan"], row["id"]
        if row["kategori"] == "fallback":
            chat = client.post("/chat", json={"message": payload["text"]},
                               headers={"X-API-Key": "local-evaluation"})
            assert chat.status_code == 200 and chat.json()["intent"] is None, row["id"]
    print(f"{len(cases)}/{len(cases)} skenario regresi lulus, termasuk 12 pertanyaan luar konteks melalui /chat.")

    for message, expected in (
        ("Berapa harga buket snack varian 2?", "Buket Snack Varian 2"),
        ("Berapa harga buket mawar?", "belum bisa memastikan harga"),
        ("Toko Roemah Craft di kota mana?", "Bekasi"),
    ):
        result = client.post("/chat", json={"message": message},
                             headers={"X-API-Key": "local-evaluation"})
        assert result.status_code == 200
        body = result.json()
        assert expected in body["response"] and body["sentiment"] is None, body
        if "varian 2" in message:
            assert "katalog simulasi" in body["response"] and "Varian 1:" not in body["response"]
    print("3/3 pemeriksaan katalog, FAQ, dan harga yang belum tersedia lulus.")
