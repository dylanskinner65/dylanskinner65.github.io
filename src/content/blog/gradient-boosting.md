---
slug: "gradient-boosting"
title: "Gradient Boosting in Machine Learning"
date: "2024-01-24"
description: "Gradient boosting is a clever way to improve classification and regression tasks. The main idea is to perform gradient descent to minimize the loss function of our problem. In this post, we will discuss the math behind gradient boosting and work through an example comparing gradient boosting and random forests."
quote: "Nature abhors a gradient."
quoteAuthor: "Eric Schneider"
category: "Math & ML"
---

:::boosting{view="index"}
:::

Gradient Boosting, a powerful ensemble learning technique, is an important topic in machine learning and is the foundation of several powerful models. This sophisticated method combines the strengths of decision trees with a meticulous optimization process, leveraging the principles of boosting to sequentially improve the accuracy of weak learners. In this blog post, we'll discuss the math of gradient boosting, exploring its inner workings and understanding how it stands out among ensemble methods. We'll also shed light on AdaBoost, a boosting algorithm for classification, and draw comparisons between gradient boosting and random forests through a practical Python example. By the end of this journey, you'll gain a deeper insight into the mechanics of gradient boosting and its practical implications.

<figure>
    <img src="/media/blog/gradient-boosting/agif13.gif" id="vector-field" alt="Points tracing curved paths through a vector field." />
    <figcaption>Gif acquired from <a href="https://necessarydisorder.wordpress.com/2017/09/04/animated-gifs-from-vector-fields-as-force-fields/">necessary-disorder tutorials</a>. Vector fields are a great way to visualize gradients, but I mainly just think this gif is cool.</figcaption>
</figure>

### Why Boosting

In my previous blog post about [decision trees](/blog/decision-trees), I mentioned that building an optimal decision tree is an NP-hard problem and how using the standard greedy method of building trees can easily overfit the data. One solution to improving decision trees is by combining bagging and attribute bagging in [random forests](/blog/random-forests). While incredibly powerful, random forests can still overfit the data and are not always the best choice for classification tasks. This is where boosting comes in.

### The Basic Idea Behind Boosting

Let's say we have a set of data $\mathbb{D} = \{(\textbf{x}_1, y_1), \dots, (\textbf{x}_N, y_N) \}$ and a weak learner (function) $f$ that is built to hopefully produce $f(\textbf{x}_i) \approx y_i$ for each data point $\textbf{x}_i$. However, $f$ is actually not that good and rarely produces the correct output. One thing we can do is get another weak learner $g_1$ such that $f(\textbf{x}_i) + g_1(\textbf{x}_i)$ produces a better answer $y_i$ than just $f$ alone. For a point whose prediction improves, this means that $|y_i - f(\textbf{x}_i) - g_1(\textbf{x}_i)| < |y_i - f(\textbf{x}_i)|$.

:::boosting{view="residuals"}
:::

For this to be done, after finding $f$, we need to produce a new dataset $\mathbb{D}_1 = \{(\textbf{x}_1, y_1 - f(\textbf{x}_1)), \dots, (\textbf{x}_N, y_N - f(\textbf{x}_N)) \}$. Once that new dataset is created, we can train $g_1$ on $\mathbb{D}_1$. If $g_1$ is fit well, then $f + g_1$ will be a better approximation of the data $\mathbb{D}$ than $f$ alone. We can repeat this process to get $g_2, g_3, \dots, g_M$ (creating $\mathbb{D}_2, \mathbb{D}_3, \dots, \mathbb{D}_M$ along the way) to get a final function $f_M = f + g_1 + g_2 + \dots + g_M$ that will hopefully produce $f_M(\textbf{x}_i)=y_i$ for all $i$. In practice, we’re trying to reduce the overall loss. Some individual predictions can get worse along the way.

This is the idea behind boosting. For squared error, we boost the performance of a weak learner by adding more weak learners trained on the residuals of the previous iteration. For other losses, we’ll generalize the idea of a residual.

:::boosting{view="ensemble"}
:::

### Gradient Boosting

To set the scene, let's define a few things. We will let $P$ be the distribution our data is drawn from on $\mathscr{X}\times\mathscr{Y}$. Let $\mathscr{L}$ be some fixed loss function, and let $\mathscr{F}$ be a set of functions $f:\mathscr{X}\to\mathbb{R}$ that meet our criteria. Our ultimate goal is to find

$$
f^* \in \text{argmin}_{f\in\mathscr{F}}\mathbb{E}_{(\textbf{x}, y)\sim P}[\mathscr{L}(f(\textbf{x}), y)].
$$

Now, this is an unrealistic idea. We cannot possibly expect to find the optimal function $f^*$ considering how large $\mathscr{F}$ is. So we need to find a function $f$ that is close to $f^*$, and we will do this through approximation.

