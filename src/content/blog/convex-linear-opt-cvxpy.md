---
slug: "convex-linear-opt-cvxpy"
title: "Convex Linear Optimization Using CVXPY"
date: "2023-02-24"
description: "Getting the supplies where they need to go is easy enough. How do we know we’ve found the cheapest way to do it? Let’s use CVXPY to find out."
quote: "...in fact, the great watershed in optimization isn't between linearity and nonlinearity, but convexity and nonconvexity."
quoteAuthor: "R. Tyrrell Rockafellar"
category: "Algorithms & Optimization"
---

:::convex{view="index"}
:::

Suppose we have $6$ different locations and we need to get supplies from one location to another. Each road can handle up to $6$ units of supplies, and we have to pay for each unit we send down a road.

I've already sent most of the supplies where they need to go. We have $2$ units left at $B$ and we still need $2$ units at $F$. I'll leave those up to you.

:::convex{view="deliver"}
:::

If we sent one of those units directly to $F$ and the other through $C$, we would have spent $102$ dollars altogether. How do we know whether or not we could have done any better?

### Getting started

CVXPY is a library in Python that contains a set of classes and functions designed for solving convex optimization problems. There are many different convex optimization problems we can solve using CVXPY, but today we are going to look at linear convex optimization problems.

Let's do a simple example to see how this works. Consider the following problem:

$$
\small{\begin{aligned}
\text{minimize} \quad & -4x_1 - 5x_2 \\
\text{subject to} \quad & x_1 + 2x_2 \leq 3 \\
& 2x_1 + x_2 = 3 \\
& x_1, x_2 \geq 0
\end{aligned}}
$$

:::convex{view="region"}
:::

Any point that satisfies all of our constraints is called a *feasible solution*. In the above example, we have infinitely many feasible solutions. This doesn't do us much good if we have to plug each one of them into our objective function!

Instead, let's fix the value of our objective function. For example, if we want the value to be $-7.5$, we have

$$
-4x_1-5x_2=-7.5.
$$

This is just the equation of a line. Let's move the line and see how small we can make this value.

:::convex{view="minimum"}
:::

At $(1,1)$, we get $-4(1)-5(1)=-9$. If we decrease the value any more, our line misses every feasible solution.

### Why convexity matters

Recall that if we are at a local minimum, we can't do any better by taking a sufficiently small step that keeps us in the feasible set. In general, this doesn't tell us a whole lot about what's going on somewhere else.

:::convex{view="convexity"}
:::

Pick any two points on the green line segment in our simple example. Every point between them is also a feasible solution. A set with this property is called a *convex set*.

Now suppose we were at a local minimum, $x$, and somebody came along and showed us a better solution, $y$. In other words, $f(y)<f(x)$. Let's go just a little bit of the way from $x$ to $y$. Doing this gives us

$$
z=(1-t)x+ty, \qquad 0<t<1.
$$

Since our feasible set is convex, $z$ is feasible. Since our objective function is linear, we have

$$
\begin{aligned}
f(z)&=(1-t)f(x)+tf(y)\\
&< (1-t)f(x)+tf(x)\\
&=f(x).
\end{aligned}
$$

We can make $t$ as small as we want! So we just found a better solution arbitrarily close to our local minimum. This is a contradiction.

Recall that a function is convex if, for any two points $x$ and $y$ in its convex domain and any $0 \leq t \leq 1$,

$$
f((1-t)x+ty) \leq (1-t)f(x)+tf(y).
$$

So we can replace the first equality above with $\leq$ and the same argument works. This is why, when we minimize a convex function over a convex set, **every local minimum is a global minimum**.

### Writing it out

A linear program is an optimization problem with a linear objective function and linear constraints. This means that the problem can be stated in a way similar to

$$
\small{\begin{aligned}
\text{minimize} \quad & c^T x \\
\text{subject to} \quad & Ax = b \\
& Gx \leq h
\end{aligned}}
$$

CVXPY accepts `<=`, `>=`, and `==` in its constraints as long as the expressions satisfy the convexity requirements. We can use NumPy arrays and SciPy sparse matrices for our constants, but the variable $x$ must be a CVXPY Variable.

### Solving it in Python

How would we represent this using CVXPY? Here is the code to represent this problem. I will present the code and then break down each line.

