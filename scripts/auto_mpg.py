# /// script
# dependencies = ["scikit-learn==1.10.0", "statsmodels==0.15.0", "pandas==3.1.2"]
# ///
"""Build the feature selection examples with uv run scripts/auto_mpg.py auto-mpg.data.

Use auto-mpg.data from https://archive.ics.uci.edu/dataset/9/auto+mpg
(R. Quinlan, Auto MPG, UCI Machine Learning Repository, CC BY 4.0).
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import statsmodels.api as sm
from sklearn.linear_model import LassoLarsIC, lars_path
from sklearn.model_selection import train_test_split

cars = pd.read_csv(
    sys.argv[1], sep=r"\s+", header=None, usecols=range(8), na_values=["?"],
    names=["mpg", "cylinders", "displacement", "horsepower", "weight",
           "acceleration", "model_year", "origin"],
).dropna()
assert len(cars) == 392
y = cars.mpg
x = pd.get_dummies(
    cars.drop(columns="mpg").replace({"origin": {1: "US", 2: "Europe", 3: "Asia"}}),
    columns=["origin"], drop_first=True, dtype=float,
)
assert x.columns.tolist() == ["cylinders", "displacement", "horsepower", "weight",
                              "acceleration", "model_year", "origin_Europe", "origin_US"]


def values(array):
    return np.asarray(array).round(10).tolist()


# Reproduce the four full-data summaries. Only the drawing uses SD units.
fits = []
subset = x
for remove in [None, "origin_Europe", "acceleration", "cylinders"]:
    if remove:
        subset = subset.drop(columns=remove)
    fit = sm.OLS(y, sm.add_constant(subset)).fit()
    scale = subset.std(ddof=0)
    fits.append({
        "aic": round(fit.aic, 8),
        "bic": round(fit.bic, 8),
        "features": [
            {
                "index": int(x.columns.get_loc(col)),
                "estimate": round(fit.params[col] * scale[col], 8),
                "halfWidth": round((fit.conf_int().loc[col, 1] - fit.params[col]) * scale[col], 8),
                "p": float(f"{fit.pvalues[col]:.8g}"),
            }
            for col in subset
        ],
    })

# Start from scratch on the training rows for the model comparison.
train, test, target, actual = train_test_split(x, y, test_size=0.2, random_state=334)
design = sm.add_constant(train)
full = step = sm.OLS(target, design).fit()
while len(step.params) > 1:
    drop = step.pvalues.drop("const").idxmax()
    trial = sm.OLS(target, design[step.params.index.drop(drop)]).fit()
    if trial.bic >= step.bic:
        break
    step = trial

lasso = LassoLarsIC(criterion="bic").fit(train, target)
alphas, _, slopes = lars_path(
    (train - train.mean()).to_numpy(), (target - target.mean()).to_numpy(), method="lasso"
)
best = int(lasso.criterion_.argmin())
np.testing.assert_allclose(alphas, lasso.alphas_)
np.testing.assert_allclose(slopes[:, best], lasso.coef_, atol=1e-10)
test_design = sm.add_constant(test)
data = {
    "cars": cars[["weight", "horsepower", "model_year", "mpg", "origin"]].values.tolist(),
    "fits": fits,
    "knots": [
        {"alpha": float(alpha), "slopes": values(coef * train.std(ddof=0))}
        for alpha, coef in zip(alphas, slopes.T)
    ],
    "best": best,
    "actual": values(actual),
    "predictions": [
        values(full.predict(test_design)),
        values(step.predict(test_design[step.params.index])),
        values(lasso.predict(test)),
    ],
    "stepwise": step.params.index.drop("const").tolist(),
}
out = Path(__file__).resolve().parents[1] / "src/registry/selection/auto-mpg.json"
out.write_text(json.dumps(data, indent=2) + "\n")
