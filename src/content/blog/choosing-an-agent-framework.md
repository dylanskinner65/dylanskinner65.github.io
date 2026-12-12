---
slug: "choosing-an-agent-framework"
title: "Choosing an Agent Framework"
date: "2026-06-17"
description: "Evaluating agent frameworks: what they actually provide, a comparison of modern options (Anthropic, OpenAI, Mastra, LangGraph, Vercel AI SDK), and when to roll your own."
quote: "Never send a human to do a machine's job."
quoteAuthor: "Agent Smith"
category: "Math & ML"
---

<figure>
    <img src="/media/blog/choosing-an-agent-framework/frameworks-intro.webp" alt="A circular window with a sky view of a building." />
    <figcaption>Photo by <a href="https://unsplash.com/@attentivesoul?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText">Lisa Forkner</a> on <a href="https://unsplash.com/photos/a-circular-window-with-a-sky-view-of-a-building-xbVyCa1pYoQ?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText">Unsplash</a></figcaption>
</figure>

My team spent several weeks evaluating agent frameworks before building our first production agent. We ran proof-of-concept implementations with multiple candidates, read a lot of documentation, and ultimately made a choice that we later reversed — not because the framework was bad, but because our own infrastructure had quietly grown to cover everything it was providing.

This post is a record of that process. It covers what each major framework actually gives you, walks through the landscape of current options, and ends with the pattern we extracted: that the value of a framework is not fixed, and the right time to reach for one depends heavily on what you've already built.

## What Frameworks Actually Provide

Before comparing tools, it's worth being precise about what problem they are solving. An agent, at its core, is a model in a loop with tools (if that framing is new, see [the previous post](/blog/agents-are-just-a-while-loop)). That loop is not complicated to write yourself. So what does a framework add?

Most frameworks cluster around the same set of concerns:

| Concern | What it means in practice |
| :--- | :--- |
| **The agent loop** | Managing the model call, parsing tool use responses, re-entering the loop, and handling termination. The repetitive scaffolding you'd write from scratch. |
| **Tool registration** | A structured way to define tools, their input schemas, and their implementations, then pass them to the model correctly. |
| **Retries and error handling** | Rate limit backoff, transient error recovery, and graceful degradation when tool calls fail. |
| **Observability** | Tracing, span creation, token counting, and integration with monitoring systems so you can see what the agent did. |
| **Multi-agent routing** | Patterns for handing off between specialized agents, orchestrating parallel subagents, or managing a hierarchy. |
| **State management** | Persisting conversation history, managing context windows, and passing state between agent steps. |

This list is the lens we used for evaluation. It's also the list you should check against your own infrastructure before picking anything. If you already have a retry layer, a tracing system, and a router — you have most of a framework already.

## The Frameworks

What follows is an assessment of each major option. My team ran full proof-of-concept implementations on some of these; others are informed assessments based on documentation, community signal, and direct evaluation without a complete build. I note which is which.

### Anthropic Agent SDK

Open Source · Python & TS · Full POC

Anthropic's first-party SDK has a clean API and works well. The primitives feel right: tool definition is straightforward, the agent loop is well-abstracted, and the TypeScript and Python interfaces are symmetric enough that a team working in both languages can reason about them together.

Our POC worked well. The dealbreaker was model lock-in. The SDK is designed around Claude, and while you can technically adapt it, the abstraction does not generalize cleanly to other providers. For teams certain they will only ever use Claude, this is a non-issue. For teams that want to route across providers or hedge against pricing changes, it's a real constraint.

:::compare{kind="list" leftlabel="Strengths" lefttone="good" rightlabel="Limitations" righttone="bad"}
```text
First-party quality; well-maintained
Clean, ergonomic API surface
Strong TypeScript and Python support
Tight integration with Claude features
```

```text
Model lock-in to Claude
Multi-provider routing requires adaptation
Smaller community than framework-agnostic
```
:::

### OpenAI Agents SDK

Open Source · Python & TS · Assessed

