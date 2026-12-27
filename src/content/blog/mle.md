---
slug: "mle"
title: "Maximum Likelihood Estimation"
date: "2024-03-20"
description: "In this blog post we talk about maximum likelihood estimation and its importance in probability."
quote: "And when is there time to remember, to sift, to weigh, to estimate, to total?"
quoteAuthor: "Tillie Olsen"
category: "Math & ML"
---

:::mle{view="index"}
:::

Suppose I showed you two coins. One is a fair coin, and the other comes up heads $90\%$ of the time. I pick one of the coins, flip it twice, and get two heads.

I would imagine that most people would say that I picked the second coin. Now, suppose I flip the same coin one more time and get tails.

:::mle{view="compare"}
:::

What I find interesting about this is that there are twice as many heads as tails, and yet the fair coin gives us the larger probability. The probability of getting two heads followed by a tail with the fair coin is $0.125$, whereas with the other coin it is $0.081$.

Now, what if I hadn't told you that there were only two coins to pick from?

Maximum likelihood estimation (MLE) stands as a cornerstone in the realm of statistical inference, offering a powerful method for estimating the parameters of a probability distribution.

In this blog post, we will explore the concept of MLE, its mathematical underpinnings, and consider a few examples.

### What is Maximum Likelihood Estimation?

Maximum likelihood estimation is an estimation method used to find the parameter values of a probability distribution that maximize the likelihood of the observed data.

Let's go back to our example. Suppose the fourth flip was a head and the fifth flip was a tail. Let $\theta$ be the probability of getting heads on any given flip. Assuming the flips are independent, the probability of getting our particular sequence of heads and tails is just the product of the probabilities of each of the flips.

:::mle{view="factors"}
:::

Thus, for our particular sample we have

$$
L(\theta)=\theta^3(1-\theta)^2.
$$

Up to this point, $\theta$ was fixed and we were interested in the probability of a particular outcome. Now, let's fix the outcome and vary $\theta$.

:::mle{view="curve"}
:::

So, of all the coins I could have picked, the one that maximizes the likelihood of our original $5$ flips is the one that comes up heads $60\%$ of the time. This doesn't mean that I actually picked this coin. For all we know, I could have picked a fair coin.

Consider the following definition.

Let $X_1, X_2, \ldots, X_n$ be a random sample from a discrete distribution with probability mass function (p.m.f.) $g(x,\theta)$, where $\theta$ is the parameter of the distribution. If $\mathbf{x} = (x_1, \dots, x_n)$ is a draw from the sample, then the likelihood function is given by

$$
\begin{aligned}
L(\theta)&=P_\theta(X_1=x_1,\ldots,X_n=x_n)\\
&=\prod_{i=1}^n g(x_i,\theta).
\end{aligned}
$$

In the continuous case, the probability of getting any one particular value is $0$. For a random sample from a continuous distribution with probability density function (p.d.f.) $f(x,\theta)$, the likelihood is given by the joint density

$$
L(\theta)=\prod_{i=1}^n f(x_i,\theta).
$$

We define a value $\widehat{\theta}$ that maximizes $L(\theta)$ as a *maximum likelihood estimate of* $\theta$. The function $\widehat{\theta}(X_1,\dots,X_n)$ that gives us this estimate is called a *maximum likelihood estimator* of $\theta$.

### A Bernoulli Example

Let's consider a simple case where we have a random sample from a Bernoulli distribution. Recall that the p.m.f. for the Bernoulli distribution is given by

$$
g(x,\theta) = \theta^x(1-\theta)^{1-x}
$$

where $x \in \{0,1\}$ and $\theta \in [0,1]$, with $\theta$ unknown. In our example, a head corresponds to a $1$ and a tail corresponds to a $0$. If $\mathbf{x} = (x_1, \dots, x_n)$ is a draw from our distribution, then the likelihood of $\theta$ is given by

$$
L(\theta) = \prod_{i=1}^n \theta^{x_i}(1-\theta)^{1-x_i}.
$$

By the nature of products, this is equivalent to

$$
L(\theta) = \theta^{\sum_{i=1}^n x_i}(1-\theta)^{n-\sum_{i=1}^n x_i}.
$$

Working with $\sum_{i=1}^n x_i$ will be a little hairy, so define $\bar{x} = \frac{1}{n}\sum_{i=1}^n x_i$. Then we have

$$
L(\theta) = \theta^{n\bar{x}}(1-\theta)^{n-n\bar{x}}.
$$

Notice that $n\bar{x}$ is just the number of heads in the sample. So, after all of that, if we plug in our original $5$ observations, we end up with $\theta^3(1-\theta)^2$, which is exactly what we had to begin with!

:::mle{view="slope"}
:::

Suppose for the time being that we have at least one head and one tail. To find the maximum likelihood estimate of $\theta$, we take the derivative of $L(\theta)$ with respect to $\theta$, set it equal to zero, and solve for $\theta$. Doing this we get

$$
\begin{aligned}
L'(\theta)={}&n\bar{x}\theta^{n\bar{x}-1}(1-\theta)^{n-n\bar{x}}\\
&-(n-n\bar{x})\theta^{n\bar{x}}(1-\theta)^{n-n\bar{x}-1}.
\end{aligned}
$$

