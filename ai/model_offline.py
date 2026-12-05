import csv
import math
import re
from collections import Counter, defaultdict
from pathlib import Path


def features(text, bigrams):
    words = re.findall(r"\w+", text.casefold())
    if bigrams:
        words.extend(f"{left} {right}" for left, right in list(zip(words, words[1:])))
    return words


def evaluate(task, bigrams):
    file = Path(__file__).with_name(f"{task}_roemah_craft.csv")
    with file.open(encoding="utf-8-sig", newline="") as source:
        rows = list(csv.DictReader(source))
    assert len({row["teks"].casefold().strip() for row in rows}) == len(rows)
    counts = defaultdict(Counter)
    priors = Counter()
    test = []
    for row in rows:
        label = row[task]
        if row["split"] == "uji":
            test.append(row)
        else:
            priors[label] += 1
            counts[label].update(features(row["teks"], bigrams))

    vocab = set().union(*counts.values())
    predicted = []
    actual = []
    print(f"\n{task} | bigram={bigrams} | latih={priors.total()} | uji={len(test)}")
    for row in test:
        terms = [term for term in features(row["teks"], bigrams) if term in vocab]
        scores = {}
        for label, counts_for_label in counts.items():
            denominator = counts_for_label.total() + len(vocab)
            scores[label] = math.log(priors[label] / priors.total()) + sum(
                math.log((counts_for_label[term] + 1) / denominator) for term in terms
            )
        prediction = max(scores, key=scores.get)
        predicted.append(prediction)
        actual.append(row[task])
        print(f'{row["teks"]} -> {prediction} (label: {row[task]})')
    accuracy = sum(a == p for a, p in zip(actual, predicted)) / len(test)
    f1 = {}
    for label in priors:
        correct = sum(a == p == label for a, p in zip(actual, predicted))
        f1[label] = 2 * correct / (actual.count(label) + predicted.count(label))
    print(f"Accuracy={accuracy:.3f} | Macro-F1={sum(f1.values()) / len(f1):.3f}")
    print("F1 per kelas:", f1)


if __name__ == "__main__":
    for task in ("intent", "sentimen"):
        for bigrams in (False, True):
            evaluate(task, bigrams)