:::code-tabs
```python
# Import necessary libraries
import cvxpy as cp

# Initialize the variables
x1 = cp.Variable(nonneg=True)
x2 = cp.Variable(nonneg=True)

# Create objective function
objective = cp.Minimize(-4*x1 - 5*x2)

# Initialize constraints
constraints = [x1 + 2*x2 <= 3,
                2*x1 + x2 == 3]

# Create our problem
problem = cp.Problem(objective, constraints)

# Solve our problem
problem.solve()

# Find the optimal value and the values of x1 and x2
print(problem.value)
print(x1.value, x2.value)
```
:::

There are more concise ways to do the code above, and we will go over those potential improvements. Now, let's break down each line.

First, we initialize the variables.

:::code-tabs
```python
# Initialize the variables
x1 = cp.Variable(nonneg=True)
x2 = cp.Variable(nonneg=True)
```
:::

Here we create the CVXPY Variables `x1` and `x2`. These are the variables we use to solve our problem. From our optimization constraints, we learn that both `x1` and `x2` must be greater than or equal to $0$. So, by adding `nonneg=True` into the `cp.Variable()` declaration, CVXPY knows that these variables must be greater than or equal to $0$. You could omit this function argument and instead put `x1 >= 0, x2 >= 0` in the constraints list. Either way works. If, in your optimization problem, the variables `x1` and `x2` can take on negative values, then omit `nonneg=True` and leave out the nonnegativity constraints.

Next, we create our objective function.

:::code-tabs
```python
# Create objective function
objective = cp.Minimize(-4*x1 - 5*x2)
```
:::

Creating the objective function in CVXPY is simple. If you wish to minimize your objective function, simply do `cp.Minimize()` with the objective expression inside the function, using the CVXPY variables you have already declared. If your problem involves maximization, simply do `cp.Maximize()` with the objective expression inside the function, again, using the CVXPY variables you have already declared.

Moving on, we have our constraints.

:::code-tabs
```python
# Initialize constraints
constraints = [x1 + 2*x2 <= 3,
                2*x1 + x2 == 3]
```
:::

The very first thing to mention is that we put our constraints in a list. Even if you have only one constraint, you can still put that single constraint in a list. Notice that we used `==` for the equality constraint. Otherwise, creating our constraints is simply encoding our constraints in Python!

Now we create our problem.

:::code-tabs
```python
# Create our problem
problem = cp.Problem(objective, constraints)
```
:::

With this step, use `cp.Problem()` and put in the objective of the convex problem as the first argument, and the constraints as the second argument. Of course, if you desired, you could skip the steps of defining the objective function and constraints and do all of this inside `cp.Problem()`.

Once we have our problem created, we solve our problem!

:::code-tabs
```python
# Solve our problem
problem.solve()
```
:::

I feel that this step is self-explanatory. Just type the above!

That is it! If you run the code, you should get something close to the following.

:::code-tabs
```text
>>> problem.value
-8.999999999850528
>>> x1.value
1.0
>>> x2.value
1.0
```
:::

And it is that easy! Now, let's do it with a different, more difficult example.

### More Difficult Example

Let's go back to our original problem. This time we'll let CVXPY decide how much to send along each of the roads. I'll refer to the locations as nodes and the roads as edges.

If we represent the edges between the nodes and their associated weights, we have:

| From | To | Weight |
| :--- | :--- | :--- |
| $A$ | $B$ | $2$ |
| $A$ | $D$ | $5$ |
| $B$ | $C$ | $5$ |
| $B$ | $D$ | $2$ |
| $B$ | $E$ | $7$ |
| $B$ | $F$ | $9$ |
| $C$ | $F$ | $2$ |
| $D$ | $E$ | $4$ |
| $E$ | $F$ | $3$ |

Assume that the supply (or demand, depending on the sign) at the nodes is

$$
\begin{aligned}
b_A &= 10, & b_B &= 1, & b_C &= -2, \\
b_D &= -3, & b_E &= 4, & b_F &= -10
\end{aligned}
$$

and that the capacity of each edge is bounded by $6$. Using this information, we can build a linear optimization problem whose solution we can find using CVXPY. This will tell us the cheapest flow in this network with the above constraints. The first thing we need to do is build our linear optimization problem.

We know that we want to find the most efficient way to distribute our supplies. There are $9$ different edges to take (represented in the $9$ different from-to pairs above), so we know that we will need $9$ CVXPY variables (or, rather, one variable with $9$ spots).

