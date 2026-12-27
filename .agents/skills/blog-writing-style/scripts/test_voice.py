import unittest

from voice import changed, segments, stats


class VoiceTest(unittest.TestCase):
    def test_prose_only(self):
        sample = r"""---
title: Questions here?
---

### A heading?

We use $p$ and $q$.

$$
f(x) = x^2
$$

:::mle{view="curve"}
:::

```python
print("Who wrote this?")
```

<figure><figcaption>Questions inside a figure?</figcaption></figure>

What does [this estimate](/blog/mle) tell us?
"""
        parts = segments(sample)
        self.assertEqual(len(parts), 2)
        words, _, _, collective, _, questions = stats(parts)
        self.assertEqual((words, questions), (9, 1))
        self.assertAlmostEqual(collective, 2000/9)

    def test_reordering_and_equation_edits_are_not_new_prose(self):
        original = segments("We observe $x$. This should make sense to us.")
        draft = segments("This should make sense to us. We observe $y$. We observe $z$.")
        self.assertEqual(list(changed(original, draft)), ["We observe § ."])

    def test_paragraph_ends_before_displays(self):
        parts = segments("This gives us\n\n$$a=b$$\n\nNow we divide by two.")
        self.assertEqual(parts, ["This gives us", "Now we divide by two."])


if __name__ == "__main__":
    unittest.main()
