---
slug: "xgboost"
title: "A Gentle Introduction and Mathematical Foundations of XGBoost"
date: "2024-01-31"
description: "XGBoost is a powerful machine learning algorithm that is used in many data science competitions, combining ideas from gradient boosting, random forests, and other important topics."
quote: "XGBoost"
quoteAuthor: "Bojan Tunguz"
category: "Math & ML"
---

:::xgboost{view="index"}
:::

When it comes to the current machine learning landscape, XGBoost is king. If you look at the top solutions for just about any Kaggle competition, the winner will most likely be using XGBoost. XGBoost is a powerful machine learning algorithm that combines ideas from gradient boosting, random forests, and other important topics. In this blog post, we'll discuss the math behind XGBoost, exploring its inner workings and understanding how it stands out among other machine learning algorithms. We'll also shed light on the importance of regularization and draw comparisons between XGBoost, gradient boosting, and random forests through a practical Python example.

Note, this blog post builds off of my previous blog posts about [decision trees](/blog/decision-trees), [random forests](/blog/random-forests), and [gradient boosting](/blog/gradient-boosting). If you are unfamiliar with these topics, I recommend reading those blog posts first.

Additionally, this blog post is **very** math heavy. If you are more interested in the implementation of XGBoost and seeing how it compares against random forests and gradient boosted trees, I would recommend skipping to the [Python Example](#python-example) section.

<figure>
    <img src="/media/blog/xgboost/xgboost-logo.png" alt="XGBoost logo." />
</figure>

### Newton Boosted Trees

To begin, let's talk about Newton boosted trees. Newton boosted trees are a special case of gradient boosted trees that use Newton's method to find the optimal weights for each tree. This is the main idea behind XGBoost.

The main idea of XGBoost is to use the idea of Newton's method to express the objective function $T$ in terms of a sum over the leaves of the trees. Note, we will actually be getting the quadratic approximation of $T$ instead of the actual $T$ itself. This is because the quadratic approximation of $T$ is much easier to work with. We will see this come into play, especially in the proofs.

Recall in my blog post about [gradient boosted trees](/blog/gradient-boosting), we fit a tree to the negative gradients of the loss. With Newton boosting, we use a quadratic approximation of our objective function $T$ to choose splits and leaf weights. Since the quadratic approximation is a key idea in Newton's method, we call this Newton boosted trees.

Now, using Newton's method has some pros and cons. One pro is that Newton's method can be much faster than gradient descent. If we start close enough to a minimum, Newton's method can converge quadratically, while gradient descent with a suitable fixed step size typically converges linearly. Here I'm assuming the Hessian is positive definite at the minimum and varies smoothly nearby.

Let's bring back the $6$ patients from my [decision trees post](/blog/decision-trees). Of these, $4$ had a heart attack and $2$ didn't. Suppose we start with just one leaf, so everyone gets the same score $s$. With exponential loss, our total loss is $4e^{-s}+2e^s$. Where should we step next?

:::xgboost{view="newton"}
:::

However, Newton's method also needs second derivatives. For a dense Hessian, solving the system of $n$ linear equations for the Newton step can take $O(n^3)$ operations. So, while Newton's method can converge in fewer steps, each step can be much more expensive.

The nice thing, however, is that our loss is a sum of individual losses. Changing the score for one data point doesn't change the loss for any other point. So the Hessian with respect to those scores is diagonal. We only need one second derivative per point, and we never have to build the full matrix! Let's dive into that, reviewing first a few important pieces of terminology.

### Minimizing Quadratics Without the Full Hessian

For simplicity, let's take a full step. Recall that our updated function is $f_{k+1} = f_k + t_{k+1}$, where $f_k$ is the sum of the previous trees $\sum_{j=1}^k t_j$ and $t_{k+1}$ is our new tree. When evaluated at some specific data point $\textbf{x}_i$, we have $f_{k+1}(\textbf{x}_i) = \hat{y}_i^{k+1} = \hat{y}_i^k + t_{k+1}(\textbf{x}_i)$.

To minimize our quadratic function without the full Hessian, we need to take the quadratic approximation of our loss function $\mathscr{L}((f_k + t_{k+1})(\textbf{x}_i), y_i)$. The best way to do this is to use a Taylor series expansion around $t_{k+1}(\textbf{x}_i) = 0$ to get a resulting polynomial of degree $2$. To save ourselves a little notation, let $s_i=f_k(\mathbf{x}_i)$ be the current score, $u_i=t_{k+1}(\mathbf{x}_i)$ the proposed update, and $L_i(u)=\mathscr L(s_i+u,y_i)$. This will result in

$$
\small{L_i(u_i)\approx L_i(0)+L_i'(0)u_i+\tfrac12 L_i''(0)u_i^2.}
$$

While this looks quite messy, it is simply the Taylor expansion learned about in calc $2$. If this is unfamiliar to you, I recommend checking out [this blog post](https://math.libretexts.org/Bookshelves/Calculus/Calculus_3e_(Apex)/08%3A_Sequences_and_Series/8.08%3A_Taylor_Series) on Taylor/Maclaurin series.

You might also be asking yourself, 'why are we using the second order Taylor series expansion instead of any other order'. That is a valid question! Ultimately, it comes down to the second order expansion seems to work well and is not too computationally expensive!

Since we are minimizing this objective function, we do not care about any constant terms, so we can drop them. Let's call the slope $g_i=L_i'(0)$ and the curvature $h_i=L_i''(0)$. This leaves us with

$$
g_i u_i + \tfrac12 h_i u_i^2.
$$

Now, don't let notation fool you. $u_i = t_{k+1}(\textbf{x}_i)$ is a *variable*, the same as $x$ is a variable in $f(x) = x^2$.

With this in mind, we are trying to find the tree $t_{k+1}$ that minimizes

$$
\small{\widetilde T=\sum_{i=1}^N \left(g_i u_i+\tfrac12 h_i u_i^2\right)+R(t_{k+1}).}
$$

Where $R(t_{k+1})$ is the contribution of tree $t_{k+1}$ to our regularization term.

Note, the summation occurs simply because we are doing this for each data point in our dataset. We add the regularization term just once for the whole tree. The previous equation is what we are minimizing for one data point, while this equation is what we are minimizing for all data points!

### Example of Quadratic Approximation: Exponential Loss

Let's work through an example of the math shown above using the exponential loss function with $y_i\in\{-1,1\}$

$$
\small{\mathscr{L}(f(\textbf{x}_i), y_i) = \exp(-y_i f(\textbf{x}_i)).}
$$

(We will be evaluating each derivative at an update of $u=0$, keeping the current score $s_i$ fixed, so keep that in mind!)

Replacing $f(\textbf{x}_i)$ with $s_i+u$, where $u$ is the proposed update at $\textbf{x}_i$, we get

$$
L_i(u)=e^{-y_i(s_i+u)}=e^{-y_i s_i}e^{-y_i u}.
$$

Before getting the Taylor series expansion, let's first compute the first and second derivatives of $\mathscr{L}$. The first derivative is given by

$$
L_i'(u)=-y_i e^{-y_i(s_i+u)}.
$$

Evaluating this derivative at $t_{k+1}(\textbf{x}_i) = 0$, we get

$$
g_i=L_i'(0)=-y_i e^{-y_i s_i}.
$$

Similarly, taking the second derivative of $\mathscr{L}$, we get

$$
L_i''(u)=y_i^2 e^{-y_i(s_i+u)}.
$$

Evaluating this derivative at $t_{k+1}(\textbf{x}_i) = 0$, we get

$$
h_i=L_i''(0)=y_i^2 e^{-y_i s_i}.
$$

How far can we move before our approximation starts to break down? Let's try it for patients $3$ and $4$.

:::xgboost{view="taylor"}
:::

We can now easily express our quadratic approximation of the objective as

$$
\small{\begin{aligned}
\widetilde T&=\sum_{i=1}^N e^{-y_i s_i}\left(-y_i u_i+\tfrac12 y_i^2 u_i^2\right)\\
&\quad+R(t_{k+1}).
\end{aligned}}
$$

### Writing this in Terms of Tree Leaves

Now, we want to write this in terms of the leaves of the tree. Let's define a few functions real quick. Let $q:\mathbb{R}^d\to L$ be a function that maps a point $\textbf{x}_i$ to the leaf $\ell$ that it falls into, and let $\textbf{w}:L\to\mathbb{R}$ be a function that maps a leaf $\ell$ to a weight $w$. With these new functions, we can write $t_{k+1}(\textbf{x}_i)$ as $\textbf{w}(q(\textbf{x}_i))$.

Writing $q_i=q(\mathbf{x}_i)$ and $w_\ell=\textbf{w}(\ell)$ for short, we have $u_i=w_{q_i}$. Now, we can rewrite our quadratic approximation as

$$
\small{\widetilde T=\sum_{i=1}^N\left(g_i w_{q_i}+\tfrac12 h_i w_{q_i}^2\right)+R(t_{k+1}).}
$$

For each of our leaves $\ell \in L$, we can define the set $I_{\ell} = \{i \;|\; q(\textbf{x}_i) = \ell\}$ to be the set of indices $i$ where $\textbf{x}_i$ falls into leaf $\ell$ in tree $t_{k+1}$. We can now rewrite our quadratic approximation $\widetilde{T}$ as

$$
\small{\begin{aligned}
\widetilde T&=\sum_{i=1}^N\left(g_i w_{q_i}+\tfrac12 h_i w_{q_i}^2\right)\\
&\quad+\gamma |L|+\tfrac{\lambda}{2}\sum_{\ell\in L}w_\ell^2.
\end{aligned}}
$$

Where the last two terms come from the regularization term $R(t_{k+1})$. The first term, $\gamma|L|$, is the cost of all the leaves in our tree, at $\gamma$ per leaf. The second term, $\frac{1}{2}\lambda\sum_{\ell\in L}w_{\ell}^2$, is the cost of the weights of our tree. Note, $\gamma$ and $\lambda$ are hyperparameters that control the strength of regularization.

This can "simplify", however, into

$$
\small{\widetilde T=\sum_{\ell\in L}\sum_{i\in I_\ell}\left(g_i w_\ell+\tfrac12 h_i w_\ell^2\right)+R(t_{k+1}).}
$$

This is because we can group the terms by leaf $\ell$ and then sum over all the leaves. But, if we look at the terms inside the parentheses, the weight is the same for every point in a leaf. This means we can rewrite our quadratic approximation $\widetilde{T}$ as

$$
\small{\begin{aligned}
\widetilde T&=\sum_{\ell\in L} w_\ell\left(\sum_{i\in I_\ell}g_i\right)\\
&\quad+\tfrac12\sum_{\ell\in L}w_\ell^2\left(\sum_{i\in I_\ell}h_i\right)\\
&\quad+R(t_{k+1}).
\end{aligned}}
$$

If we let $F_\ell=\sum_{i\in I_\ell}g_i$ and $H_\ell=\sum_{i\in I_\ell}h_i$, we can rewrite our quadratic approximation of the objective as

$$
\small{\widetilde T=\sum_{\ell\in L}\left(w_\ell F_\ell + \tfrac12(H_\ell+\lambda)w_\ell^2+\gamma\right).}
$$

### Finding the Optimal Weights and Objective

With the tree structure $q$ fixed, we now seek to find the optimal weights $\textbf{w}^*$ that minimize our quadratic approximation $\widetilde{T}$ derived above. As long as $H_\ell+\lambda>0$ for each leaf, each quadratic opens upward. We can find its minimum by taking the derivative and setting it equal to zero.

We start with the contribution from one leaf

$$
\small{Q_\ell(w_\ell)=w_\ell F_\ell + \tfrac12(H_\ell+\lambda)w_\ell^2+\gamma.}
$$

Taking the derivative with respect to $w_{\ell}$, we get

$$
Q_\ell'(w_\ell)= F_\ell+(H_\ell+\lambda)w_\ell.
$$

Setting this equal to zero and solving for $w_{\ell}$, we get

$$
\small{\begin{aligned} F_\ell+(H_\ell+\lambda)w_\ell &=0\\(H_\ell+\lambda)w_\ell &=-F_\ell.\end{aligned}}
$$

This gives us that our optimal weights are given by

$$
w_\ell^*=\frac{-F_\ell}{H_\ell+\lambda}.
$$

What does that look like for our $6$ patients? Let's split on chest pain and compare the best weight for each leaf with the weight we'd get by keeping everyone together.

:::xgboost{view="leaf"}
:::

Now, we can plug this back into our quadratic approximation. Let's write $D_\ell=H_\ell+\lambda$ for the denominator.

$$
\small{\begin{aligned}
Q_\ell(w_\ell^*)&=-\frac{F_\ell^2}{D_\ell}+\frac{D_\ell}{2}\left(\frac{-F_\ell}{D_\ell}\right)^2+\gamma\\[5pt]
&=-\frac{F_\ell^2}{D_\ell}+\frac{F_\ell^2}{2D_\ell}+\gamma\\[5pt]
&=\gamma-\frac{F_\ell^2}{2D_\ell}.
\end{aligned}}
$$

Summing over all the leaves gives us $\sum_{\ell\in L}\gamma=\gamma|L|$. Thus, for a fixed tree structure, the value of our approximate objective at the optimal weights is

$$
\small{\widetilde T^*(q)=\sum_{\ell\in L}\left(\gamma-\frac{F_\ell^2}{2(H_\ell+\lambda)}\right).}
$$

So is it worth splitting a leaf? We can compare the score of the tree before and after the split. If the score goes down, the improvement is enough to pay for the extra leaf!

In my decision trees post, chest pain was the best question to ask first. Would we ask the same question again? Try switching from the first tree to the next one below.

:::xgboost{view="gain"}
:::

### Comparing the Cost Functions of XGBoost, Random Forests, and Gradient Boosted Trees

Before getting into our Python example, let's first look at the cost functions of XGBoost, random forests, and gradient boosted trees.

Recall from my blog post about [decision trees](/blog/decision-trees) that one way to build our trees is to use the Gini index as our cost function. The Gini index is a good cost function for building random forests and is given by

$$
\small{\begin{aligned}
G_{\mathbb D_\ell}&=1-\sum_{c\in\mathscr{Y}}p_{\ell,c}^2,\\
p_{\ell,c}&=\frac{1}{N_\ell}\sum_{(\mathbf{x}_i,y_i)\in\mathbb D_\ell}\indicator_{(y_i=c)}.
\end{aligned}}
$$

Here $p_{\ell,c}$ is the fraction of observations in leaf $\ell$ with class $c$. For gradient boosted trees, we want to minimize the average loss

$$
T(f)=\frac1N\sum_{i=1}^N \mathscr{L}(f(\mathbf{x}_i),y_i).
$$

If we could update each score individually, we'd take a step from $s_i$ to $s_i-\alpha_k g_i$. Here $\alpha_k$ is the learning rate, with the factor $1/N$ absorbed into it. But what happens when we get a new data point? We need a function we can evaluate there too!

So we fit a tree to the negative gradients of the individual losses, giving us $t_{k+1}(\mathbf{x}_i)\approx -g_i$. Now, we can update our model by

$$
f_{k+1}=f_k+\alpha_k t_{k+1}.
$$

(For more information, check out my blog post about [gradient boosted trees](/blog/gradient-boosting)).

And of course, the score for a fixed tree structure $q$ in XGBoost, after minimizing our quadratic approximation over the leaf weights, is given by

$$
\small{\widetilde T^*(q)=\sum_{\ell\in L}\left(\gamma-\frac{F_\ell^2}{2(H_\ell+\lambda)}\right).}
$$

<a id="python-example"></a>

### Python Example

In the example above we used exponential loss to work through the math. Here we'll switch to multiclass classification. For this example, we will be using the same dataset that we used in my blog post about [gradient boosting](/blog/gradient-boosting), the [Olivetti Faces data](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.fetch_olivetti_faces.html#sklearn.datasets.fetch_olivetti_faces). Let's start off by importing XGBoost and this dataset.

:::code-tabs{notebook="true"}
```python
import xgboost as xgb
from sklearn.datasets import fetch_olivetti_faces
```
:::

Now, let's load in the data and split it into training and testing sets.

:::code-tabs{notebook="true"}
```python
# Import train test split
from sklearn.model_selection import train_test_split

# Load in the data
faces_X, faces_y = fetch_olivetti_faces(return_X_y=True, shuffle=True, random_state=1)

# Perform train test split
X_train, X_test, y_train, y_test = train_test_split(faces_X, faces_y, test_size=0.20, random_state=1)
```
:::

Now, let's create our XGBoost model. We will use the `xgb.XGBClassifier()` class to create our model. We will use the default parameters, but do specify `objective="multi:softmax"` (because this is a multiclass classification problem).

:::code-tabs{notebook="true"}
```python
# Create the model
xgb_classifier = xgb.XGBClassifier(objective="multi:softmax", random_state=1)
```
:::

Just like we did in the [gradient boosting](/blog/gradient-boosting) article, we will fit our model, timing how long it takes to train.

:::code-tabs{notebook="true"}
```python
%%timeit
xgb_classifier.fit(X_train, y_train)
>>> 15.1 s ± 708 ms per loop (mean ± std. dev. of 7 runs, 1 loop each)
```
:::

We see it took $15.1$ seconds. Now, we will evaluate our model on the test set.

:::code-tabs{notebook="true"}
```python
# Evaluate the model
xgb_classifier.score(X_test, y_test)
>>> 0.7625
```
:::

Comparing the results of XGBoost, gradient boosting, and random forests on the same split, we have the following times averaged over seven runs.

| Model | Mean time per fit | Accuracy |
| :--- | :--- | :--- |
| XGBoost | $15.1\,\mathrm{s}$ | $76.25\%$ |
| Gradient Boosting | $10\,\mathrm{min}\;36\,\mathrm{s}$ | $53.75\%$ |
| Random Forests | $1.36\,\mathrm{s}$ | $91.25\%$ |

:::xgboost{view="faces"}
:::

Clearly Random Forests is the best option on this split, which is a bit of a surprise! This is not always the case.

In a previous project I participated in where we tried to [predict taxi duration times](https://github.com/jeffxhansen/NYC_Taxi_Trip_Duration/blob/main/NYC%20Taxi%20Duration%20Prediction.ipynb), we found that XGBoost was the best model and random forests was second best. Thus, it is important to try different models and different model parameters to find the best model for your data!

### Conclusion

In this article, we went deep into the math behind Newton boosted trees, the backbone of XGBoost. We discussed how to find the optimal leaf weights for a given tree without forming the full Hessian, and how avoiding overfitting is built into the cost function. We then went through an example of implementing XGBoost in Python and compared it to gradient boosting and random forests. I hope that through this article, you now understand XGBoost especially why it is so successful (which most people don't)! If you want to see the code used in this article, you can find it on my [Github](https://github.com/dylanskinner65/dylanskinner65.github.io/blob/main/public/media/blog/xgboost/xgboost.ipynb). I hope that you choose to try out XGBoost in your next project!
