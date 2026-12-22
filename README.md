<img src="assets/icon.svg" width="56" alt="">

# Argument Topology

Argument Topology is an application for mapping arguments. It draws a claim, the reasons that support it, the evidence beneath those reasons and the objections they must answer, so that the structure of an argument can be examined, taught and disputed.

[Open the application](https://mustafaakben.github.io/argument-topology/) &nbsp;|&nbsp; [Download](https://github.com/mustafaakben/argument-topology/releases/latest/download/index.html) &nbsp;|&nbsp; [Documentation](docs/FORMAT.md) &nbsp;|&nbsp; [Citation](#citation)

<img src="assets/figure-1.png" width="100%" alt="An argument map with three lines of support, one objection and a reply, leading to the conclusion that no opinion should be silenced">

<sub>**Figure 1.** The argument against silencing opinion, after J. S. Mill, *On Liberty* (1859), chapters II and III.</sub>

## Overview

A map can be written as plain text or built on the canvas, and converted between the two at any time. The application is a single HTML file. It needs no installation or account, runs without a connection, and stores maps in the reader's own browser.

## Notation

Each line holds one idea. Indentation shows which idea it bears on, and the opening word states how. Figure 1 is written as follows.

```
Conclusion: No opinion should be silenced
  because: The opinion may be true
    because: To silence it is to assume our own infallibility
  because: It may contain a portion of the truth
  because: Even a true belief needs a challenge
    because: Uncontested, it is held as a dead dogma
  but: Some words incite harm
    reply: Restrain the incitement, not the opinion
```

The [format reference](docs/FORMAT.md) lists the remaining terms.

## Examining an argument

| | |
|---|---|
| **Check** | Lists structural questions: reasons without support, objections without a reply. |
| **What if** | Withdraws an idea and shows which conclusions depended on it. |
| **Compare** | Lays two maps, or two versions of one map, over each other. |
| **Present** | Introduces the argument one idea at a time, in order of reasoning. |

## Where to begin

| | |
|---|---|
| **For students** | [The application](https://mustafaakben.github.io/argument-topology/) and [how to write a map](docs/FORMAT.md) |
| **For teachers** | [Teaching guide](docs/TEACHING.md) and [argument schemes with examples](docs/SCHEMES.md) |
| **For AI agents** | [Skill and map checker](skills/argument-map/SKILL.md) |
| **For contributors** | [Working guide](AGENTS.md), [tasks](TASKS.md) and [changelog](CHANGELOG.md) |

## Teaching materials

The [teaching guide](docs/TEACHING.md) sets out a first session, assignments and questions for reading a student's map. [Five argument schemes](docs/SCHEMES.md), after Walton, Reed and Macagno (2008), each come with a short passage, a finished map and critical questions to answer.

[Twenty worked examples](examples/everyday-education.json) accompany the built-in templates. They were composed for practice and are not sourced claims. They can be loaded through **Templates → Load a file**, as can the [empty schemes](examples/walton-schemes.json).

Any map can also be issued as a reconstruction exercise. The exercise file contains its own solution and is unsuitable for graded work.

## Use with AI agents

The repository includes a [skill](skills/argument-map/SKILL.md) that instructs an agent to draft a map from a reading, mark unsupported claims and return questions to the author. Judgement about the argument remains with the reader.

## Worked example

> If all mankind minus one, were of one opinion, and only one person were of the contrary opinion, mankind would be no more justified in silencing that one person, than he, if he had the power, would be justified in silencing mankind.
>
> J. S. Mill, *On Liberty* (1859), chapter II

Mill's sentence is famous. The argument behind it is harder to see. Figure 1 sets it out as three separate lines of support, one objection and a reply.

Suppose a critic rejects the premise that silencing an opinion assumes our own infallibility. **What if** withdraws that premise and follows the consequences.

<img src="assets/figure-2.png" width="100%" alt="With one premise withdrawn, the reason it supported falls, and the conclusion keeps two of its three supports">

<sub>**Figure 2.** The same argument with one premise withdrawn.</sub>

One line of support falls. Two remain, and the conclusion still stands. A critic of Mill has more work to do, and the map shows where.

To examine the map yourself, download [`on-silencing-opinion.txt`](examples/on-silencing-opinion.txt) and choose **File → Open file** in the application. Text can also be pasted directly onto the canvas.

## Citation

Akben, M. (2026). *Argument Topology* (Version 1.1.0) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25537634

This DOI always leads to the latest version. Each version also has its own, listed on [Zenodo](https://doi.org/10.5281/zenodo.25537634).

Mustafa Akben, Assistant Professor of Management and Director of AI Integration, Elon University. ORCID [0000-0001-7382-9184](https://orcid.org/0000-0001-7382-9184).

## License

Released under the [MIT License](LICENSE). The bundled font and icons are [separately licensed](THIRD-PARTY.md).
