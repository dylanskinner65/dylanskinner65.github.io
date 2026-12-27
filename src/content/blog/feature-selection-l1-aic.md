---
slug: "feature-selection-l1-aic"
title: "Feature Selection Using $L^1$ Regularization and Stepwise Feature Removal"
date: "2024-01-03"
description: "How many features do we really need to predict a car’s gas mileage? Let’s try stepwise feature removal and $L^1$ regularization on the same cars."
quote: "It's better to enjoy life - selection is a temporary thing."
quoteAuthor: "Shreyas Iyer"
category: "Statistics & Data Science"
---

:::selection{view="index"}
:::

The goal of machine learning is to find the best possible model for a specific problem. Typically, finding the best possible model for a specific problem ends up being nothing more than trying a bunch of different models, fiddling about with different hyperparameters, and seeing which performs the best. One additional tool that a data scientist can use to boost their model success is feature selection. In this article, we will explore two different ways to perform feature selection, namely using $L^1$ regularization and stepwise feature removal. Then we’ll see how well each model predicts gas mileage for cars it hasn’t seen.

Note: In this article we will be using $L^1$ regularization for linear regression and the Akaike Information Criterion (AIC) and Bayesian Information Criterion (BIC) for stepwise feature removal. If these terms are unfamiliar to you, then I suggest you read my articles on [linear regression](/blog/linear-regression) and $L^1$ regularization, and my article on [AIC and BIC](/blog/aic-bic).

### What Is Feature Selection?

Before talking about *how* to perform feature selection, I feel it is important to talk about *what* feature selection is. Feature selection is the process of selecting a subset of features from a larger set of features to use in a model, noting that each of these feature subsets will give you a different model. We can use various measures of model performance to determine which feature subset is best.

If the number of features in a dataset is small, we can simply try all possible subsets of features and choose the one that gives us the best model performance. However, if the number of features is large, then this becomes computationally infeasible since the number of feature subsets is $2^F$ where $F$ is the number of features.

The ultimate goal of feature selection is to reduce the number of features used in a model (i.e., reduce model complexity), while still maintaining a high level of model performance. This is important because it can help us avoid overfitting, and can help us build models that are more interpretable, if that is important to you.

### Example Data For This Tutorial

Before getting into the data, make sure you have the following libraries installed and loaded.

:::code-tabs{wrap="true" notebook="true"}
```python
import pandas as pd
import statsmodels.api as sm
```
:::

