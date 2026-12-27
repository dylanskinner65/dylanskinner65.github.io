---
slug: "unconstrained-opt"
title: "The Basics of Unconstrained Optimization"
date: "2024-03-27"
description: "In this blog post we discuss the basics of unconstrained optimization."
quote: "If you optimize everything, you will always be unhappy."
quoteAuthor: "Donald Knuth"
category: "Algorithms & Optimization"
---

:::optimization{view="index"}
:::

Behind important things like machine learning, finance, and operations research lies an important concept: optimization. Optimization is the process of finding the best solution to a problem from all possible solutions. In this blog post, we will discuss the basics of unconstrained optimization, a fundamental concept in optimization theory. We will specifically discuss a few necessary and sufficient conditions for optimality, and consider a few examples.

Let’s start with a function of one variable. Suppose we are at $x=1$.

:::optimization{view="minima"}
:::

### Some Important Definitions

Throughout this blog post, we will be working with a function $f: \Omega \rightarrow \mathbb{R}$, where $\Omega\subseteq \mathbb{R}^n$ is an open set. We are working with unconstrained optimization since we have no other constraints on $\mathbf{x}$ in $\Omega$.

It is first important to define what it means for a value to be a minimizer. If we have our function $f$ as defined above, then we say a point $\mathbf{x}^*\in\Omega$ is a minimizer of $f$ if $f(\mathbf{x}^*) \leq f(\mathbf{x})$ for all $\mathbf{x}\in\Omega$. In this case, we call $f(\mathbf{x}^*)$ the minimum value of $f$.

Since we compared $f(\mathbf{x}^*)$ with the value of $f$ at *every* point in $\Omega$, we call $\mathbf{x}^*$ a *global minimizer*. If we only require the inequality to hold in some neighborhood of $\mathbf{x}^*$, we call it a *local minimizer*.

Going back to our example with the two different depths, $x=1$ is a local minimizer. However, $f(1)=0.8$ and $f(-1)=0$. If we give the two valleys equal depths, $-1$ and $1$ are both global minimizers.

As mentioned above, it is very possible to have multiple minimizers of a function. It is typical to denote the set of all minimizers of $f$ as

$$
\small{\underset{\mathbf{x}\in\Omega}{\operatorname{argmin}}\ f(\mathbf{x})
=\{\mathbf{x}\in\Omega\mid f(\mathbf{x})\leq f(\mathbf{y})\ \forall\mathbf{y}\in\Omega\}.}
$$

Of course, if this is a set with one element, then we say the minimizer is unique. It should also be mentioned that, by definition, this set will contain only minimizers that yield the global minimum value. 

### Necessary and Sufficient Conditions for Optimality

With these basic definitions and ideas under our belt, we can now discuss some necessary and sufficient conditions for optimality. We begin with the first-order necessary condition for optimality.

#### First-Order Necessary Condition (FONC)

Suppose we are at the point $\mathbf{p}=(1,0)$ in the domain of $f(x,y)=x^2+y^2$. If we can find a direction that takes us downhill, then we can go ahead and rule out $\mathbf{p}$ as a local minimizer.

:::optimization{view="direction"}
:::

In general, if $f$ is differentiable and $\mathbf{x}^*$ is a local minimizer of $f$, then $Df(\mathbf{x}^*) = \mathbf{0}^T$.

To see this, let's suppose that we have a point $\mathbf{x}^*$ that is a local minimizer of $f$, but $Df(\mathbf{x}^*) \neq \mathbf{0}^T$. If this is true, then we can define a unit vector

$$
\mathbf{q}=-\frac{\nabla f(\mathbf{x}^*)}{\lVert\nabla f(\mathbf{x}^*)\rVert}.
$$

Recall that $\nabla f(\mathbf{x}^*)=Df(\mathbf{x}^*)^T$. The vector $\mathbf{q}$ points in the direction of steepest descent we just saw. Since $\mathbf{x}^*$ is a local minimizer, for all sufficiently small $t>0$ we have

