# ADR-0001: Answer follow-ups from available evidence

## Context

In the first version, “More details” explains a single selection using the originating reply and any available source passage for that item. If a row says the authors interviewed 15 practitioners and the reader asks for the interview questions, the answer can report those questions only if the available material contains them. Otherwise it tells the reader that the questions are missing.

## Decision

Answer from the originating reply and any available source passage. A title identifies the paper; automatic paper lookup is outside this version because verifying additional facts requires finding and reading the paper. [Research on context and evidence](../research/2026-12-01-selectable-llm-responses-survey.md#give-the-model-enough-context)

Each follow-up includes the original question. For a selected row, include its cells with their column labels. For a selected phrase, include that occurrence and its containing sentence. Include a wider passage when the reader explicitly refers to it.

## Consequences

The system can explain supplied evidence and identify missing details, but it does not verify claims by retrieving the paper automatically.
