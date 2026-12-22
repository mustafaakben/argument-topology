<img src="assets/icon.svg" width="72" alt="">

# Argument Topology

**See the shape of an argument.** Map your point, the reasons behind it, and the objections against it.

A small, free app for thinking, teaching and discussion. It is one web page: no account, nothing to install.

![A small map: two reasons and an objection around one conclusion](assets/screenshot.png)

## Start

- **Use it online:** [open the app](https://mustafaakben.github.io/argument-topology/)
- **Keep your own copy:** download [`index.html`](https://github.com/mustafaakben/argument-topology/raw/main/index.html) (right-click, *Save link as*), then double-click it. It works offline.

It works in current versions of Chrome, Edge, Firefox and Safari. A computer or tablet is most comfortable; a phone is fine for reading and small changes.

## Write an argument as text

Choose **Templates → Type it as text**. One idea per line; indent a line to say what it belongs to.

```
Conclusion: School should start later
  because: Rested students concentrate better
    evidence: Add your source here
  but: Parents start work early
    reply: Open the building early
```

The app draws the map. **File → Copy as text** turns any map back into words. [All the words you can use](docs/FORMAT.md)

## What you can do

- **Build** with templates, step-by-step writing, or your own reading
- **Test** an argument: *Check* looks for gaps, and *What if* (in the ••• menu) shows what falls when an idea is wrong
- **Teach** by presenting one idea at a time, or by turning a map into a puzzle
- **Share** a map as a single web page that anyone can open

Ready-made examples: download [`everyday-education.json`](examples/everyday-education.json), then **Templates → Load a file…**. They were written to practise with and are not sourced facts. [`walton-schemes.json`](examples/walton-schemes.json) loads the same way: five common kinds of argument with critical questions to answer (a draft, after Walton, Reed & Macagno, 2008).

## Use it with an AI agent

The [argument-map skill](skills/argument-map/SKILL.md) teaches Claude and other agents to turn a reading or a rough idea into a map you can open here. It drafts and asks questions; you decide. For Claude Code, copy the `skills/argument-map` folder into `.claude/skills` in your home folder, then ask: *"Map the argument in this article."*

## Your work stays with you

Maps are saved in your own browser. There are no accounts and no tracking. To move a map to another computer, or to keep a safe copy, save it as a file. The app itself goes online only when you use *Tidy*, which can fetch a layout tool, and falls back to a built-in one offline.

## Cite

> Akben, M. (2026). *Argument Topology* [Computer software]. Elon University. https://github.com/mustafaakben/argument-topology

Mustafa Akben is Assistant Professor of Management and Director of AI Integration at Elon University ([ORCID](https://orcid.org/0000-0001-7382-9184)). GitHub's **Cite this repository** button gives other formats.

## Help improve it

People and AI agents are both welcome. Start with [AGENTS.md](AGENTS.md).

[MIT License](LICENSE) · [Bundled font and icons](THIRD-PARTY.md)