Let's say we have a sample $\mathbb{D} = \{(\textbf{x}_1, y_1), \dots, (\textbf{x}_N, y_N) \}$ drawn from $\mathscr{X}\times\mathscr{Y}$. We can estimate the expectation $\mathbb{E}_{(\textbf{x}, y)\sim P}[\mathscr{L}(f(\textbf{x}), y)]$ by taking the average of the loss function $T(f) = \frac{1}{N}\sum_{i=1}^N \mathscr{L}(f(\textbf{x}_i), y_i)$. Thus, we have

$$
\hat{f} \in \text{argmin}_{f\in\mathscr{F}}T(f) = \text{argmin}_{f\in\mathscr{F}}\frac{1}{N}\sum_{i=1}^{N}\mathscr{L}(f(\textbf{x}_i), y_i).
$$

We use $\hat f$ to approximate $f^*$. Let’s write $\mathbf{u}_k = (f_k(\textbf{x}_1),\dots,f_k(\textbf{x}_N))$ for our current predictions and think of $T$ as a function of these $N$ values. A gradient descent step would give us

$$
\mathbf{u}_{k+1}^{\text{ideal}} = \mathbf{u}_k - \alpha_k N\nabla T(\mathbf{u}_k),
$$

where $\alpha_k > 0$ is the learning rate. I’ve included the factor of $N$ to cancel the $1/N$ in the average loss. For $\mathscr{L}(u,y)=\tfrac12(y-u)^2$, the negative derivative of each point’s loss is just $y-u$. These are the same residuals we saw above!

:::boosting{view="rate"}
:::

Now, as mentioned above, finding $f^*$ directly is virtually impossible. We know which direction we want to go at our $N$ training points, but we still need a function that works on new data. So we fit a tree $t_{k+1}$ to the negative derivatives of the individual losses, often called pseudo-residuals,

$$
r_{ik} = -\left.\frac{\partial \mathscr{L}(u,y_i)}{\partial u}\right|_{u=f_k(\textbf{x}_i)}.
$$

For squared error, we can now update our model by taking $f_{k+1}=f_k+\alpha_k t_{k+1}$. For other losses, we can also choose the value in each leaf to minimize the loss there before taking the step.

In my blog post about random forests, I mentioned how we can use bagging and attribute bagging to grow trees independently. With gradient boosting, each tree depends on the predictions of all the trees before it.

### AdaBoost

AdaBoost is a good example of how boosting works for classification. The idea behind AdaBoost is that we have a set of data $\mathbb{D} = \{(\textbf{x}_1, y_1), \dots, (\textbf{x}_N, y_N) \}$, where $y_i\in\{-1, 1\}$ (not $\{0,1\}$), and a loss function $\mathscr{L}(f(\textbf{x}), y) = e^{-yf(\textbf{x})}$ (which is the exponential loss function). We can then define $T$ to be (where $\hat{y}_i=f_k(\textbf{x}_i)$ is a score whose sign gives the predicted class)

$$
T(f_k) = \frac{1}{N}\sum_{i=1}^N \mathscr{L}(f_k(\textbf{x}_i), y_i) =  \frac{1}{N}\sum_{i=1}^N \mathscr{L}(\hat{y}_i, y_i) = \frac{1}{N}\sum_{i=1}^N \exp(-\hat{y}_i y_i)
$$

Taking the negative derivative of the average loss with respect to one score gives us

$$
-\frac{\partial T}{\partial \hat{y}_i}
= \frac{1}{N} y_i \exp(-\hat{y}_i y_i).
$$

So what happens when we get a prediction wrong? The product $\hat{y}_i y_i$ is negative, and the exponential gets larger. The more confidently we get it wrong, the more weight that point gets!

In discrete AdaBoost, we start with $f_0=0$, so all points have the same weight. At each round, we give point $i$ a weight proportional to $\exp(-y_i f_k(\textbf{x}_i))$ and normalize the weights to sum to one. We then fit a classifier $h_{k+1}$ that predicts $-1$ or $1$ to minimize the weighted classification error $\epsilon_k$.

For $0<\epsilon_k<1/2$, the step that minimizes the exponential loss along this direction is

$$
\beta_k=\frac{1}{2}\log\left(\frac{1-\epsilon_k}{\epsilon_k}\right).
$$

Now, updating our model, we have

$$
f_{k+1} = f_k + \beta_k h_{k+1}.
$$

With this step, the points the new classifier missed get half of the total weight going into the next round. We can repeat this process until we have a good approximation of $f^*$.

:::boosting{view="weights"}
:::

### Gradient Boosting vs Random Forests in Python

