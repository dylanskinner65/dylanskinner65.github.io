---
slug: "aic-bic"
title: "Akaike and Bayesian Information Criterion"
date: "2023-12-27"
description: "A new feature can improve the fit of a model. How much better does the fit have to be for us to keep it?"
quote: "All models are wrong, but some are useful."
quoteAuthor: "George Box"
category: "Math & ML"
---

:::criteria{view="index"}
:::


One of the key problems in machine learning is knowing which model to use. Akaike information criterion (AIC) and Bayesian information criterion (BIC) are powerful tools used to perform model selection that can help us determine which model is best for our data. In this article we will see what AIC and BIC are and how to use them.

### Important Background Information

Before diving into what AIC is, we must establish some foundational knowledge and terminology.

First, consider a collection of models, given by

$$
\mathscr{M}_j = \{f_j(z \mid \boldsymbol{\theta})\mid \boldsymbol{\theta}\in \Theta_j \}
$$

In this, we have a family of distributions indexed by $\boldsymbol{\theta}$. Let $\widehat{\boldsymbol{\theta}}_j$ be the maximum likelihood estimator for $\boldsymbol{\theta}$ in model $j$.

It is important to note that the true distribution $f(z)$ for the data might not be in $\mathscr{M}_j$. In this case, we want to identify the model that is closest to the true distribution. If other model selection criteria do not apply (such as train-test split or cross validation), then we can use AIC and BIC to help us determine which model is best.

### Akaike Information Criterion

The main idea behind AIC is that we want to choose the model whose fitted distribution is closest, on average, to the true distribution $f(z)$. We measure this using relative entropy (KL divergence).

So, given some estimate $\widehat{\boldsymbol{\theta}}_j$ with $\widehat f_j(z)=f_j(z\mid\widehat{\boldsymbol{\theta}}_j)$, we want to minimize

$$
\begin{aligned}
D_{\mathrm{KL}}(f\Vert\widehat f_j)
&=\int f(z)\log f(z)\,dz \\
&\quad-\int f(z)\log\widehat f_j(z)\,dz.
\end{aligned}
$$

Note, the first integral is completely independent of $j$ and $\widehat{\boldsymbol{\theta}}_j$. This means that in order to effectively minimize the relative entropy with respect to $j$, we need to minimize the negative of the second integral, given by

$$
\widehat{K}_j = - \int f(z)\log(\widehat{f}_j(z))dz
$$

Given that $f(z)$ is probably not known, we can instead use the following approximation.

$$
\widehat{K}_j \approx -\frac{1}{n}\sum_{i=1}^n\log(\widehat{f}_j(z_i))
$$