Let's look at just one of the nodes. In our original solution, we send $6$ units from $A$ to $B$. As far as $A$ is concerned, $6$ units left. As far as $B$ is concerned, $6$ units came in. We can keep track of both of these things with a single column of a matrix.

:::convex{view="matrix"}
:::

Recall that $B$ had $1$ unit of its own to begin with. So if $6$ units came in, $7$ units need to go out. Subtracting what came in from what went out gives us $7-6=1$. This is exactly what the row corresponding to $B$ in $Ax=b$ tells us.

If $A$ is the matrix that represents the edges connecting different nodes, $x$ is the vector representing the values we are trying to find, $b$ represents the supply/demand of the nodes, and $\text{cost}$ represents the weight of the edges in the from-to pairs above, we can structure our linear optimization problem as follows:

$$
\small{\begin{aligned}
\text{minimize} \quad & \text{cost}^T x \\
\text{subject to} \quad & Ax = b \\
& 0 \leq x \leq 6
\end{aligned}}
$$

Before we solve this, let's see if we can improve on our solution that cost us $102$ dollars. Recall that we have to pay for each edge we use.

:::convex{view="flow"}
:::

In Python (and using NumPy), we can represent these variables as:

:::code-tabs
```python
import numpy as np

# How much it costs to go around the edges of our network
# (the weight of each edge)
cost = np.array([2, 5, 5, 2, 7, 9, 2, 4, 3])


# Our matrix, representing the connections between the nodes.
# 1 for an edge going from the node, -1 for an edge going into the node.
# The rows represent the nodes, and the columns represent the connections
# associated with that node.
# So row 0 is node A, row 1 is node B, etc, and column 0 is the connection
# from A to B, column 1 is the connection from A to D, etc.
A = np.array([
    [ 1, 1, 0, 0, 0, 0, 0, 0, 0],
    [-1, 0, 1, 1, 1, 1, 0, 0, 0],
    [ 0, 0,-1, 0, 0, 0, 1, 0, 0],
    [ 0,-1, 0,-1, 0, 0, 0, 1, 0],
    [ 0, 0, 0, 0,-1, 0, 0,-1, 1],
    [ 0, 0, 0, 0, 0,-1,-1, 0,-1]
])

# Our b vector, which contains the information for bA to bF as seen above.
b = np.array([10, 1, -2, -3, 4, -10])
```
:::

Now, in order to represent $x$, we will need to initialize a CVXPY variable.

:::code-tabs
```python
# Instead of initializing x1, x2, ..., x9, we can instead initialize
# x to be a vector with 9 entries.
x = cp.Variable(9, nonneg=True)
```
:::

Now that we have all of our variables ready and declared, we need to create our objective function,

:::code-tabs
```python
# Similar to NumPy, represent matrix multiplication in CVXPY with @
objective = cp.Minimize(cost.T @ x)
```
:::

and our constraints

:::code-tabs
```python
# Balance the flow at each node and limit each edge to 6 units.
# We already specified nonnegativity when we created x.
constraints = [A @ x == b,
               x <= 6]
```
:::

With our variables, objective function, and constraints all defined, it is time to solve our convex linear optimization problem using CVXPY! Try to do it on your own before looking at the provided code.

::::disclosure{summary="Show the full Python example"}
:::code-tabs
```python
import cvxpy as cp
import numpy as np

# How much it costs to go around the edges of our network
# (the weight of each edge)
cost = np.array([2, 5, 5, 2, 7, 9, 2, 4, 3])

# Our matrix, representing the connections between the nodes.
# 1 for an edge going from the node, -1 for an edge going into the node.
# The rows represent the nodes, and the columns represent the connections
# associated with that node.
# So row 0 is node A, row 1 is node B, etc, and column 0 is the connection
# from A to B, column 1 is the connection from A to D, etc.
A = np.array([
    [ 1, 1, 0, 0, 0, 0, 0, 0, 0],
    [-1, 0, 1, 1, 1, 1, 0, 0, 0],
    [ 0, 0,-1, 0, 0, 0, 1, 0, 0],
    [ 0,-1, 0,-1, 0, 0, 0, 1, 0],
    [ 0, 0, 0, 0,-1, 0, 0,-1, 1],
    [ 0, 0, 0, 0, 0,-1,-1, 0,-1]
])

# Our b vector, which contains the information for bA to bF as seen above.
b = np.array([10, 1, -2, -3, 4, -10])

# Instead of initializing x1, x2, ..., x9, we can instead initialize
# x to be a vector with 9 entries.
x = cp.Variable(9, nonneg=True)

# Similar to NumPy, represent matrix multiplication in CVXPY with @
objective = cp.Minimize(cost.T @ x)

# Balance the flow at each node and limit each edge to 6 units.
# We already specified nonnegativity when we created x.
constraints = [A @ x == b,
                x <= 6]

# Create and solve our convex linear optimization problem.
problem = cp.Problem(objective, constraints)
problem.solve()

# See what our solution is:
print(problem.value)
print(x.value)
```
:::
::::

