---
slug: "one-factor-anova-r"
title: "Creating One-Factor ANOVA Tables in R"
date: "2022-04-16"
description: "ANOVA tables can be very useful to have, but rather difficult to create. This blog post gives an easy tutorial on creating ANOVA tables in R without using any extra packages."
quote: "'interaction' in contingency tables enjoys only a few of the fortuitously simple properties of interactions in the analysis of variance."
quoteAuthor: "John Darroch"
category: "Statistics & Data Science"
---

:::anova{view="index"}
:::

### Getting started

Creating ANOVA tables can help us better understand the relationship between variables. However, creating the ANOVA table can pose some difficulties. The purpose of this blog post is to help you create one-factor ANOVA tables in R quickly, easily, and without any extra packages!

### Motivating Example

I want to start this off with an example from the article [“Nutrient Deprivation Improves Field Performance of Woody Seedlings in a Degraded Semi-arid Shrubland” by R. Trubat, J. Cortina, and A. Vilagrosa](https://www.sciencedirect.com/science/article/pii/S0925857411000802). One part of this article looks at the effect of three different types of fertilizers on the height of a specific Mediterranean tree species.

One experiment the group conducts takes three samples of $10$ different trees, with each sample being grown with a different fertilizer. One group—the control group—was grown with a standard fertilizer, a second group was grown with a fertilizer that contained half the nutrients of the standard fertilizer, and the third group was grown using a commercial slow-release fertilizer. After one year, the heights of the trees were measured.

:::anova{view="trees"}
:::

The data for this example come from William Navidi’s [*Statistics for Engineers and Scientists*](https://www.mheducation.com/highered/product/statistics-engineers-scientists-navidi/M9781259717604.html), fifth edition, pp. $688$–$689$.

This leads us to our research question. Does fertilizer type affect the height of these Mediterranean trees?

One statistical tool we can use to analyze the data and figure out the answer to our research question is called **An**alysis **o**f **Va**riance (ANOVA). Now, if we are interested in comparing the means, why are we looking at the variance?

Suppose I told you that the average height of the trees in the control group was $17.31$ and the average height of the trees in the deficient group was $11.70$. If all I gave you were those two numbers, you would have no idea how much the heights varied within either group.

The idea behind a one-factor ANOVA is to compare the variation between the groups with the variation we see within the groups.

For our experiment, the null hypothesis, $H_0$, is that the three population means are equal. We assume independent observations, normally distributed errors and equal variances across the groups. We’ll use a significance level of $\alpha=0.05$.

:::anova{view="spread"}
:::

What I find interesting about this is that we can change the result of our test without changing the average height of a single group! We just have to change how much the heights vary within each group.

Now, you can compute this ANOVA table by hand, but it is long, tedious, and simply unnecessary. Instead, we can use R!

### Calculating ANOVA Tables in R

Everything I am doing in the following steps can be done in the terminal of R. Let’s go back to the original measurements. If you changed the heights in Figure $2$, you can click **Use R data** in Figure $4$ to follow along with the R output.

1. The first thing we need to do is read in our data.

:::code-tabs{wrap="true"}
```R
Control <- c(
  17.9, 12.2, 14.9, 13.8, 26.1,
  15.4, 20.3, 16.9, 20.8, 14.8
)
Deficient <- c(
  7.0, 6.9, 13.3, 11.1, 11.0,
  16.5, 12.7, 12.4, 17.1, 9.0
)
Slow_release <- c(
  19.8, 20.3, 16.1, 17.9, 12.4,
  12.5, 17.4, 19.9, 27.3, 14.4
)
```
:::

2. Next, we want to put these variables into a data frame.

:::code-tabs{wrap="true"}
```R
height_dataset <- data.frame(
  Control, Deficient, Slow_release
)
```
:::

3. To help prepare the data for the ANOVA table, we will want to stack the data together using the `stack()` function.

:::code-tabs{wrap="true"}
```R
stack_height_dataset <- stack(
  height_dataset
)
```
:::

When we stack our dataset together, we see that our data frame turns into a two-column frame where the first column has the heights, and the second column has the three types of fertilizer. But the column headers do not fully represent this.

4. To make things easier for later, rename the column headers to accurately represent what the columns are showing.

:::code-tabs{wrap="true"}
```R
names(stack_height_dataset) <- c(
  "Height", "Method"
)
```
:::

If we look at our data frame again, we will see that the column headers are renamed and accurately represent what we are looking at.

:::anova{view="stack"}
:::

5. With our renamed column headers, we will now want to turn our data frame into a linear model using the `lm()` function in R.

:::code-tabs{wrap="true"}
```R
height_fit <- lm(
  Height ~ Method,
  data = stack_height_dataset
)
```
:::

| Coefficient | Estimate |
| --- | ---: |
| `(Intercept)` | $17.31$ |
| `MethodDeficient` | $-5.61$ |
| `MethodSlow_release` | $0.49$ |

If you look at our newly created `height_fit` linear model, we see a few weird things. Do not worry too much about this. This is all information that our next step requires.

For example, the coefficient for the deficient group is $-5.61$. Now, we certainly didn’t have any trees with a negative height!

Recall that the mean height of the trees in the control group was $17.31$. With the control group as our reference, R is giving us the difference between the two means. Adding $-5.61$ to $17.31$ gives us $11.70$, which is exactly what we had to begin with.

6. Final step! All of our data preparation has brought us up to this point! All we need to do is pass our `height_fit` linear model into the `anova()` function that R provides.

:::code-tabs{wrap="true"}
```R
anova(height_fit)
```
:::

When you run this function, R will automatically output the ANOVA table with all the information we need!

:::anova{view="table"}
:::

### Reading the ANOVA table

If you recall our original research question, we wanted to know if fertilizer type impacts the height of these trees. Let’s look at the two rows R gave us for our original data.

The first row, `Method`, tells us about the variation between the group means. The second row, `Residuals`, tells us about the variation within the groups. If we take the two numbers in the `Mean Sq` column and divide the first by the second, we get

$$
F\approx\frac{114.870}{16.274}\approx 7.06.
$$

Now, what do we do with $7.06$? If the three population means are equal, how likely are we to get an $F$-value at least this large? The area under the curve to the right of our $F$-value gives us the $p$-value.

:::anova{view="test"}
:::

### Conclusion

That is it! If you recall from your statistics class, we compare the $p$-value with our significance level, $\alpha$. Looking at our ANOVA table for the original data, we see that the $p$-value is $0.00342$. Since $0.00342 < 0.05$, we reject the null hypothesis.

We have evidence that the mean height of the trees differs for at least one of the fertilizers. Notice that this doesn’t tell us which means differ. In particular, we can’t conclude from this test that the slow-release fertilizer did any better than the standard fertilizer.

If you are interested in finding the critical value of our experiment to compare with the $F$-value found in our ANOVA table, use the R function `qf()`. The first argument is $1-\alpha$. The other two are the degrees of freedom for `Method` and `Residuals`, respectively.

:::code-tabs{wrap="true"}
```R
qf(0.95, 2, 27)
# [1] 3.354131
```
:::

And that is it! Creating one-factor ANOVA tables in R is super easy! Make sure to check out the [original study](https://www.sciencedirect.com/science/article/pii/S0925857411000802) that inspired our motivating example, and the [textbook](https://www.mheducation.com/highered/product/statistics-engineers-scientists-navidi/M9781259717604.html) that helped provide the data table for our experiment!

### Example Fully Worked Out

Here is the full code if you want to try it out in your own R console.

:::code-tabs{wrap="true"}
```R
Control <- c(
  17.9, 12.2, 14.9, 13.8, 26.1,
  15.4, 20.3, 16.9, 20.8, 14.8
)
Deficient <- c(
  7.0, 6.9, 13.3, 11.1, 11.0,
  16.5, 12.7, 12.4, 17.1, 9.0
)
Slow_release <- c(
  19.8, 20.3, 16.1, 17.9, 12.4,
  12.5, 17.4, 19.9, 27.3, 14.4
)

height_dataset <- data.frame(
  Control, Deficient, Slow_release
)

stack_height_dataset <- stack(
  height_dataset
)

names(stack_height_dataset) <- c(
  "Height", "Method"
)

height_fit <- lm(
  Height ~ Method,
  data = stack_height_dataset
)

anova(height_fit)
```
:::

| R output | Method | Residuals |
| --- | ---: | ---: |
| Df | $2$ | $27$ |
| Sum Sq | $229.74$ | $439.39$ |
| Mean Sq | $114.870$ | $16.274$ |
| $F$ value | $7.0587$ | |
| Pr($> F$) | $0.00342$ | |
