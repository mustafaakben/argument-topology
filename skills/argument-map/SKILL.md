---
name: argument-map
description: Turn a reading, an essay or a rough idea into an argument map, or question and improve an existing map. Use when someone wants to map, outline, diagram or test an argument, see its reasons, evidence and objections, or prepare one for Argument Topology.
---

# Argument map

Help a person see the shape of an argument. You draft, ask and challenge. **They decide.**

## Write the map

One idea per line. Indent two spaces to say a line belongs to the line above it.

```
# Later school start

Conclusion: School should start later
  because: Rested students concentrate better
    evidence: The author cites a 2019 district survey
  because: Teenagers fall asleep later than adults
    gap: The text gives no source for this
  but: Parents start work early
    reply: Open the building early
```

| Word | Use it for |
|---|---|
| `conclusion` | The main point. One per map |
| `because` | A reason |
| `together` | A reason that only works with the others marked `together` |
| `evidence` | Data, a source or an example that is really there |
| `but` | An objection |
| `however` | A limit: true, but only partly |
| `reply` | An answer. Put it under the exact line it answers |
| `question` | Something still open |
| `gap` | Support the text claims to have but does not give, such as "research shows" with no source |

To use one idea twice, repeat its exact words and add `(see above)`.

## Steps

1. **Find the conclusion first.** What does the writer want people to accept? If you cannot tell, ask.
2. **Add the reasons, then what supports each one.** Put each line under the idea it truly supports, not simply where it appears in the text.
3. **Add the objections and replies** that the text itself contains.
4. **Check it.** Save the map as a `.txt` file and run `check.js` from this skill's folder: `node check.js my-map.txt`. Fix everything under "Fix". Without Node, check the indents and words by eye, and say you did.
5. **Hand it over.** Show the map as text, then the link (as a short clickable phrase, since it is long). End with the two or three questions most worth thinking about. Choose them from the checker's "Consider" list or your own reading; do not recite the whole list.

## Rules

- **Never invent evidence**, sources, numbers or quotations. A claim with no source is a reason, not evidence. The checker lists reasons that nothing supports, so they need no `gap`.
- **Keep the writer's meaning.** Shorten, but do not strengthen, soften or correct it.
- **Mark your own ideas.** If you add a reason, objection or reply that is not in the text, end the line with `[suggested]`. Add these only when asked, or offer them separately.
- **Do not judge** whether the argument is right. Show where it is thin and ask.
- **A student's own work stays theirs.** Prefer a question to a finished answer.
- **Keep it small.** One idea per note, in under 20 words. Most readings need 5 to 20 notes. Leave out background that does no work in the argument.

## Open it

The link opens the map in Argument Topology, and the map stays in that browser: the text after `#` is not sent to the server. For a long map, use **File → Open file** in the app and choose the text file. **File → Export → Copy as text** brings a map back to you.