Now with this understanding of gradient boosting and AdaBoost, let's compare gradient boosting to random forests in python. Let's begin by importing the necessary libraries.

:::code-tabs{wrap="true"}
```python
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
```
:::

For this example, we will use the [Olivetti faces dataset](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.fetch_olivetti_faces.html#sklearn.datasets.fetch_olivetti_faces) from sklearn. So let's load this dataset in and visualize a few of the faces.

:::code-tabs{wrap="true"}
```python
from sklearn.datasets import fetch_olivetti_faces
import matplotlib.pyplot as plt

# Load in the data
faces_X, faces_y = fetch_olivetti_faces(return_X_y=True, shuffle=True, random_state=1)

# Visualize the first 4 faces
fig, axes = plt.subplots(1, 4, figsize=(10, 5), dpi=100)
for i, ax in enumerate(axes):
    ax.imshow(faces_X[i].reshape(64, 64), cmap='gray')
    ax.set_title(f'Person {faces_y[i]}')
    ax.axis('off')
plt.show()
```
:::

<figure>
    <img src="/media/blog/gradient-boosting/few-faces.png" alt="The first 4 faces in the Olivetti faces dataset." />
    <figcaption>The first 4 faces in our shuffled Olivetti faces dataset.</figcaption>
</figure>

Now that we have our data loaded in, let's split it into training and testing sets.

:::code-tabs{wrap="true"}
```python
from sklearn.model_selection import train_test_split

# Split the data into training and testing sets
X_train, X_test, y_train, y_test = train_test_split(faces_X, faces_y, test_size=0.2, random_state=1)
```
:::

We can now initialize and fit our two models. We’ll set `n_estimators=100` for both and time how long it takes to fit each model. That gives us 100 trees in the random forest and 100 boosting stages in the gradient boosting model. With 40 classes, [scikit-learn fits one tree per class at each stage](https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.GradientBoostingClassifier.html), so that’s 4,000 trees in all for gradient boosting. Starting with initialization,

:::code-tabs{wrap="true"}
```python
# Initialize the models
gbc = GradientBoostingClassifier(n_estimators=100, random_state=1)
rf = RandomForestClassifier(n_estimators=100, random_state=1)
```
:::

Now, let's fit our models and time how long it takes to fit each model, starting with the gradient boosting model.

:::code-tabs{wrap="true"}
```python
%%timeit
gbc.fit(X_train, y_train)
>>> 10min 36s ± 1.89 s per loop (mean ± std. dev. of 7 runs, 1 loop each)
```
:::

Now, let's fit our random forest model and time how long it takes to fit.

:::code-tabs{wrap="true"}
```python
%%timeit
rf.fit(X_train, y_train)
>>> 1.36 s ± 4.24 ms per loop (mean ± std. dev. of 7 runs, 1 loop each)
```
:::

As we can see, the random forest model took ***significantly*** less time to train than the gradient boosting model. Averaging over seven runs, it took 10 minutes and 36 seconds per fit for the gradient boosted model and 1.36 seconds per fit for the random forest model. Now, just because training the random forest took less time does not mean the random forest model is better than the gradient boosting model. So let's see how well each model performs on the test set. We have

:::code-tabs{wrap="true"}
```python
gbc.score(X_test, y_test)
>>> 0.5375
```
:::

:::code-tabs{wrap="true"}
```python
rf.score(X_test, y_test)
>>> 0.9125
```
:::

:::boosting{view="faces"}
:::

Now, this is interesting. The random forest model took significantly less time to train, and it performed better on the test set. This is not to say that gradient boosting is bad. In fact, gradient boosting is a very powerful technique. However, it is important to understand that gradient boosting is not always the best choice for classification tasks. In this case, random forests outperformed gradient boosting. In other cases (such as on the Fashion-MNIST dataset), I have seen gradient boosting outperform random forests. Gradient boosting should simply be another tool in your toolbox that you can use when you need it!

Also, gradient boosting is pretty obsolete now. It was a great technique when it was first introduced, but now algorithms such as XGBoost and LightGBM are much better and faster than gradient boosting. I’ve since written a [blog post about XGBoost](/blog/xgboost).

### Conclusion

In this article, we talked about the math behind gradient boosting and talked a bit about using AdaBoost for classification. We discussed the why boosting is a good idea, and compared gradient boosting and random forests in Python! I hope that through this article, you now understand gradient boosting especially because of its importance in laying the foundation for other boosting algorithms. If you want to see the code used in this article, you can find it on my [Github](https://github.com/dylanskinner65/dylanskinner65.github.io/blob/main/public/media/blog/gradient-boosting/gradient-boosting.ipynb). I hope you delve deeper into gradient boosting on your data science and machine learning journey!