In this tutorial, we will be using the [Auto MPG](https://archive.ics.uci.edu/dataset/9/auto+mpg) dataset from the UC Irvine machine learning repository (R. Quinlan, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). This dataset contains information about different cars, such as the number of cylinders, the weight, the horsepower, and we will use it to predict the miles per gallon (mpg) of the car.

To load in this data in Python we first install the `ucimlrepo` library. To do this, first make sure it is installed by running

:::code-tabs{wrap="true" notebook="true"}
```python
!pip install ucimlrepo
```
:::

Then, we can load in the data by running

:::code-tabs{wrap="true" notebook="true"}
```python
# Import the dataset
from ucimlrepo import fetch_ucirepo

# fetch dataset
auto_mpg = fetch_ucirepo(id=9)

# data (as pandas dataframes)
X = auto_mpg.data.features.copy()
y = auto_mpg.data.targets
```
:::

By running `auto_mpg.variables`, we can get a quick look at the variables in this dataset.

| Name | Role | Type | Missing |
|---|---|---|---|
| displacement | Feature | Continuous | No |
| mpg | Target | Continuous | No |
| cylinders | Feature | Integer | No |
| horsepower | Feature | Continuous | **Yes** |
| weight | Feature | Continuous | No |
| acceleration | Feature | Continuous | No |
| model_year | Feature | Integer | No |
| origin | Feature | Integer | No |
| car_name | ID | Categorical | No |

Note: Running `auto_mpg.variables` will not give this exact output. I removed some of the columns I deemed unnecessary for the sake of brevity.

(All of this is taken from the [Import In Python](https://archive.ics.uci.edu/dataset/9/auto+mpg) button found on UC Irvine's page for the auto-mpg dataset.)

Now that we have the data loaded in, we also need to perform a little bit of feature engineering. Firstly, we notice that the `origin` column is an integer, but when you look at the data, it is actually a categorical variable with integer values, specifically taking on the values of $1$, $2$, and $3$, where $1$ is the US, $2$ is Europe, and $3$ is Asia. It is important that we one-hot encode this so that our model treats the origin as a category. Here is the code that will do that.

:::code-tabs{wrap="true" notebook="true"}
```python
# Give each origin a name
X['origin'] = X['origin'].replace(
    {1: 'US', 2: 'Europe', 3: 'Asia'}
)

# One-hot encode the origin column
X = pd.get_dummies(
    X, columns=['origin'], drop_first=True, dtype=float
)
```
:::

Remember to use `drop_first=True` to avoid creating perfect collinearity between the origin indicators and the intercept.

We also see that the `horsepower` column is missing some values. Running `X['horsepower'].isna().sum()`, we get that there are $6$ missing values. Since this is a small number of missing values, we can simply drop these rows. Before doing that, we need to get the rows that have the missing values, so we can make sure to drop them from $y$. We can do this by running `nan_indices = X[X.horsepower.isna()].index`. Once that is done, we can drop those rows from $X$ and $y$ by running `X = X.dropna()`, and `y = y.drop(nan_indices)`.

The model we will be using for this article will be a simple linear regression model from `statsmodels`. Recall that when using `statsmodels` for linear regression, we need to add a constant column manually. We can do this by running `X = sm.add_constant(X)`.

Now that the feature engineering is complete, let’s see how each of these features relates to gas mileage.

:::selection{view="explore"}
:::

### Stepwise Feature Removal

Stepwise feature removal is a simple, yet effective, way to perform feature selection. The idea is to start with all of the features, and then remove one feature at a time, each time fitting a model and evaluating the model performance. We then choose the model that gives us the best performance. To do this, follow these simple steps:

1.  Fit a model using all of the features.
2.  Compute the AIC and/or BIC.
3.  Identify a feature with a high $p$-value and a $95\%$ confidence interval that contains $0$.
4.  Drop the feature.
5.  Refit the model without the feature and recompute the AIC and/or BIC.
6.  If the AIC and/or BIC has decreased, permanently drop the feature. Otherwise, add the feature back in and go back to step $3$.
7.  Repeat steps $3$–$6$ until the AIC/BIC stops improving or there are no other features with a large $p$-value.

With this process now defined, let's see how we can implement it in Python. First, we fit the model using all of the features.

:::code-tabs{wrap="true" notebook="true"}
```python
# Fit the model
model = sm.OLS(y, X).fit()
```
:::

Once our model is fitted, we can use the `.summary()` method to get all the information we need to perform steps $3$–$6$ of stepwise feature removal. Try dropping one feature at a time below. Each time we refit the model, the other coefficients can change, too.

:::selection{view="stepwise"}
:::

First, note the AIC and BIC for the model with all $8$ features. Rounded to the nearest integer, they have values of $2059$ and $2095$, respectively. These are the values we will use to compare models. Next, looking at the `P>|t|` column in `model.summary()`, we see that the `origin_Europe` feature has a $p$-value of $0.694$, and its $95\%$ confidence interval contains $0$. Let’s try dropping it. To do this, we simply run `X1 = X.drop('origin_Europe', axis=1)`. (Note, we set this operation equal to `X1` so we do not overwrite the original `X` dataframe.)

Once we have dropped the feature, we can refit the model and call `model.summary()` again (remember to use `X1` instead of `X`).

We note that the AIC and BIC have decreased from $2059$ and $2095$ to $2057$ and $2089$, respectively. This means that we have improved our model by dropping the `origin_Europe` feature, so we will not add it back in.

We now select the next feature to drop. Looking at the `P>|t|` column, we see that the `acceleration` feature has a $p$-value of $0.421$, and its $95\%$ confidence interval contains $0$. Let’s try dropping it. To do this, we simply run `X2 = X1.drop('acceleration', axis=1)`.

Since the AIC and BIC have decreased from $2057$ and $2089$ to $2056$ and $2084$, respectively, we have improved our model by dropping the `acceleration` feature, so we will not add it back in. However, we notice that the decrease in AIC and BIC is less than the previous decrease. This means that we are not improving our model as much as we were before. This is a sign that we are nearing the end of our feature selection.

Finally, we select the next feature to drop. Looking at the `P>|t|` column, we see that the `cylinders` feature has a $p$-value of $0.122$, and its $95\%$ confidence interval contains $0$. Let’s try dropping it. To do this, we simply run `X3 = X2.drop('cylinders', axis=1)`.

At first glance, it looks like the AIC hasn’t changed. Both values round to $2056$. But if we look a little closer, the AIC actually went from $2055.75$ to $2056.19$, while the BIC decreased from $2083.55$ to $2080.02$.

This is where it matters which criterion we use. BIC penalizes model complexity more than AIC for this dataset. AIC slightly favors keeping `cylinders`, while BIC favors removing it.

### How Well Does It Predict?

Now that we have gone through the process of stepwise feature removal, we can calculate the mean-squared error (MSE) of our final model and compare it with the MSE of the initial model.

There’s one catch. We’ve already used all $392$ cars to decide which features to remove. For this comparison, let’s start over. We’ll set aside $79$ cars and perform feature selection using only the $313$ cars in the training set.

:::code-tabs{wrap="true" notebook="true"}
```python
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error

X_train, X_test, y_train, y_test = train_test_split(
    X, y["mpg"], test_size=0.2, random_state=334
)
full = sm.OLS(y_train, X_train).fit()
```
:::

We’ll use BIC to decide when to stop. Each time, we’ll try dropping the feature with the largest $p$-value, leaving the intercept alone. If BIC goes down, we’ll keep the smaller model.

:::code-tabs{wrap="true" notebook="true"}
```python
stepwise = full
while len(stepwise.params) > 1:
    drop = stepwise.pvalues.drop("const").idxmax()
    keep = stepwise.params.index.drop(drop)
    trial = sm.OLS(y_train, X_train[keep]).fit()
    if trial.bic >= stepwise.bic:
        break
    stepwise = trial

cols = stepwise.params.index
print(cols.tolist())
```
:::

This time we end up with just `weight`, `model_year`, and `origin_US`, along with the intercept. Now we can see how well the two models perform on the test set.

:::code-tabs{wrap="true" notebook="true"}
```python
mse_full = mean_squared_error(
    y_test, full.predict(X_test)
)
mse_step = mean_squared_error(
    y_test, stepwise.predict(X_test[cols])
)
print(mse_full, mse_step)
```
:::

Using `y["mpg"]` gives us one response per car. For each car, we subtract its predicted MPG from its actual MPG, square the difference, and average those squared differences over the test set.

$$
\mathrm{MSE} = \frac{1}{79}\sum_{i=1}^{79}(y_i-\hat y_i)^2
$$

Thus, we can see that our final model performs slightly better than our initial model on this split. The MSE decreased from $13.19$ to $12.98$.

### $L^1$ Regularization Feature Selection

Now that we have seen how to perform feature selection using stepwise feature removal, let's see how to perform feature selection using $L^1$ regularization. To do this, we will be using the `LassoLarsIC` model from `sklearn.linear_model`, so make sure you import that.

:::code-tabs{wrap="true" notebook="true"}
```python
from sklearn.linear_model import LassoLarsIC
```
:::

The `LassoLarsIC` class is a powerful tool for performing feature selection using $L^1$ regularization. Recall that $L^1$ regularization introduces a penalty term based on the absolute values of the regression coefficients, encouraging sparsity in the model by driving some coefficients to exactly zero. `LassoLarsIC`, short for Least Angle Regression with AIC/BIC criterion, combines the LARS (Least Angle Regression) algorithm with the AIC or BIC to balance model complexity and goodness of fit. The model evaluates the criterion at the knots along the regularization path and picks the value of $\alpha$ with the smallest score.

Using `LassoLarsIC` is really quite simple. First, we need to create an instance of the model. We can do this by running

:::code-tabs{wrap="true" notebook="true"}
```python
lars_model = LassoLarsIC(criterion='bic')
```
:::

Note that we are choosing to evaluate our model based on the BIC criterion. We could also choose to use the AIC criterion by simply replacing `'bic'` with `'aic'`.

Next, we fit our model. We’ll start with the same training cars and all $8$ original features. We’ll leave off the constant column since `LassoLarsIC` fits the intercept for us.

:::code-tabs{wrap="true" notebook="true"}
```python
features = X_train.columns.drop("const")
lars_model.fit(X_train[features], y_train)
```
:::

I’m using the original units here to reproduce the example. That choice matters. A change of $1$ pound and a change of $1$ model year are very different things. Rescaling a feature changes the penalty on its coefficient. In practice, I’d usually standardize the features using the training data before fitting a Lasso model.

:::selection{view="lasso"}
:::

Now that we have fit our model, we can see which values of $\alpha$ were used and the corresponding BIC values by running

:::code-tabs{wrap="true" notebook="true"}
```python
# Get the results from the model
results = pd.DataFrame(
    {
        "alphas": lars_model.alphas_,
        "BIC criterion": lars_model.criterion_,
    }
).set_index("alphas")
print(results)
```
:::

| $\alpha$ | BIC |
|---:|---:|
| $5791.332580$ | $3181.170871$ |
| $23.835366$ | $1837.591358$ |
| $15.655978$ | $1838.232508$ |
| $8.145562$ | $1831.269152$ |
| $2.384037$ | $1674.376395$ |
| $0.663504$ | $1660.903465$ |
| $0.295187$ | $1665.666492$ |
| $0.232070$ | $1662.522325$ |
| $0.188430$ | $1663.228888$ |
| **$0.033225$** | **$1655.087183$** |
| $0.000000$ | $1659.478067$ |

Now, in our case we see that the optimal value of $\alpha$, according to the BIC, is $0.033225$. We can see which features the model kept by running

:::code-tabs{wrap="true" notebook="true"}
```python
print(pd.Series(lars_model.coef_, index=features))
```
:::

| Feature | Coefficient |
|---|---:|
| `displacement` | $0.023591$ |
| `cylinders` | $-0.613675$ |
| `horsepower` | $-0.014716$ |
| `weight` | $-0.006957$ |
| `acceleration` | $0.049829$ |
| `model_year` | $0.744923$ |
| `origin_Europe` | $0.000000$ |
| `origin_US` | $-2.307639$ |

This tells us that `origin_Europe` was dropped, and the remaining features were kept.

### Comparing the Models

Let’s see how our $L^1$ regularization model performs on the same test cars.

:::code-tabs{wrap="true" notebook="true"}
```python
mse_lasso = mean_squared_error(
    y_test, lars_model.predict(X_test[features])
)
print(mse_lasso)
```
:::

:::selection{view="compare"}
:::

If we recall, the MSE of our stepwise feature removal model was $12.98$. For Lasso, we get $13.01$. That’s a difference of only $0.03$ in MSE, and the stepwise model used $3$ features compared to Lasso’s $7$.

What I find interesting here is how close the test errors are. Stepwise removal asks whether we can leave a feature out entirely. With $L^1$ regularization, we can also shrink a coefficient without setting it to zero. To see how much the result depends on which cars we held out, we could repeat the comparison using cross-validation and perform feature selection inside each training fold.

### Conclusion

In this article, we explored two different ways to perform feature selection, namely using $L^1$ regularization and stepwise feature removal. In our example, both models performed a little better than the model with all of the features. My hope is that you now understand how you can improve your machine learning models by performing feature selection, specifically using $L^1$ regularization. If you want to see the code used in this article, you can find it on my [GitHub](https://github.com/dylanskinner65/dylanskinner65.github.io/blob/main/public/media/blog/feature-selection-l1-aic/feature-selection-l1-aic.ipynb). If you want to read a paper that some friends and I wrote that used $L^1$ regularization for feature selection, you can find it [here](https://github.com/jeffxhansen/NYC_Taxi_Trip_Duration/blob/main/NYC%20Taxi%20Duration%20Prediction.ipynb).
