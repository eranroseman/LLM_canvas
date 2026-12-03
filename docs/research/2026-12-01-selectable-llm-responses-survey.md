# Selectable LLM responses: a literature and product survey

A chat reply lists papers on creativity in visualization. The reader wants to know how the authors of one paper studied design fixation. The title, venue, and contribution are already in the same row. Can the reader point to that row, ask a question, and return to comparing papers without retyping the title or losing their place? [Project brief and example table](../lecture-21-assignment-3.md)

The proposed design keeps the reader in the conversation. Selecting a row, list item, or phrase gives them a place to ask for detail. Dismissing an item lets them narrow what the conversation covers next.

## What existing tools already do

These tools accept a selection and put it to different uses. The comparison reflects their documented behavior on December 1, 2026.

| Starting point | What the reader can do | Where the result appears |
|---|---|---|
| A passage in an ordinary chat reply | Select text and choose Ask or Explain in Open WebUI, or add one or more excerpts to LibreChat. | The excerpt goes into the message composer. The reader can add a question and continue in the main thread. [Open WebUI][90] · [LibreChat][91] |
| A table created from an uploaded data file | Select rows, columns, or cells and ask ChatGPT about those values. | ChatGPT answers in the conversation using the selected data. [ChatGPT Data Analysis][60] |
| A cell in a literature review | Click a finding in Elicit’s paper table. | The supporting passages open for that cell so the reader can check the finding. [Elicit][74] |
| A passage in a document | Highlight text in Readwise and ask Ghostreader a question. In Gemini Canvas, select text and request an edit. | Readwise keeps the discussion in a sidebar. Gemini applies the revision to the selected text. [Readwise][78] · [Gemini Canvas][65] |
| An excerpt on a spatial canvas | Highlight text in Canvas Chat and start a branch from it. | The follow-up becomes a connected node that the reader can explore independently. [Canvas Chat][94] |

In CanvasConvo’s five-day study of 24 people using chat alongside a branching canvas, chat remained central and some participants found it hard to tell what context a branch inherited. That experience favors starting with selection inside the familiar chat view. [CanvasConvo][7]

## Designing the interaction

### Identify the passage

The same words can belong to several possible targets, as Saund and Lank illustrate with a cell that belongs to both a row and a column. In the first prototype, dragging the mouse across *design fixation* selects those words for copying or a question. Within a table row, “Use whole row” expands the selection to all its cells. Within a bullet or numbered item, “Use whole item” selects the entire list item. [Saund and Lank, §3.6][125]

DirectGPT lets users point to the object they want to change and type an instruction. In a 12-person study of edits to text, code, and graphics, trials averaged 56 seconds with DirectGPT and 117 seconds with ChatGPT, including trials that reached the three-minute limit. [DirectGPT, §§3–4][1]

To draw, the reader explicitly turns on “Draw to select,” circles a passage with a mouse or pen, and inspects the highlighted text before choosing an action. Penquiry snapped loose circles and underlines to PDF characters. Participants said they could see what the system had recognized, although the difference in ease-of-reference ratings between the two pen versions was inconclusive. In a separate gesture study, people used straight strokes through or under handwriting to select it. Interpreting every line through a title as a dismissal could therefore discard a paper the reader meant to ask about. [Penquiry, §§6–7][6] · [Gero et al., §§4 and 6][40]

### Offer a command or a question

Qlarify tested how readers ask for detail about part of a scientific abstract. In a deployment with 275 users, the three fixed options (*Define*, *Expand*, and *Why*) accounted for 88.2% of expansions. In a later comparison, the researchers dropped *Why* and let readers edit a suggested question. Twelve readers asked an average of 15.0 questions with Qlarify and 9.6 with a question box. One interviewee, however, found the suggested terms so prominent that it was easy to forget any text could be selected. [Qlarify, §§5–7][3]

In the first prototype, selecting text leaves it available to copy. Choosing “More details” on an item or “Explain” on a phrase sends the request immediately. “Ask a question” opens the composer with the selected target visible and waits for the reader to send. “Not relevant” dismisses an item.

### Give the model enough context

The same phrase can mean different things in two parts of a reply. ScholarPhi uses the position of a term to choose the definition that applies at that occurrence. Graphologue identifies both the selected diagram entity and the sentence containing it when asking for an explanation. For a repeated phrase, preserve the exact occurrence and its sentence. For a table row, pair each cell with its column label so the model can distinguish a paper’s venue from its contribution. [ScholarPhi][14] · [Graphologue, §7.3 and Appendix A][2]

Qlarify shows what can go wrong when that structure disappears. Its authors sampled 30 answered expansions for each of four question types. Of the 120 answers, 105 were fully supported by the paper, seven contained inaccurate details, and eight claimed that information was missing. The authors suspected that flattening tables had obscured some of those details. In other cases, the system may have retrieved too little of the paper. The audit scored factual support and left relevance unscored. An answer about the wrong paper can be factually accurate, just as an answer about the right paper can invent a result. [Qlarify, §8][3]

### Place the answer where reading can continue

Qlarify places a short, collapsible answer beneath the sentence a reader asked about and links it to evidence in the paper. In Ivie, 32 programmers using explanations beside generated code answered 90.2% of comprehension questions correctly, compared with 65.0% using chat. They also rated Ivie less distracting. Timing and explanation length also differed between interfaces, leaving the effect of placement alone uncertain. In AnchoredAI’s essay-revision study, 22 writers reported both greater control and higher mental demand with anchored comments. [Qlarify, §4][3] · [Ivie, §§5–6][9] · [AnchoredAI, §4.4][25]

