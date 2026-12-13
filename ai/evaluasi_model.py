import argparse
import csv
import json
import math
from collections import Counter
from pathlib import Path

from model_offline import features

ROOT = Path(__file__).resolve().parent


def train(rows, task, bigrams, alpha, ds_weight=1):
    counts = {}
    for row in rows:
        target = counts.setdefault(row[task], Counter())
        tokens = features(row["teks"], bigrams)
        if ds_weight != 1 and row.get("keluarga_produk"):
            for token in tokens:
                target[token] += ds_weight
        else:
            target.update(tokens)
    return dict(counts=counts, bigrams=bigrams, alpha=alpha)


class TrainedModel:
    def __init__(self, artifact):
        self.data = artifact
        self.counts = artifact["counts"]
        self.vocabulary = set().union(*self.counts.values())
        self.denominators = {k: sum(v.values()) + artifact["alpha"] * len(self.vocabulary)
                             for k, v in self.counts.items()}

    def score(self, text):
        terms = [t for t in features(text, self.data["bigrams"]) if t in self.vocabulary]
        if not terms:
            return {}
        return {k: sum(math.log((counts.get(t, 0) + self.data["alpha"]) / self.denominators[k])
                       for t in terms) for k, counts in self.counts.items()}

    def predict(self, text):
        scores = self.score(text)
        if scores:
            best = max(scores, key=scores.get)
            if list(scores.values()).count(scores[best]) == 1:
                return best
        return None


def metrics(pairs, labels):
    totals = Counter()
    for label in labels:
        tp = sum(a == b == label for a, b in pairs)
        actual = sum(a == label for a, b in pairs)
        predicted = sum(b == label for a, b in pairs)
        totals["precision"] += tp / max(1, predicted)
        totals["recall"] += tp / max(1, actual)
        totals["f1"] += 2 * tp / max(1, actual + predicted)
    return [sum(a == b for a, b in pairs) / len(pairs)] + [totals[k] / len(labels) for k in ("precision", "recall", "f1")]


def predictions(model, rows, task):
    classifier = TrainedModel(model)
    return [(r[task], classifier.predict(r["teks"])) for r in rows]


def main():
    parser = argparse.ArgumentParser(description="Latih model intent dan sentimen dari CSV berlabel.")
    parser.add_argument("--dataset-dir", type=Path, default=ROOT)
    parser.add_argument("--output-dir", type=Path, default=ROOT)
    parser.add_argument("--ds-weight", type=float, default=1)
    args = parser.parse_args()
    if not 0 < args.ds_weight <= 1:
        parser.error("--ds-weight harus lebih besar dari nol dan paling besar 1.")
    artifacts = {}
    report = ["# Evaluasi model Bimo", "", "Validasi silang lima lipatan terstratifikasi pada data latih. Pemilihan memakai macro-F1 validasi. Jika seri, konfigurasi pertama dipilih. Precision, recall dan F1 di bawah adalah rata-rata makro. Prediksi kosong dihitung salah.", ""]
    for task in ("intent", "sentimen"):
        with (args.dataset_dir / f"{task}_roemah_craft.csv").open(encoding="utf-8-sig", newline="") as source:
            rows = list(csv.DictReader(source))
        expected_labels = (
            {"informasi_produk", "cara_pemesanan", "keluhan", "informasi_usaha"}
            if task == "intent" else {"positif", "negatif"}
        )
        seen = set()
        for row in rows:
            text = tuple(features(row.get("teks") or "", False))
            if not text or text in seen:
                parser.error(f"{task}: ditemukan teks kosong atau duplikat setelah normalisasi.")
            if row.get(task) not in expected_labels or row.get("split") not in {"latih", "uji"}:
                parser.error(f"{task}: label dan split wajib sesuai format dataset.")
            seen.add(text)
        training = [r for r in rows if r["split"] == "latih"]
        test = [r for r in rows if r["split"] == "uji"]
        ds_training = {r["keluarga_produk"] for r in training if r.get("keluarga_produk")}
        ds_test = {r["keluarga_produk"] for r in test if r.get("keluarga_produk")}
        if ds_training & ds_test:
            parser.error(f"{task}: keluarga produk DS bertumpang tindih pada data latih dan uji.")
        labels = sorted(expected_labels)
        train_counts = Counter(r[task] for r in training)
        test_counts = Counter(r[task] for r in test)
        if any(train_counts[label] < 5 or test_counts[label] < 1 for label in labels):
            parser.error(f"{task}: setiap label memerlukan minimal 5 contoh latih dan 1 contoh uji.")
        folds = [[] for _ in range(5)]
        by_family = {name: index % len(folds) for index, name in enumerate(sorted(ds_training))}
        for row in training:
            if row.get("keluarga_produk"):
                folds[by_family[row["keluarga_produk"]]].append(row)
        for label in labels:
            for i, row in enumerate(r for r in training if r[task] == label and not r.get("keluarga_produk")):
                folds[i % 5].append(row)
        ds_holdout = [r for r in test if r.get("keluarga_produk")]
        report += [f"## {task}", "", f"Latih per kelas {dict(train_counts)}. Uji per kelas {dict(test_counts)}. Model memakai prior seragam tanpa resampling. Macro-F1 memberi bobot yang sama untuk setiap kelas.", "", "| Fitur | Alpha | F1 validasi | Akurasi uji | Precision uji | Recall uji | F1 uji |", "|---|---:|---:|---:|---:|---:|---:|"]
        configs = []
        for bigrams in (False, True):
            for alpha in (1, 0.5, 2):
                pairs = []
                for i, held in enumerate(folds):
                    fit = [r for j, fold in enumerate(folds) if j != i for r in fold]
                    pairs.extend(predictions(train(fit, task, bigrams, alpha, args.ds_weight), held, task))
                configs.append((metrics(pairs, labels)[-1], bigrams, alpha))
        chosen = max(configs, key=lambda c: c[0])
        for cv, bigrams, alpha in configs:
            model = train(training, task, bigrams, alpha, args.ds_weight)
            values = metrics(predictions(model, test, task), labels)
            name = "unigram + bigram" if bigrams else "unigram"
            if (cv, bigrams, alpha) == chosen:
                name += " (dipakai)"
                artifacts[task] = model
            report.append("| " + name + " | " + str(alpha) + " | " + " | ".join(f"{n:.3f}" for n in [cv, *values]) + " |")
        report.append("")
        if ds_holdout:
            f1_ds = metrics(predictions(artifacts[task], ds_holdout, task), labels)[-1]
            report.extend([
                f"Bobot contoh simulasi DS saat pelatihan: {args.ds_weight:g}. "
                f"Holdout simulasi DS: {len(ds_holdout)} contoh dari {len(ds_test)} keluarga produk "
                f"({', '.join(sorted(ds_test))}). Macro-F1: {f1_ds:.3f}.",
                "Contoh dari keluarga produk DS yang sama tetap di lipatan validasi yang sama. "
                "Holdout memakai keluarga dan pola kalimat simulasi terpisah. Data ini tidak mengukur pesan pelanggan nyata.",
                "",
            ])
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "model_terlatih.json").write_text(
        json.dumps(artifacts, ensure_ascii=False, indent=2), encoding="utf-8", newline="\n"
    )
    (args.output_dir / "Evaluasi_Bimo.md").write_text("\n".join(report), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