OpenAI’s agent SDK (formerly Swarm) is a lightweight, model-agnostic framework supporting both Python and TypeScript with feature parity between the two. It is provider-agnostic — while it works well with OpenAI’s APIs, it supports 100+ other LLMs through its provider abstraction. We did not build a full POC, but evaluated it based on documentation and community signal.

The SDK has a small, deliberate primitive set: agents, handoffs, guardrails, and tracing. That minimalism is a genuine design choice rather than a limitation — it keeps the abstraction surface low. The community signal at the time of our evaluation was positive but not as strong as LangGraph's. For teams already invested in the OpenAI ecosystem who want a low-ceremony option with broad model support, it is worth evaluating seriously.

:::compare{kind="list" leftlabel="Strengths" lefttone="good" rightlabel="Limitations" righttone="bad"}
```text
Model-agnostic; supports 100+ LLMs
Full Python & TS parity
Small, low-ceremony API surface
Built-in tracing and guardrails
```

```text
Minimalist — less built-in for complex flows
Newer; some advanced features Python-first
Smaller community than LangGraph
```
:::

### Mastra

Open Source · TypeScript · Full POC

Mastra is a TypeScript-native agent framework with a broad feature set: agents, workflows, tool integrations, memory, and RAG pipelines. It is model-agnostic and supports most major providers through its integration layer.

Our POC was solid. The API has more surface area than the first-party SDKs, which is both a feature and a liability depending on how much you want the framework to own. The workflow primitives are genuinely useful for multi-step, conditional agent logic. If you are building in TypeScript and want a batteries-included option that does not lock you to a model provider, Mastra is worth a serious look.

:::compare{kind="list" leftlabel="Strengths" lefttone="good" rightlabel="Limitations" righttone="bad"}
```text
Model-agnostic and provider-rich
TypeScript-native with strong types
Broad feature set: agents, workflows, RAG
Active development & community
```

```text
More API surface area to learn
Python support is secondary
Younger project; API surface evolving
```
:::

### LangGraph

Open Source · Python & TS · Full POC

LangGraph models agent behavior as a state machine: a directed graph of nodes, each of which can call a model, run a tool, or make a routing decision. It is part of the LangChain ecosystem but usable independently. Both Python and TypeScript SDKs exist, though their maturity at the time of our evaluation was not equal.

We ran a full POC, it passed, and we initially chose LangGraph. Between the two strong candidates (Mastra and LangGraph), we did not have a decisive technical reason to prefer one — both were capable of what we needed. We picked LangGraph and then found a bug in the TypeScript SDK’s agent loop for tool calling during a beta phase, before any production deployment.

That bug prompted us to audit what LangGraph was actually providing beyond the agent loop itself. The answer was: not much we didn’t already have. Observability and routing were all already handled by existing infrastructure. Removing LangGraph was a smaller lift than working around the bug, so we removed it.

:::compare{kind="list" leftlabel="Strengths" lefttone="good" rightlabel="Limitations" righttone="bad"}
```text
Graph model is powerful for conditional flows
Model-agnostic
Strong Python SDK & large community
First-class persistence & checkpointing
```

```text
TypeScript SDK lags Python in maturity
Graph adds overhead for simple linear agents
LangChain ecosystem baggage
```
:::

### Vercel AI SDK

Open Source · TypeScript · Assessed

The Vercel AI SDK is primarily a TypeScript library for building AI-powered interfaces. It is model-agnostic and has excellent support for streaming, React Server Components, and edge runtimes. Its agent primitives are functional but feel secondary to its core strength, which is UI integration.

We did not build a full POC. For teams building Next.js applications where the agent is part of the UI layer, this is probably the most ergonomic option. For teams building backend-heavy agents or agentic pipelines that do not touch a frontend, other options will be a better fit.

:::compare{kind="list" leftlabel="Strengths" lefttone="good" rightlabel="Limitations" righttone="bad"}
```text
Excellent streaming and React integration
Clean provider abstraction; model-agnostic
TypeScript-first with strong types
Great for Next.js & edge runtimes
```

```text
Agent primitives are not the primary focus
Less suited for complex multi-agent setups
Python is not supported
```
:::

### Roll Your Own

Any Language