Nice as this may seem, it is important to note that this estimator is biased. This is because the data $z_1, \dots, z_n$ is used to estimate $\widehat{\boldsymbol{\theta}}_j$, which is then used to estimate $\widehat{K}_j$. But Akaike found and [proved](https://ieeexplore.ieee.org/document/1100705) that under the usual regularity and correct specification assumptions the bias of this estimator is approximately $-\frac{k_j}{n}$, where $k_j$ is the dimension of the parameter space $\Theta_j$.

So, after correcting for this bias, we get the following approximation

$$
\widehat{K}_j \approx \frac{k_j}{n}-\frac{1}{n}\sum_{i=1}^n\log(\widehat{f}_j(z_i))
$$

If we multiply the right-hand side by $2n$, this gives us the AIC.

It is important to note that the AIC is typically given by

$$
\text{AIC}(j) = 2k_j - 2\ell_j(\widehat{\boldsymbol{\theta}}_j)
$$

where $k_j = \dim(\Theta_j)$ is the number of free parameters. For independent observations, the maximized log likelihood is given by

$$
\ell_j(\widehat{\boldsymbol{\theta}}_j)
= \sum_{i=1}^{n}\log f_j(z_i\mid\widehat{\boldsymbol{\theta}}_j).
$$

Here, $\widehat{\boldsymbol{\theta}}_j$ is the maximum likelihood estimate, and $\ell_j(\widehat{\boldsymbol{\theta}}_j)$ is the log likelihood evaluated at that estimate. Since we are minimizing the AIC, multiplying every model’s score by the same positive constant doesn’t change which model we choose.

If we add another term to our model, we can get a closer fit to the data. But how much better does the fit have to be to justify adding that term?

:::criteria{view="fit"}
:::

### Bayesian Information Criterion

Next we talk about the Bayesian Information Criterion (BIC). BIC is an alternative to the AIC and is similar in many ways. The key difference is where the penalty comes from. BIC uses a large-sample approximation to the marginal likelihood of the data under each model. With equal prior probabilities for the models, a lower BIC favors a model with a higher approximate posterior probability.

$$
\text{BIC}(j) = k_j \log(n) - 2\ell_j(\widehat{\boldsymbol{\theta}}_j)
$$

Again, $\ell_j(\widehat{\boldsymbol{\theta}}_j)$ is the maximized log likelihood, and $k_j = \dim(\Theta_j)$ is the dimension of the parameter space. In this case, $n$ is the number of data points. (For those interested in the derivation and proof of the BIC, you can find it [here](https://statproofbook.github.io/P/bic-der.html). Note the notational difference between the proof and the formula presented here.)

### Differences Between AIC and BIC

It is easy to see that AIC and BIC only differ by the first term of their formula. AIC's first term is $2k_j$, and BIC's first term is $k_j \log(n)$. Whenever $n \geq 8$, we have $\log(n) > 2$. This tells us that BIC will penalize each additional parameter more than AIC will for these sample sizes. This means that BIC will tend to select simpler models than AIC. So, which one you choose to use is dependent entirely on your situation and what you are trying to accomplish.

For example, in my article on [feature selection](/blog/feature-selection-l1-aic), we use a car’s features to predict its gas mileage. Let’s take two models that differ by just one feature, the number of cylinders. What happens when we add it back in?

:::criteria{view="penalties"}
:::

### A Quick Python Example

Now that we have seen what AIC and BIC are, let's see how we can use them in Python. For this example, we will use the `OLS` model from `statsmodels`, and the [California housing dataset](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.fetch_california_housing.html) from scikit-learn.

First, begin by importing the necessary libraries and loading in the data.

:::code-tabs{wrap="true" notebook="true"}
```python
# Import all the necessary things from sklearn.
from sklearn.datasets import fetch_california_housing
import statsmodels.api as sm

# Load in the data. Split into X and y, and make them Pandas dataframes.
X, y = fetch_california_housing(
    return_X_y=True, as_frame=True
)
```
:::

Briefly looking at the data, we see that there are $8$ features and $20{,}640$ data points. Here are the first five rows from `X.head()` and the corresponding values from `y.head()`. Each row represents a census block group.

:::criteria{view="sample"}
:::

We now want to add a constant to the $X$ data (since `statsmodels` doesn't do that naturally), and then fit the model.

:::code-tabs{wrap="true" notebook="true"}
```python
# Add a constant to the X matrix, as statsmodels doesn't do that by default.
X_sm = sm.add_constant(X)

# Initialize our OLS model, and fit the data.
model_sm = sm.OLS(y, X_sm)
results = model_sm.fit()
```
:::

Now that we have fit the model, we simply use the `aic` and `bic` attributes of the `results` object to get the AIC and BIC values.

:::code-tabs{wrap="true" notebook="true"}
```python
# Get the AIC and BIC
print(round(results.aic, 5), round(results.bic, 5))
```
:::

:::criteria{view="scores"}
:::

One thing to keep in mind is that [`statsmodels`](https://www.statsmodels.org/stable/generated/statsmodels.regression.linear_model.RegressionResults.info_criteria.html) counts the regression coefficients, including the intercept, by default. Here that gives us $k=9$. Counting the error variance too would add $2$ to every AIC and $\log(n)$ to every BIC. Since we use the same observations for all of these models, the rankings stay the same.

Now, these numbers by themselves are more or less meaningless. However, if we begin to perform model selection (such as stepwise feature removal), then we can use these numbers to help us determine which model is best.

We can try all $2^8=256$ subsets of these features. Each time we use the same data and keep the intercept. Let’s see how the model we just fit compares to the others.

:::criteria{view="housing"}
:::

### Conclusion

And there you have it! AIC and BIC are powerful ideas that can help us build useful models for our data. I hope that you can now see how useful and important these ideas are and how they can help you with your next machine learning project. To see the code used in this article, you can find it on my [GitHub](https://github.com/dylanskinner65/dylanskinner65.github.io/blob/main/public/media/blog/aic-bic/aic-bic.ipynb).
