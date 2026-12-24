# /// script
# dependencies = ["scikit-learn==1.10.0"]
# ///
"""Rebuild the random forests article's digit examples with uv run scripts/forest_digits.py."""
import json
from pathlib import Path

import numpy as np
from sklearn.datasets import load_digits
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split

x, y = load_digits(return_X_y=True)
train, test, labels, truth = train_test_split(x, y, test_size=0.2, random_state=1)
model = RandomForestClassifier(random_state=1, bootstrap=True, oob_score=True)
model.fit(train, labels)

# The classifier averages class probabilities before choosing the highest one.
# Summing gives the same argmax for each prefix of the fitted forest.
probs = np.array([tree.predict_proba(test) for tree in model.estimators_])
predictions = probs.cumsum(axis=0).argmax(axis=2)
np.testing.assert_array_equal(predictions[-1], model.predict(test))

# Keep only images that ever appear in the mistakes gallery. Each intensity
# (0..16) takes one base-17 character, and each prediction takes one digit.
data = {
    "size": len(test),
    "images": [
        {
            "pixels": "".join("0123456789abcdefg"[int(v)] for v in image),
            "actual": int(actual),
            "predictions": "".join(map(str, guesses)),
        }
        for image, actual, guesses in zip(test, truth, predictions.T)
        if (guesses != actual).any()
    ],
}
target = Path(__file__).resolve().parents[1] / "src/registry/forest/digits.json"
target.write_text(json.dumps(data, indent=2) + "\n")