$$
\frac{f(\mathbf{x}^*+t\mathbf{q})-f(\mathbf{x}^*)}{t}\geq 0.
$$

However, by the definition of the directional derivative, taking the limit as $t$ approaches $0$ from the right gives us

$$
\begin{aligned}
0&\leq Df(\mathbf{x}^*)\mathbf{q}\\
&=-\lVert\nabla f(\mathbf{x}^*)\rVert<0,
\end{aligned}
$$

which is a contradiction. Thus, we must have that $Df(\mathbf{x}^*) = \mathbf{0}^T$.

With this in mind, we know that a point can only be a local minimizer if the derivative of the function at that point is zero. That is not to say that every point where the derivative is zero is a local minimizer, but a point is certainly not a local minimizer if the derivative is not zero.

(While the FONC has a very simple statement, it should be noted that it is not always easy to verify $Df(\mathbf{x}) = 0$. This is important to keep in mind.)

#### Second-Order Necessary Condition (SONC)

In addition to the first-order necessary condition, we can also consider the second-order necessary condition. This condition is a little more involved, but it is still important to consider.

For the rest of this post, we will assume that $f$ is twice continuously differentiable. For second-order conditions, we utilize what is called the Hessian or second-derivative matrix. The entry in row $i$ and column $j$ of the Hessian of $f$ is

$$
\left[D^2f(\mathbf{x})\right]_{ij}
=\frac{\partial^2 f}{\partial x_i\partial x_j}(\mathbf{x}).
$$

For example, if we have a function of two variables, our Hessian is

$$
D^2 f(x,y)=\begin{bmatrix}
f_{xx} & f_{xy}\\
f_{yx} & f_{yy}
\end{bmatrix}.
$$

With this in mind, the SONC tells us that if $\mathbf{x}^*$ is a local minimizer of $f$, then the Hessian $D^2f(\mathbf{x}^*)$ is positive semidefinite (also denoted $D^2f(\mathbf{x}^*) \succeq 0$). Now, the term positive semidefinite might be new to you, but it simply means that all the eigenvalues of the matrix are nonnegative ($\lambda \geq 0$ for all $\lambda\in\sigma(D^2f(\mathbf{x}^*))$).

Rather than dive into the proof (which is not very exciting to me), let's instead consider an example. Consider the function $f(x, y) = -4x^2 - 2y^2$. The first derivative of the function is defined as $Df(x, y) = \begin{bmatrix} -8x, & -4y \end{bmatrix}$. We can easily see that the only place where $Df(x,y) = 0$ is at the origin $(0,0)$. So the origin is the only point that *could* be a local minimizer (though not guaranteed). The second derivative of the function is defined as

$$
\small{D^2f(x, y) = \begin{bmatrix} -8 & 0 \\ 0 & -4 \end{bmatrix}.}
$$

In this case, the eigenvalues of the Hessian are $-8$ and $-4$, which are both negative. Thus, our Hessian matrix is negative definite everywhere, so we can conclude the origin is not a local minimizer. This is of course a toy example and can be easily verified by graphing the function (see below). But the idea is important.

:::optimization{view="stationary"}
:::

#### Second-Order Sufficient Condition (SOSC)

Now, up to this point, we have only discussed necessary conditions for optimality. That is, we have only discussed conditions that, if a point $\mathbf{x}^*$ is a local minimizer, then those conditions are true. We will now discuss a sufficient condition for optimality, namely the second-order sufficient condition.

The second-order sufficient condition (SOSC) tells us that if $\mathbf{x}^*\in\Omega$ is a point such that $Df(\mathbf{x}^*) = \mathbf{0}^T$ and $D^2f(\mathbf{x}^*)$ is positive definite (denoted $D^2f(\mathbf{x}^*) \succ 0$), then $\mathbf{x}^*$ is a *strict* local minimizer of $f$. (This idea of positive definite is similar to positive semidefinite, but all the eigenvalues are positive.)

We should note that this sufficiency condition does not say anything about the point $\mathbf{x}^*$ being a global minimizer. It only says that if the conditions are met, then $\mathbf{x}^*$ is a local minimizer.

