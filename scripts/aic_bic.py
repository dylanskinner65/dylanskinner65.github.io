# /// script
# dependencies = ["scikit-learn==1.10.0", "statsmodels==0.15.0", "pandas==3.1.2"]
# ///
"""Rebuild the AIC and BIC figures with uv run scripts/aic_bic.py."""
import json
from pathlib import Path

import numpy as np
import statsmodels.api as sm
from sklearn.datasets import fetch_california_housing

# Same observations at every degree. Fit in ascending powers of x.
x = np.linspace(-1, 1, 36)
y = 5 + 3*x - 1.8*x**2 - 3.5*x**3 + np.random.default_rng(1).normal(0, .68, len(x))
curves = []
for degree in range(1, 10):
    fit = sm.OLS(y, np.vander(x, degree + 1, increasing=True)).fit()
    curves.append({"coefficients": fit.params.round(10).tolist(), "aic": round(fit.aic, 8)})

# Bit i selects column i in the original order. Include the intercept even
# for mask 0. Only the maximized log likelihood is needed for both scores.
X, target = fetch_california_housing(return_X_y=True, as_frame=True)
loss = []
for mask in range(1 << len(X.columns)):
    keep = [name for i, name in enumerate(X.columns) if mask & (1 << i)]
    model = sm.OLS(target, sm.add_constant(X[keep])).fit()
    loss.append(round(-2 * model.llf, 8))

sample = X.join(target).head()
data = {
    "response": y.round(10).tolist(),
    "curves": curves,
    "observations": len(X),
    "sample": {name: sample[name].round(6).tolist() for name in sample},
    "loss": loss,
}
out = Path(__file__).resolve().parents[1] / "src/registry/criteria/data.json"
out.write_text(json.dumps(data, indent=2) + "\n")