An answer opens beneath its source row, list item, or paragraph. If the reader selects words in that answer and asks another question, the reply follows in the same exchange beneath the original source. Opening an answer at a different source collapses the previous exchange, which the reader can reopen in place.

### Make “Not relevant” reversible

“Not relevant” leaves its scope ambiguous. Does the reader want this paper out of sight, out of the next request, or fewer papers like it? Graphologue’s collapse hides diagram detail. Memory Sandbox grays out a hidden memory item and withholds it from the agent’s context. Its authors presented this as a design probe. In a separate study of editable chat history, participants using Mutable Transcripts wanted access to text that had been overwritten. [Graphologue, §§7.3 and 10.2][2] · [Memory Sandbox, §2.2][26] · [Mutable Transcripts][30]

For this interface, dismissal should exclude one item from later requests in the thread. Collapse the row to its title, show its excluded status, and provide Undo. Other papers on the topic remain eligible. The application controls what it sends, while the model can still mention a paper independently.

## Applying the findings to this project

The Vue client renders the latest Markdown response with marked and DOMPurify. It sends only the input text to Flask, and Flask makes a single-message request. A follow-up therefore needs a durable link between the displayed selection and the originating reply. [Chat client](../../client/src/components/Chat.vue) · [Flask endpoint](../../server/app.py)

1. **Capture the target.** Keep the original question and Markdown. Assign rows and list items identifiers within their reply. For a text selection, save the quote, surrounding words, and source block before the question box takes focus. These let the client find the same occurrence after a re-render. [Selection API][128] · [W3C text quote selector][127]
2. **Build the request.** Send the selected item, its structural context, the command or question, and the originating question. Assemble the request from the active items so a dismissed row cannot slip back in through a copy of the full reply.
3. **Attach the result.** Keep the selected passage with each question. For a question about an earlier answer, append the new turn to that answer’s exchange. If a supporting passage is available, link to it. InkSync handles new factual claims by suggesting search queries so the reader can judge the evidence. [InkSync, §§4.2–4.3][5]

## What to test

The open question is whether these interactions work well together when someone reads an ordinary chat reply. Compare the proposed interface with quoting the selection into the composer. Hold the papers, the model, and the context sent to it constant across interfaces.

| Reading task | What to measure |
|---|---|
| Ask how the fixation paper’s authors studied the problem, then resume comparing papers. | Score whether the answer addresses the intended paper and whether its details can be verified in the paper. Measure time to resume browsing and how often readers lose their place. |
| Explain the second occurrence of a phrase that has different meanings in two passages. | Check that the answer uses the intended sense. Record selection corrections, extra prompts, and accidental activation while copying. Try the task with keyboard, mouse, and touch. |
| Dismiss a paper, ask about the remaining work, then undo the dismissal. | Inspect the requests before and after Undo. Record what readers expected the dismissal to affect and whether the model mentioned the excluded paper despite its absence from the request. |

In a separate test, vary only the context sent to the model. In one request, send the question and the selected row with its column labels. In the other, also include the rest of the active reply. Score both answers for relevance and factual support.

**Review scope.** The December 1, 2026 survey catalogued 147 references. The December 3 revision checked 56 distinct full texts supplied in `sources/`. The detailed survey records additional studies, products, and excluded leads. [Bibliography](../references.bib) · [Detailed survey and screening record](https://github.com/eranroseman/LLM_canvas/blob/929d09d037d5c50cd9a9f6985d4419e7a984eedf/docs/research/2026-12-01-selectable-llm-responses-survey.md)

[1]: https://arxiv.org/pdf/2310.03691
[2]: https://arxiv.org/pdf/2305.11473
[3]: https://arxiv.org/html/2310.07581v2
[5]: https://arxiv.org/pdf/2309.15337
[6]: https://arxiv.org/html/2609.19870
[7]: https://arxiv.org/html/2605.15848v2
[9]: https://arxiv.org/html/2403.02491
[14]: https://arxiv.org/abs/2009.14237
[25]: https://arxiv.org/html/2509.16128v1
[26]: https://arxiv.org/abs/2308.01542
[30]: https://arxiv.org/html/2609.31354
[40]: https://www.cs.columbia.edu/~chilton/web/my_publications/GeroElicitingGesturesDIS2022.pdf
[60]: https://help.openai.com/en/articles/9213685-extracting-insights-with-chatgpt-data-analysis
[65]: https://support.google.com/gemini/answer/16047321?hl=en&co=GENIE.Platform%3DDesktop
[74]: https://support.elicit.com/en/articles/14759154-systematic-reviews-in-elicit
[78]: https://docs.readwise.io/reader/guides/ghostreader/overview
[90]: https://docs.openwebui.com/getting-started/quick-start/settings/
[91]: https://www.librechat.ai/docs/features/message_actions
[94]: https://ericmjl.github.io/canvas-chat/how-to/highlight-and-branch/
[125]: https://saund.org/papers/saund-lank-minimizing-modes-chapter-spr-v2.pdf
[127]: https://www.w3.org/TR/annotation-model/
[128]: https://developer.mozilla.org/en-US/docs/Web/API/Selection