Now, we made what might seem like a very small change. We went from requiring the eigenvalues to be nonnegative to requiring them to be positive. Let's see what happens when we let one of them be $0$.

:::optimization{view="hessian"}
:::

Consider $f(x,y)=x^2+y^4$ and $g(x,y)=x^2-y^4$. At the origin, both functions have the same first and second derivatives. However, if we let $x=0$, we get $f(0,y)=y^4$ and $g(0,y)=-y^4$. The origin is a strict minimizer of $f$ and a saddle point of $g$. This is why we can't make a decision using the Hessian alone in this case.

Let's see SOSC in action with a fun example.

### The Rosenbrock Function

We will show the power of the SOSC with the Rosenbrock function. The Rosenbrock function is often used as a test function for optimization algorithms because of how difficult it is to find the simple minimizer numerically. This difficulty arises from the fact that the function has a very flat valley that the optimizer must traverse to find the minimum. We define the Rosenbrock function to be $f(x,y) = (1-x)^2 + 100(y-x^2)^2$. Try changing $y$ while holding $x$ fixed. Then, follow the valley.

:::optimization{view="valley"}
:::

Let's do some math to get the local minimizer! Recall that SOSC tells us that if $Df(\mathbf{x}^*) = \mathbf{0}^T$ and $D^2f(\mathbf{x}^*) \succ 0$, then $\mathbf{x}^*$ is a local minimizer. So, let's start by getting some derivatives. Setting the two entries of the derivative equal to zero gives us

$$
\begin{aligned}
-2(1-x)-400x(y-x^2)&=0,\\
200(y-x^2)&=0.
\end{aligned}
$$

Solving the second equation, we get $y = x^2$. This is the same curve we followed in Figure $5$! Plugging this into the first equation, we get

$$
-2(1-x)=0\implies x=1.
$$

Since $y = x^2$ and $x=1$, we have $y=1$. Thus, our candidate point (or *critical point*) is $(1,1)$. Now, let's find the Hessian of the Rosenbrock function. The Hessian is

$$
\small{D^2f(x, y) = \begin{bmatrix} 2 - 400y + 1200x^2 & -400x \\ -400x & 200 \end{bmatrix}.}
$$

Evaluating our Hessian at $(1,1)$, we get

$$
D^2f(1,1)=\begin{bmatrix}802 & -400\\-400 & 200\end{bmatrix}.
$$

We can now check if $D^2f(1,1)$ is positive definite by looking at the eigenvalues. Using a computational solver, we get

$$
\begin{aligned}
\lambda_{1,2}&=501\pm\sqrt{250601}\\
&\approx 1001.601,\ 0.399.
\end{aligned}
$$

Since both of these are positive, $D^2f(1,1)$ is positive definite. Thus, by SOSC, we have that $(1,1)$ is a local minimizer of the Rosenbrock function.

This is a very powerful result! Looking at the graph of the Rosenbrock function, it is very difficult to see that $(1,1)$ is a minimizer. But, by using the SOSC, we can see that it is indeed a local minimizer.

Of course, now that we know where to look, we can do a little better. Recall that

$$
f(x,y)=(1-x)^2+100(y-x^2)^2.
$$

Both terms are squares multiplied by positive constants. The only way we can get $0$ is if $x=1$ and $y=x^2$. So, in this particular example, we actually have a unique global minimizer.

### Conclusion

Unconstrained optimization is a very important concept in optimization theory. In this blog post, we discussed some necessary and sufficient conditions for optimality. We discussed the first-order necessary condition (FONC), the second-order necessary condition (SONC), and the second-order sufficient condition (SOSC). We also considered the Rosenbrock function as an example of how to use these conditions. Unconstrained optimization plays a huge role in many complex fields and is even the backbone of tools like gradient descent. (If you want to see how I built the original plots for this blog post, you can check them out [here](https://github.com/dylanskinner65/dylanskinner65.github.io/blob/main/public/media/blog/unconstrained-opt/unconstrained-opt.ipynb).)
