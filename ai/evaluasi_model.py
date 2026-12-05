import csv
import json
import math
from collections import Counter
from pathlib import Path

from model_offline import features

ROOT = Path(__file__).resolve().parent


def train(rows, task, bigrams, alpha):
    counts = {}
    for row in rows:
        counts.setdefault(row[task], Counter()).update(features(row["teks"], bigrams))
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
    artifacts = {}
    report = ["# Evaluasi model Bimo", "", "Validasi silang lima lipatan terstratifikasi pada data latih simulasi. Pemilihan memakai macro-F1 validasi. Jika seri, konfigurasi pertama dipilih. Precision, recall dan F1 di bawah adalah rata-rata makro. Prediksi kosong dihitung salah.", ""]
    for task in ("intent", "sentimen"):
        with (ROOT / f"{task}_roemah_craft.csv").open(encoding="utf-8-sig") as source:
            rows = list(csv.DictReader(source))
        training = [r for r in rows if r["split"] == "latih"]
        test = [r for r in rows if r["split"] == "uji"]
        labels = sorted({r[task] for r in training})
        folds = [[] for _ in range(5)]
        for label in labels:
            for i, row in enumerate(r for r in training if r[task] == label):
                folds[i % 5].append(row)
        report += [f"## {task}", "", f"Latih per kelas {dict(Counter(r[task] for r in training))}. Uji per kelas {dict(Counter(r[task] for r in test))}. Kelas seimbang sehingga memakai prior seragam tanpa resampling.", "", "| Fitur | Alpha | F1 validasi | Akurasi uji | Precision uji | Recall uji | F1 uji |", "|---|---:|---:|---:|---:|---:|---:|"]
        configs = []
        for bigrams in (False, True):
            for alpha in (1, 0.5, 2):
                pairs = []
                for i, held in enumerate(folds):
                    fit = [r for j, fold in enumerate(folds) if j != i for r in fold]
                    pairs.extend(predictions(train(fit, task, bigrams, alpha), held, task))
                configs.append((metrics(pairs, labels)[-1], bigrams, alpha))
        chosen = max(configs, key=lambda c: c[0])
        for cv, bigrams, alpha in configs:
            model = train(training, task, bigrams, alpha)
            values = metrics(predictions(model, test, task), labels)
            name = "unigram + bigram" if bigrams else "unigram"
            if (cv, bigrams, alpha) == chosen:
                name += " (dipakai)"
                artifacts[task] = model
            report.append("| " + name + " | " + str(alpha) + " | " + " | ".join(f"{n:.3f}" for n in [cv, *values]) + " |")
        report.append("")
    (ROOT / "model_terlatih.json").write_text(json.dumps(artifacts, ensure_ascii=False, indent=2), encoding="utf-8")
    (ROOT / "Evaluasi_Bimo.md").write_text("\n".join(report), encoding="utf-8")


if __name__ == "__main__":
    main()
