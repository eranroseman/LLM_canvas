# ADR-0002: Scope dismissal to one item in one conversation

## Context

Readers may want to rule out one paper while continuing to ask about other papers on the same topic. A dismissal that hides or excludes more than the selected item would remove eligible context.

## Decision

“Not relevant” excludes the selected item from subsequent requests in the current conversation. For a paper row, keep its title visible with an excluded status and Undo, so the reader can see and reverse the choice. [Research on reversible dismissal](../research/2026-12-01-selectable-llm-responses-survey.md#make-not-relevant-reversible)

## Consequences

Other papers stay eligible, and the dismissal does not carry into another conversation. Undo restores the item for future follow-ups.