Factoring out the common terms gives us

$$
\begin{aligned}
L'(\theta)={}&\theta^{n\bar{x}-1}(1-\theta)^{n-n\bar{x}-1}\\
&\cdot\big[n\bar{x}(1-\theta)-(n-n\bar{x})\theta\big].
\end{aligned}
$$

Setting this equal to $0$ and dividing both sides by the part outside the brackets for $0<\theta<1$ gives us

$$
\begin{aligned}
n\bar{x}(1-\theta) - (n-n\bar{x})\theta &= 0 \\
n\bar{x}(1-\theta) &= (n-n\bar{x})\theta \\
\bar{x}(1-\theta) &= (1-\bar{x})\theta \\
\bar{x} - \bar{x}\theta &= \theta - \bar{x}\theta \\
\bar{x} &= \theta.
\end{aligned}
$$

Since the part in brackets simplifies to $n(\bar{x}-\theta)$, the derivative is positive to the left of $\bar{x}$ and negative to the right. Thus, $\widehat{\theta}=\bar{x}$.

Recall that $\bar{x}$ is the sample mean of our data. Thus, the maximum likelihood estimate of $\theta$ is the sample mean of our data.

This should make sense to us. We estimate the probability of success in a Bernoulli trial by taking the proportion of successes in our sample.

Suppose we got all heads. In this case, $L(\theta)=\theta^n$, which is maximized at $\theta=1$. Similarly, if we got all tails, $L(\theta)=(1-\theta)^n$, which is maximized at $\theta=0$. We still get the sample mean, even though setting the derivative equal to $0$ didn't give us our answer.

Now, one thing to note is that the math does not always work out this nicely. However, there is a way around that!

### Log-Likelihood!

The idea of log-likelihood is to take the natural logarithm of the likelihood function and solve for the maximum likelihood estimate of our parameter. It is important to note that this will still give us the same answer.

:::mle{view="logs"}
:::

Since the logarithm is a strictly increasing function, the log-likelihood $\ell(\theta) = \log L(\theta)$ will achieve its maximum at the same value of $\theta$ as the likelihood function. Where $L(\theta)=0$, we take the log-likelihood to be $-\infty$.

Let's see this in action with the Bernoulli distribution. We have

$$
\ell(\theta)=\log\left(\prod_{i=1}^n \theta^{x_i}(1-\theta)^{1-x_i}\right).
$$

Recalling that $\log(ab) = \log a + \log b$, we can rewrite the above as

$$
\begin{aligned}
\ell(\theta)&=\log\left(\theta^{n\bar{x}}(1-\theta)^{n-n\bar{x}}\right)\\
&=\log(\theta^{n\bar{x}})+\log((1-\theta)^{n-n\bar{x}})\\
&=n\bar{x}\log(\theta)\\
&\quad+(n-n\bar{x})\log(1-\theta).
\end{aligned}
$$

Again, suppose we have at least one head and one tail. Taking the derivative of this with respect to $\theta$ and setting it equal to zero gives us

$$
\begin{aligned}
\ell'(\theta) = \frac{n\bar{x}}{\theta} - \frac{n-n\bar{x}}{1-\theta} &= 0 \\
\frac{n\bar{x}}{\theta} &= \frac{n-n\bar{x}}{1-\theta} \\
\frac{\bar{x}}{\theta} &= \frac{1-\bar{x}}{1-\theta} \\
\bar{x}(1-\theta) &= \theta(1-\bar{x}) \\
\bar{x} - \bar{x}\theta &= \theta - \bar{x}\theta \\
\bar{x} &= \theta.
\end{aligned}
$$

We get the same answer as before! And, thankfully, we didn't have to use the product rule this time.

### Why is MLE Useful?

Suppose I told you that I flipped the coin $100$ times and got $60$ heads. Our maximum likelihood estimate of $\theta$ would be exactly the same as it was when we flipped the coin $5$ times and got $3$ heads.

Let's see what those extra $95$ flips did for us.

:::mle{view="sample"}
:::

Consider the fair coin again. With $3$ heads in $5$ flips, the likelihood at $\theta=0.5$ is about $90\%$ of the likelihood at $\theta=0.6$. With $60$ heads in $100$ flips, that number drops to about $13\%$.

Earlier I mentioned that MLE is a powerful method for estimating the parameters of a probability distribution. But truthfully this is an understatement. The principle of MLE is used as a foundation for many machine learning algorithms and statistical methods. For example, in my article on [linear regression](/blog/linear-regression), we found a line by minimizing the sum of the squared residuals. If we assume that the errors are independent and normally distributed with mean $0$ and the same positive variance, maximizing the likelihood gives us the same estimates for the regression coefficients.

:::mle{view="challenge"}
:::

### Conclusion

Maximum likelihood estimation is a powerful method for estimating the parameters of a probability distribution. It provides a systematic framework for making inferences about unknown quantities, and is used as a foundation for many machine learning algorithms and statistical methods. In this blog post, we explored the concept of MLE, its mathematical underpinnings, and considered an example with the Bernoulli distribution. Stay tuned as we talk about different important ideas that use MLE!
