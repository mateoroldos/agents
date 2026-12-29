# Craft

How I build software with agents. These are the same notes I read and my agents use.

[Engineering](#engineering) · [Design](#design) · [Writing](#writing) · [Tools](#tools) · [Setup](#setup)

## Engineering

- [Thinking in types](skills/type-driven-development/SKILL.md) · What can the compiler rule out before I write a test?
- [Modeling the domain](skills/type-driven-development/references/MODELING.md) · Which states should be impossible to represent?
- [Designing modules](skills/type-driven-development/references/MODULES.md) · If I delete this abstraction, [where does the complexity go?](skills/type-driven-development/references/MODULES.md#the-deletion-test)
- [Reliability](skills/type-driven-development/references/RELIABILITY.md) · What happens if a payment succeeds but the response never arrives?
- [Testing](skills/testing-principles/SKILL.md) · Which regression would slip through without this test? [Write a test](skills/testing-principles/references/writing.md) or [audit a suite](skills/testing-principles/references/audit.md).
- [Effect](skills/effect-patterns/SKILL.md) · When does a function deserve to become a [service](skills/effect-patterns/references/SERVICES.md)?
- [Effect setup](vendor/skills/effect-ts/SKILL.md) · Start a project with the Effect team's installation guide.

## Design

- [Design engineering](skills/design-engineering/SKILL.md) · Would I still want this animation the hundredth time I open the menu?
- [Components](skills/design-engineering/references/COMPONENTS.md) · Where should a popover appear to grow from?
- [Motion](skills/design-engineering/references/MOTION.md) · How should an element follow a drag and settle on release?
- [Easing](skills/design-engineering/references/EASING.md) · How can two transitions of equal duration feel different?
- [Performance](skills/design-engineering/references/PERFORMANCE.md) · How can I spot a glitch that lasts a single frame?
- [Pixel trailer](skills/pixel-trailer/SKILL.md) · What story would make someone remember this product?

## Writing

- [Writing principles](skills/writing-principles/SKILL.md) · Where will someone look for this fact?
- [Plans](skills/writing-principles/references/plan.md) · What do we need to agree on before writing code?
- [Pull requests](skills/writing-principles/references/pr.md) · What does the reviewer need to know that the diff leaves out?

## Tools

- [Jujutsu](skills/jj/SKILL.md) · Organize changes, recover work and [open a pull request](skills/jj/references/landing.md).
- [Machine tools](skills/machine-tools/SKILL.md) · Decide what to install through mise and what to run once.
- [Repo librarian](skills/repo-librarian/SKILL.md) · Compare how other projects solve a problem.
- [Agent browser](vendor/skills/agent-browser/SKILL.md) · Exercise a running app with Vercel's browser CLI.
- Plannotator · [Annotate a document](skills/plannotator-annotate/SKILL.md), [revisit the last reply](skills/plannotator-last/SKILL.md) or [review code](skills/plannotator-review/SKILL.md).

## Setup

[Global instructions](AGENTS.global.md) cover how we work and ship across projects. [Repository instructions](AGENTS.md) cover maintaining this collection.

The sync script needs Fish. The doctor also uses Bun to parse YAML.

Run these from the checkout you want Claude Code, Codex, opencode and Pi to read. Edits there are live through symlinks.

```fish
./agents-sync.fish
./agents-doctor.fish
```

| Harness | Instructions | Skills |
| --- | --- | --- |
| Claude Code | `~/.claude/CLAUDE.md` | `~/.claude/skills/<name>` |
| Codex, opencode, Pi | their own global `AGENTS.md` | `~/.agents/skills/<name>` |

Each skill gets its own link so files a harness writes alongside it stay out of this repo. See [harness paths](harnesses.fish) for the exact destinations.

## Maintaining the collection

Keep skill names unique across [my skills](skills/) and [third-party skills](vendor/skills/). Within a skill, refer to other skills by name.

Run `./agents-sync.fish` after adding, moving or removing a skill, then `./agents-doctor.fish` to check names, metadata, vendor lock entries and links.

### Third-party skills

| Mode | When | Where |
| --- | --- | --- |
| Adopt | use it unchanged | `vendor/`, installed and updated by the skills CLI |
| Adapt | you want to change it | `skills/<name>`, plus a row in [CREDITS.md](CREDITS.md) |
| Try | one-off use | `npx skills use <owner>/<repo>@<skill>`, nothing installed |

`vendor/` is the [skills CLI](https://github.com/vercel-labs/skills)'s project: run it from there so it writes
`vendor/skills/` and `vendor/skills-lock.json`. `-a openclaw` is used only because its project skills directory
is `skills/`. Read the diff after every update: skills run with full agent permissions.

```fish
cd vendor
npx skills add <owner>/<repo> -s <skill> -a openclaw --copy   # install
npx skills update -p                                          # update
cd .. && ./agents-sync.fish
```