Here is the solution I got.

:::code-tabs
```python
problem.value # -> 98.00000002103977
x.value
# [5.99999999 4.00000001 6.
#  0.31411362 0.00000001 0.68588636
#  4. 1.31411363 5.31411364]

# After rounding...
np.rint(x.value).astype(int) # -> [6, 4, 6, 0, 0, 1, 4, 1, 5]
```
:::

Now, why did we get $0.31411362$ for the amount we send from $B$ to $D$? Let's look at what it costs to get from $B$ to $F$.

:::convex{view="tie"}
:::

Going directly from $B$ to $F$ costs us $9$. Going through $D$ and $E$ costs us $2 + 4 + 3 = 9$. Either way, we pay the same amount! This is why you might get a different solution than I did and still get $98$ for `problem.value`, up to rounding error.

Rounding happens to give us another optimal solution in this example. In general, rounding can violate our constraints. If we need whole units, we can use `x = cp.Variable(9, integer=True)`, include $x \geq 0$ in our constraints, and use a solver that handles integer variables.

Recall that at the beginning of this post, we wanted to know if we could do any better. We went from $102$ dollars to $98$ dollars. We can actually show that this is as good as it gets.

Let $x_{AB}$ be the amount we send from $A$ to $B$, and similarly for the other edges. If we use the equations in $Ax=b$ to substitute for the amounts on the other edges, our total cost simplifies to the following. (I included the substitutions in Figure $7$.)

$$
116-x_{AB}-2x_{BC}+x_{BE}.
$$

At most, we can send $6$ units down any one road. So the most we can subtract is $6+2(6)=18$, and the least we can add is $0$. This gives us

$$
\text{cost} \geq 116-18=98.
$$

Our solution costs exactly that much!

### One more unit

Suppose we could pay a dollar to increase the capacity of the road from $B$ to $C$ by one unit. One way to find out if this is worth doing is to solve the problem again with the new constraint and compare the two answers.

:::convex{view="capacity"}
:::

We went from $98$ dollars to $96$ dollars. Even after paying the extra dollar, we came out a dollar ahead! If we do this again, however, we just spent a dollar for nothing.

It turns out CVXPY gave us some information about this when we solved our original problem. Recall that the second item in our constraints list was `x <= 6`. The third edge in our list was the edge from $B$ to $C$. So, immediately after calling `problem.solve()`, we can type

:::code-tabs
```python
limits = constraints[1]
print(limits.dual_value[2])
```
:::

We should get approximately $2$. This is called a *shadow price*. It tells us how much our minimum cost decreases per additional unit of capacity for a small increase in this limit. In our case, we save the full $2$ dollars on the first unit. After that, there's nothing left to reroute.

### Conclusion

And there you have it! CVXPY is a great library that makes solving convex optimization problems a breeze! You can solve more than linear optimization problems, so keep searching to learn more!

### Additional Resources

If you are interested in some additional resources, I would recommend the book ["Convex Optimization"](https://web.stanford.edu/~boyd/cvxbook/) by [Stephen Boyd](https://web.stanford.edu/~boyd/) and [Lieven Vandenberghe](http://www.seas.ucla.edu/~vandenbe/). It is a great, in-depth look into the world of convex optimization, both linear and nonlinear.

The book has lots of practice problems to try out, and even has a [solution manual](https://egrcc.github.io/docs/math/cvxbook-solutions.pdf). (If you are looking for a free pdf copy, you can find it [here](https://web.stanford.edu/~boyd/cvxbook/bv_cvxbook.pdf).)