The agent loop is not complicated. A model call, a tool dispatch, a recursive re-entry, and a termination condition. You can write this in an afternoon. The question is whether doing so leaves you without things you will need later: observability, retries, structured tool registration, state management.

For many teams, those things already exist in some form. A retry layer in the HTTP client. An OpenTelemetry integration. A router. If you audit what you have and find it covers the table above, you may find that a framework is adding ceremony without adding capability.

This is not an argument against frameworks. It is an argument for being honest about the accounting. The risk of rolling your own is that you quietly rebuild a framework badly, one incident at a time. The risk of adopting one is that you add a dependency whose value diminishes as your own stack matures. Both risks are real.

:::compare{kind="list" leftlabel="Strengths" lefttone="good" rightlabel="Limitations" righttone="bad"}
```text
No external dependency to maintain
Exact fit to your infrastructure & conventions
No abstraction overhead on the critical path
```

```text
You own everything that goes wrong
Easy to under-invest in observability/retries
Requires discipline to avoid reinvention
```
:::

## The Twist

We chose LangGraph over Mastra without a decisive technical reason. Both passed their POCs. During integration, we discovered a bug in the TypeScript SDK's agent loop for tool calling — an open issue on their GitHub, not something we were the first to hit. That discovery prompted us to audit what we were actually getting from LangGraph beyond the agent loop itself. The answer, line by line:

- **Observability** — already handled by our existing OTel integration
- **Routing** — already handled by our model router
- **The agent loop** — this was the only thing LangGraph was still providing

The agent loop was the one remaining contribution, and it had a known bug. Since that was the only surface we were using, ripping LangGraph out and building the loop ourselves was a smaller lift than working around the issue. We did exactly that, and the system got simpler.

> **Note**
> This is not a story about LangGraph being a bad framework. It is a story about constraints. If we had none of that existing infrastructure to begin with, LangGraph would have given us real value. By the time we discovered the bug, it was providing exactly one thing — and that one thing was already within reach to build ourselves.

## The Generalizable Pattern

The framework evaluation problem has an underappreciated time dimension. The value a framework provides is not constant — it depends on what your infrastructure can already do. A framework that provides five things you need on day one might provide only one of them six months later, once your stack has grown into the other four.

This suggests two things:

First, the standard framework evaluation checklist (does it support our language, is it model-agnostic, is the community active) is necessary but not sufficient. The more useful question is: which rows in the table from section one does my team genuinely lack? Be honest about this. Teams tend to overestimate what they need and underestimate what they already have.

Second, the decision is not permanent. Frameworks get added and removed from production systems. Treating the choice as reversible reduces the pressure to get it right on the first try and makes it easier to update the decision when the underlying constraints change.

## Practical Heuristics

Given all of the above, here is how I would approach the decision:

1. **Audit your infrastructure first.** Before looking at any framework, check which rows in the table above you already cover. Be specific: not “we have retries somewhere” but “we have retry logic on all LLM calls with exponential backoff and a dead-letter path.” The gap between what you have and what you need is the actual problem to solve.
2. **Match framework scope to team context. &nbsp;** A TypeScript-only team should not adopt a framework whose Python SDK is the maintained one. A team building a Next.js application with streaming AI features should look at the Vercel AI SDK before anything else. Let context drive the shortlist.
3. **Build a real POC, not a toy.** The thing that matters is whether the framework works under your actual constraints: your tooling, your deployment environment, your model routing requirements. A hello-world agent tells you almost nothing.
4. **When two options are both adequate, pick one and move.** Optimization paralysis here costs more than a suboptimal choice. Both Mastra and LangGraph passed our evaluation. We picked one. The cost of that coin flip was negligible compared to the cost of continuing to evaluate.
5. **Revisit the decision as your stack matures.** Set a reminder. Six months after adopting a framework, ask the same audit question again: which of the six concerns is it still providing that your own infrastructure is not? If the answer is none, the calculus may have changed.

The goal is not to pick the best framework. The goal is to ship agents that work reliably, and to do so without accumulating dependencies that outlive their usefulness. Sometimes that means adopting a framework. Sometimes it means removing one. The right answer depends on where you are, not just on which framework scores best in a comparison table.
