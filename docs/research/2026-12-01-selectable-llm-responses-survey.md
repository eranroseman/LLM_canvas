# Selectable LLM Responses: A Literature Review and Survey of Existing Solutions

**Date:** 2026-12-01
**Purpose:** background for designing a web tool that turns an LLM chat reply into a canvas the user can select from and ask follow-ups about.

## 1. Scope and method

This review covers research and products that let a person select part of an LLM response (a table row, a list item, a phrase or a region) and ask a follow-up about that part only. It also draws out the implications for the planned stack: a Vue 3 + Bootstrap client that renders markdown with marked and DOMPurify (d3 is available), and a single-turn Flask server that calls an OpenAI-compatible chat API. The search covered seven angles: select-and-follow-up research systems; non-linear and branching chat; pen and sketch input; classic HCI, hypertext and IR foundations; shipped products; implementation building blocks; and a gap-fill pass that answered a critic's review of the first draft. Each candidate was checked against a primary source: the paper's PDF or HTML, the vendor's help pages or release notes, the project's source code or README, or official staff replies on the vendor's forum. The bibliographic fields and every technical claim were compared with that source, and a supporting quotation was recorded. Of the 163 candidate entries that reached verification, 143 were confirmed as written, 19 were confirmed after corrections (wrong venues, dates or titles, or claims that overstated the source), and 1 was marked unverifiable. Several angles found the same works, so merging duplicates leaves 147 distinct works, all cited below. Another 47 leads were dropped before verification, because no primary source could be opened, because they were never checked, or because they were off-topic. Appendix A lists them. Product descriptions reflect the sources as of 2026-12-01. Where a description rests on forum posts or user-filed issues, this is flagged.

The design requirements referred to throughout are:
**DR1** mimic familiar chat interfaces such as ChatGPT;
**DR2** let the user directly select part of the response, working like a drawing canvas;
**DR3** provide defaults for common commands such as "provide more details about this item" and "this item is not relevant";
**DR4** make the follow-up response match the selection;
**DR5** keep the interaction minimal and not distracting.

## 2. Key takeaways for design

- **Keep the chat as the main surface and add selection on top of it (DR1, DR2).** In a five-day field study of a chat-plus-canvas interface, chat stayed central, and some participants never used the canvas [7]. OpenAI removed its separate canvas from GPT-5.5 models in May 2026 [58]. "Select text, get a floating action, quote it into the composer" is now standard in ChatGPT [57], Claude.ai [62], Open WebUI [90] and LibreChat [91]. DirectGPT keeps one prompt box, which acts on the selection when there is one and on the whole response otherwise [1].
- **Snap rough selections to a meaningful unit, and show what was captured (DR2).** Penquiry redraws a loose circle or underline so that it encloses the nearby text, which removed users' uncertainty about what they had referenced [6]. Sloppy Selection [125], Android Smart Text Selection [89] and Apple Data Detectors [120] also resolve imprecise input to units. In this stack, `closest('tr, li, p')` returns the row or item [129], and `Intl.Segmenter` returns sentences [134]. Native selection stays available for phrases.
- **Offer two or three verbs plus free text (DR3).** The default sets converge: Explain/Examples/Trim [2], Define/Expand/Why plus one AI-suggested question [3], Prompt/Explain/Questions/Subtopics [4], and Ask/Explain [90]. In Qlarify's studies, participants in one study clicked the AI-suggested question most often (40.1%), but in the 275-user field deployment 88.2% of interactions used the static buttons [3]. Defaults narrow the "gulf of envisioning", users' difficulty in knowing what to ask and how [31]. The first level should stay small [110].
- **Show the answer next to the selected item (DR4, DR5).** Code explanations anchored next to the code were rated significantly less distracting than a chat baseline [9]. Qlarify [3] and Graphologue [2] place answers at the source sentence or paragraph. ChatGPT users ask for answers "directly below or near the selected content" [56], and Nielsen Norman Group (NN/g) calls the scrolling chat window poor support for referring back to earlier output [48]. On the other side, answers that can appear anywhere remove the "single point of focus" [115], and anchoring raised mental demand in a controlled comparison [25]. A reasonable compromise is one collapsible anchored answer at a time, which the user can promote into the thread.
- **Send one self-contained prompt per follow-up (DR4).** It should contain the original question, the full answer, the exact selection with its row or sentence and table header, the command, and a format rule. Spreading information across turns costs LLMs 39% on average, while one concatenated turn recovers about 95% [27]. DirectGPT marks the selection inside the full passage [1]. Graphologue and Textoshop ask for the original format [2][10], and lost formatting was a barrier to adoption in Componentization [12]. The provider API is stateless, so Flask must resend at least the previous reply [146].
- **Make "not relevant" a change of state, not an appended "don't mention X" (DR3).** Negated instructions get worse as models scale [45] and fail most when the model most wants to mention the item [46]; avoiding a named entity is a known failure mode [47]. Non-experts write such instructions anyway [33]. Removing the item from the resent context fits Mutable Transcripts, which participants preferred on all five measures [30]. The effect also has to be visible: YouTube's "Not interested" prevented only about 11% of similar unwanted recommendations, and 39.3% of surveyed users felt the controls changed nothing [55]. A struck-through or collapsed stub with Undo keeps the action reversible [102][107][112].
- **Trigger on demand, next to the selection, and make dismissal easy (DR5).** Toolbars that pop up automatically draw complaints [57][62], and Monica moved its toolbar behind a shortcut because it was "annoying" [72]. Shipped mitigations include a 3-character minimum [93], a hint that is off by default plus a keyboard trigger [71], and a faded toolbar with an opt-out [87]. Theory agrees [106][108], and Office Smart Tags, which marked every recognized item in advance, were deprecated [88].
- **Show what context each follow-up used (DR4, DR5).** CanvasConvo users did not know "what the branch knows" [7]. A quoted chip such as "About row 3: ..." gives positive evidence of grounding [103]. LibreChat stages excerpts as removable chips [91], and Memory Sandbox makes context items toggleable [26].
- **State the novelty claim narrowly.** Since 2024, ChatGPT has allowed row, column and cell selection in tables built from uploaded data files [60]. Elicit shows supporting quotes for a clicked paper-table cell [74], and item-level "Not interested" is standard in feeds [80]. No surveyed system does two things: snap selections to rows and items of markdown tables in *ordinary chat replies*, and carry "not relevant" into *later LLM turns*.

## 3. Design-space taxonomy

Each row below is an option observed in at least one source.

### (a) Selection target granularity

| Option | Exemplars | Note |
|---|---|---|
| Character or word span | ChatGPT [57], InkSync [5]; TreeChat snaps to words [95] | Needed for "what does this phrase mean". |
| Sentence | Fang et al. [21]; Graphologue sends the containing sentence [2] | Snap with `Intl.Segmenter` [134]. |
| Suggested entity or term | Qlarify [3], ScholarPhi [14], Paper Plain [13] | 77.5% (interviews) and 80.4% (field) of Qlarify expansions started from suggested entities [3]. |
| Block (paragraph, list item) | Selenite [15], Componentization [12]; paragraph resolution recommended [54] | `<p>`, `<li>` from marked. |
| Table cell, row or column | ChatGPT Data Analysis [60], Elicit [74]; Cycle Tap Select steps cell, row, column, table [125]; user requests [56] | The motivating scenario. |
| Several objects or a region | DirectGPT Ctrl-click [1], ChatGPT browser box [61], tldraw marquee [99], LibreChat multi-quote [91] | A native Selection holds one range only [128]. |
| Whole message | ChatGPT branch [58], CanvasConvo [7], LibreChat Fork [92] | Too coarse for DR2. |

### (b) Selection gesture and modality

| Option | Exemplars | Note |
|---|---|---|
| Native text drag | Almost every chat UI [57][62][90][91][93] | Familiar; must not block copying. |
| Click or hover on a unit | Selenite [15], Heptabase [73], Claude Science element click [63] | Cheap when the unit, such as a row, is obvious. |
| Explicit selection mode | Gemini "Select & ask" [65], Image Wand [86], Circle to Search [81] | Thinkink users could not tell when ink was being interpreted [37]. |
| Freehand stroke | Penquiry [6], Goodnotes [83], OneNote [82], Word [84], Apple Scribble [85] | Users agree only on circling and on a line through or under text [40]. |
| Keyboard | VS Code [71], Readwise [78], Monica [72] | Also an accessibility path. |
| Drag onto the prompt | DirectGPT drag onto "this" [1] | Deixis, as in Put-That-There [104]. |

### (c) Command invocation

| Option | Exemplars | Note |
|---|---|---|
| Preset buttons at the selection | Open WebUI [90], CanvasConvo [7], InkSync [5], Office Mini Toolbar [87], Notion [70] | The dominant pattern. |
| Presets plus suggested questions | Qlarify [3], Penquiry [6], Kindle [79], ChatGPT Data Analysis [60] | Suggestions cost an extra call. |
| Menu depends on what is selected | Readwise [78], Mistral [68], Data Detectors [120], Smart Tags [88] | Row: "More details"; sentence: "Explain". |
| Free text only | ChatGPT [57], Claude.ai [62], LibreChat [91] | The baseline. |
| Saved prompts become buttons | DirectGPT [1], ABScribe [11], AI-Instruments [22] | Nice to have. |
| Gesture as command | Word strike-through [84], Scribble scratch-out [85], marking menus [122], Scriboli [123], Code Shaping [36], AnnotateGPT [38] | Command gestures showed low agreement [40]. |
| Preview of the command | Sensecape [4], CanvasConvo [7], feedforward [18][109] | A tooltip showing the prompt is cheap. |

### (d) Where the follow-up appears

| Option | Exemplars | Trade-off |
|---|---|---|
| New turn at the bottom | ChatGPT [57], Claude.ai [62], LibreChat [91], Open WebUI [90], NotebookLM [77] | Familiar; pulls the user away from the passage. |
| Inline expansion under the anchor | Qlarify [3], Graphologue [2], cc-stretch [100], Fluid Documents [111] | Keeps the user's place; can scatter attention [115]. |
| Margin note or popover | Penquiry [6], Ivie [9], AnchoredAI [25], Paper Plain [13], ScholarPhi [14] | Needs width. |
| Side thread or lane | InkSync [5], TreeChat [95], Tangent [96], Claude Science [63], Readwise [78], Goodnotes [83] | Keeps the main thread clean. |
| Separate branch | ChatGPT [58], LibreChat [92], ContextBranch [28] | High disruption. |
| Node on a spatial canvas | Sensecape [4], Canvas Chat [94], Mindalogue [24], Obsidian [97], tldraw [99], Heptabase [73] | Conflicts with DR1. |
| In-place replacement | DirectGPT [1], Textoshop [10], ChatGPT canvas [59], Gemini [65][66], Claude artifacts [64], VS Code [71], big-AGI [93], In-Place Feedback [16] | Suits editing; needs undo. |

### (e) Context sent to the model

| Option | Exemplars | Note |
|---|---|---|
| Selection only | Canvas Chat [94], Tangent [96], Textoshop [10] | Too little for "what does this mean". |
| Selection as blockquote plus history | Open WebUI [90], LibreChat [91], ChatGPT [57] | No structural context. |
| Selection plus nearby context | InkSync [5], Graphologue [2], Image Wand [86], Shape of AI "Inpainting" [53] | |
| Full response with the selection marked | DirectGPT [1]; numbered marks in Set-of-Mark [41] | The strongest DR4 recipe. |
| Structural neighbourhood | Thinkink [37], Mindalogue [24], TreeChat [95], ChatGPT browser metadata [61], degree of interest [113] | For a row: header, row, table. |
| Quote with prefix and suffix | W3C TextQuoteSelector [127] | Tells repeated text apart. |
| Retrieval over a source | Qlarify [3], Readwise [78] | Unneeded here. |
| Screenshot with marks | tldraw [99], Code Shaping [36], red circle [42], ViP-LLaVA [43], GPT-4V [44] | Unneeded: the reply is text. |
| Source, quote and note | Claude Science [63] | A clean payload shape. |

### (f) Handling negative feedback

| Option | Exemplars | Note |
|---|---|---|
| Remove from view | Graphologue Trim [2], big-AGI Cut [93] | Needs undo. |
| Strike through | big-AGI Strike [93], Word ink deletion [84] | Visible, familiar. |
| Collapse to a stub | Graphologue [2], LiquidText [112], fisheye views [113] | Reversible. |
| Exclude from context | Componentization [12], Memory Sandbox [26], Mutable Transcripts [30] | Affects later turns. |
| Relevance filtering or checkboxes | Knowledge Navigator [23], ExploreLLM [29] | |
| Two scopes of dismissal | YouTube [80], measured as weak [55] | "This row" versus "rows like this". |
| Reformulate the next query | Rocchio feedback [116], critiquing [117] | The classic theory. |
| Silent context update | MCP Apps `ui/update-model-context` versus `ui/message` [147] | "Not relevant" updates context; "More details" asks. |

## 4. Research literature

### 4.1 Direct manipulation of LLM output

| Work | What it does and how | Relevance |
|---|---|---|
| DirectGPT, CHI 2024 [1] | A layer over ChatGPT. Users click or Ctrl-click words, passages, code or SVG elements, and the prompt applies to "N selected elements". Only the selection is regenerated; the model sees the full passage with the selection as `<blank>` or inside ID-tagged delimiters. Selected objects pulse while waiting. Users made 84% of prompts by direct manipulation and edited about 50% faster than in ChatGPT. | Closest precedent for DR1 to DR4; it edits, whereas this project asks. |
| Textoshop, CHI 2025 [10] | Drawing tools applied to text ("words as pixels"). It sends only the selection, reformats the output to match, and animates the changes. | The canvas metaphor (DR2). |
| ABScribe, CHI 2024 [11] | Selected text holds variations, previewed on hover; typed instructions become reusable buttons. Twelve writers reported lower workload. | User-grown defaults (DR3). |
| InkSync, UIST 2024 [5] | A pop-up on the selection: Comment opens a side conversation focused on the span and nearby context; Brainstorm lists 3 to 5 paraphrases; new facts can be verified. | A prompt recipe (DR4). |
| Wordcraft, EACL 2021 workshop [8] | Offers "elaborate" and "rewrite" only while text is selected. | An early "more detail" default. |
| In-Place Feedback, EMNLP 2026 [16] | Users edit a wrong span in the previous response, and the dependent text is regenerated. It beat multi-turn feedback on five benchmarks; 15 users preferred it, and a mixed mode scored highest. | Anchored feedback beats re-describing; keep the chat box. |
| Componentization, arXiv 2025 [12] | Splits a response into components to edit, toggle or regenerate. In a small study (n=4), lost formatting and the "Edit"/"Regenerate" labels confused users. | Keep the rendered DOM; name commands by intent. |
| AI-Instruments, CHI 2025 [22] | Treats prompts as reusable instruments applied to image regions. | Commands as tools. |
| Interaction-Augmented Instruction, CHI 2026 [20] | A model built from 66 interfaces, including "Referenced Artifact as Part of Instruction". | Positions the project. |

### 4.2 Reading, explaining and expanding a selected part

| Work | What it does and how | Relevance |
|---|---|---|
| Qlarify, UIST 2024 [3] | Readers brush a span or click an AI-underlined entity in an abstract. A palette offers Define, Expand, Why and one editable suggested question. The answer (at most three sentences) is an indented block under the sentence, tagged with its question, fading from blue to gray, and collapsible. Studies: N=9, 275 and 12; users asked 15.0 versus 9.6 questions with a QA baseline. | The strongest single template for DR3 to DR5. |
| Graphologue, UIST 2023 [2] | A node menu offers Explain, Examples, Trim and collapse, and the answer is appended to the paragraph. The prompt passes the sentence, the entity and the full response, caps the length, and keeps the format. In the formative study (N=10), one participant wanted to highlight a line and ask "what does this line mean?" | Motivation and a prompt template. |
| Sensecape, UIST 2023 [4] | An expand bar (Prompt, Explain, Questions, Subtopics); hovering a button previews its prompt. | Transparent defaults. |
| Ivie, CHI 2024 [9] | Explanations anchored beside generated code: comprehension was 90.2% versus 65.0% with chat, workload was lower, and Ivie was rated less distracting. | Evidence for in-situ answers. |
| Paper Plain, TOCHI 2023 [13] | On-demand gists placed as close to the text as possible without covering it. | Adjacent, on demand. |
| ScholarPhi, CHI 2021 [14] | Shows the definition that applies at the clicked position. | Context depends on position. |
| Selenite, CHI 2024 [15] | A hover button on each paragraph asks for finer analysis. | Hover as an alternative to dragging. |
| Fang et al., IUI 2026 [21] | Users tag a sentence Goal, Novelty, Method or Result, and agents answer only on click. Forty-six researchers improved their critical-thinking scores over two weeks. | Domain labels for a paper table. |
| Chen et al., CHI EA 2026 [17] | Learners proposed brief on-demand explanations of highlighted terms. | Evidence of demand. |
| Knowledge Navigator, Findings of EMNLP 2024 [23] | Clusters papers into topics, filters irrelevant ones, and expands subtopics. | "Drill into this"; filtering. |

### 4.3 Non-linear chat, context and history

**CanvasConvo** [7] paired chat with a branching canvas. In a five-day field study (N=24, 165 conversations, 79 branches), chat stayed central, view switching confused some users, and branch context was opaque. Its selection toolbar (shorten, expand, rephrase, summarize, critique, with a preview to confirm) shows that such a toolbar fits inside a transcript. **Mindalogue** [24] (arXiv preprint; CHI acceptance unconfirmed) passes the parent node as context and avoids duplicate nodes. In **ExploreLLM** [29], checked options shape later answers. **AnchoredAI** [25] is the only controlled comparison found of anchored versus chat follow-up (N=22). Anchoring raised users' sense of control (4.1 versus 3.5) but also mental demand (80.7 versus 51.8), and chat users pasted 199.1 versus 35.2 words per paste. **Memory Sandbox** [26] makes context visible and toggleable. **ContextBranch** [28] isolates tangents and cut context by 58.1% in simulation. The 39% multi-turn drop [27] motivates self-contained prompts. In **Mutable Transcripts** [30], 17 users preferred editable history, but they worried about losing original text, which argues for undo.

### 4.4 Pen, sketch and visual prompting

**Penquiry** [6] (UIST 2026) snaps a pen circle or underline to the text and suggests four questions. It puts the answer in a margin note linked to the mark by a dotted arrow, with follow-ups as tabs inside it; two studies (N=16 each) found it reduced the overhead of asking. **Code Shaping** [36] (CHI 2025, N=18) found that participants used arrows inconsistently, so it added explicit command brushes and showed its interpretation before editing. **Thinkink** [37] showed that an unclear mode confuses users. **AnnotateGPT** [38] asks the user to confirm the inferred purpose of each mark, and **Inkitiate** [39] reuses earlier results as context. Elicitation found agreement for selecting by circling or by a straight line, and low agreement for commands [40]. Models can resolve "this" from numbered marks [41], a red circle [42], free-form markers [43] or drawn pointers [44]. This supports enclosure as a gesture, but because these replies are already text, screenshots are unnecessary.

### 4.5 Prompting difficulty and its failure modes

Users struggle to know what to ask and how; suggested prompts help [31], and ready-made prompts "rarely suit one's context precisely" [32], which is exactly what a selection supplies. Non-experts write "Do not do X" although "Do Y" works better [33]. Prompt Middleware separates static, template and free-form prompts behind UI controls [19], which maps onto a Flask dictionary of templates. Min and Xia argue for feedforward in generative AI [18]. On negation, failures rise with scale [45], reach 44% under high semantic pressure versus about 5% under low pressure [46], and can only be fixed by training [47].

### 4.6 Generated interfaces as an alternative

A model can generate a whole interface for each answer instead of markdown. Raters strongly preferred such interfaces when speed was ignored, but generation can take "a minute or more" [35]. Jelly generates a data model that users reshape directly [34]. Both support treating rows as objects with stable IDs, but not generating widgets here: the latency, unpredictable layout (against DR1) and model-chosen actions are poor trade-offs for this project.

### 4.7 Practitioner evidence

NN/g saw users copy parts of earlier answers into new prompts ("apple picking") and called for selecting parts "by pointing" [48]. It also names "exploring" a mentioned concept as a common conversation type [49] and recommends GUI controls inside chat [50]. Pattern libraries call for scoped one-click actions [51], a balance of zoom-in and zoom-out follow-ups [52], edits anchored in surrounding context and added alongside the original [53], and paragraph-level selection [54]. ChatGPT users have requested anchored sub-chats, including for "tables and individual cells" [56].

## 5. Existing products and open-source tools

This table reflects each product as described in its sources as of 2026-12-01.

| Product | Selection mechanism | Commands | Where the follow-up appears | Notes |
|---|---|---|---|---|
| ChatGPT "Ask ChatGPT" [57] | Text range in a reply | One button; typed question | Quote in composer; answer at bottom | Web and iOS, not macOS (July 2026); a September 2026 report of a lost source link is disputed by staff. |
| ChatGPT branch and notes [58] | Whole message; text range | Branch in new chat; Start writing; Library | New chat; writing block | Sept 2025; June 2026. |
| ChatGPT canvas [59] | Range in a side document | Writing and coding shortcuts plus text | In place, with versions | Removed from GPT-5.5 in May 2026 [58]. |
| ChatGPT Data Analysis [60] | Row, column or cell range | Typed question or 3 suggested prompts | Normal turn | Uploaded data files only. |
| ChatGPT desktop browser [61] | Click an item or drag a box | Typed question | Chat | Sites can attach item details. |
| Claude.ai "Reply" [62] | Text range | "Reply" | Quote in composer | Weak provenance; see Appendix A. |
| Claude artifacts [64] | Range in an artifact | "Edit with Claude" plus text | In place | Batched requests. |
| Claude Science [63] | Text, image point or HTML element | Comment, or Ask (empty: "What's going on here?") | Pins on the artifact; side chat | Sends file name, quote and note. |
| Gemini Canvas [65] | Range; "Select & ask" mode | Prompt, Suggest edits, length, tone | In place, with versions | |
| Gemini Enterprise [66] | Range or app element | Box at the selection or main composer | Search-and-replace of the span | |
| Gemini web app [67] | Span in a chat reply (2024) | Instruction | In place in the reply | Now documents only follow-up chat. |
| Mistral Vibe [68] | Range in a canvas | Inline field; presets by content type | In place | |
| Copilot Pages [69] | Range in a Page | Ask Copilot | In place in the Page | Chat responses gained Ask Copilot in 2026. |
| Notion AI [70] | Range | Suggested Explain; Ask AI | The block | |
| Apple Writing Tools [75] | Any text, system-wide | Free text above presets | Inline; panel for read-only text | |
| VS Code inline chat [71] | Code range; Ctrl/Cmd+I | Free text | Inline diff with Keep or Undo | Hint off by default. |
| Perplexity [76] | Range in an answer | Show sources | Sources | No generation. |
| NotebookLM [77] | Mind-map node | Implicit question | Main chat | |
| Elicit [74] | Cell; column | View quotes; Add Column | Cell view; new column | No per-row question. |
| Readwise Ghostreader [78] | Range; "G" key | Presets by selection size | Chat sidebar | Editable templates. |
| Kindle Ask this Book [79] | Highlighted passage | Suggested or typed questions | Answer | Scoped to reading position; iOS, US. |
| Heptabase [73] | Card or text; hover | Default and custom actions | Chat panel | |
| Monica [72] | Any web text | Presets, custom prompts | Sidebar | Toolbar now behind a shortcut. |
| Circle to Search [81] | Circle, scribble or tap after long-press | Search; "Add to your search" | Bottom sheet | |
| OneNote Copilot [82] | Ink lasso | Summarize, rewrite, To-Do | Pane | |
| Goodnotes [83] | Lasso | Typed prompts | Sidebar chat | |
| Word Ink Editor [84] | Circle; strike-through | Gestures are commands | In place | |
| Apple Scribble [85] | Circle or underline | Editing options | In place | |
| Apple Image Wand [86] | Tool mode, then circle | Optional text | Image | Uses surrounding content. |
| Open WebUI (OSS) [90] | Range in a reply | Ask, Explain, custom templates | Composer prefill since April 2026; a popover before that | Highlight API keeps the selection visible. |
| LibreChat "Add to chat" (OSS) [91] | Range in one message | "Add to chat" | Chips above composer | 10 excerpts of 1,500 characters max. |
| LibreChat Fork (OSS) [92] | Whole message | Three context options | New conversation | |
| big-AGI (OSS) [93] | Range of 3+ characters | Refer to, Highlight, Strike, Cut, Diagram | Quote chips, or edits the reply | Maps the DOM back to markdown. |
| Canvas Chat (OSS) [94] | Drag in a node | Input plus Branch | New nodes | Selection only. |
| TreeChat (OSS) [95] | Range snapped to words | Typed | Lane beside the passage | |
| Tangent (OSS) [96] | Range (browser extension) | Typed | Temporary side panel | Re-highlights the anchor. |
| Obsidian Augmented Canvas (OSS) [97] | Note | Ask, Generate questions | New note; question on the edge | |
| tldraw Make Real (OSS) [99] | Shapes | Make Real | New shape | Sends an image. |
| Loom (OSS) [98] | Tree node | Generate children | Siblings | Alternatives, not follow-ups. |
| cc-stretch (OSS) [100] | Phrases marked by the model | Click to expand | In place | StretchText revival. |

Two trends pull in opposite directions. In 2026 the products moved answers into the main thread [58][90], while their users asked to stay in place [56][57]. Comprehension verbs appear only in Open WebUI, Notion and Claude Science [90][70][63]; editors mostly ship transformation presets [59][65][75].

## 6. Foundations from classic HCI, hypertext and IR

Hutchins, Hollan and Norman contrast a "conversation" with an intermediary against a "model world" acted on directly [101]. A selectable reply adds a model world to a conversation. Shneiderman's direct-manipulation principles map onto the requirements: keep the object visible, use labelled buttons, and make every action reversible. This 1983 paper popularized the term, which came from his 1982 keynote [102]. Instruments should sit close to their object [108]. Pointing makes reference cheap, and "referential installments" (fix the referent, then comment) match select-then-command [103]. Put-That-There used pointing to resolve "that" [104].

In information-seeking terms, the paper table is an overview, "more details" is details-on-demand, and "not relevant" is a filter [105]. Needs shift with each item read (berrypicking), so flagging items should be easy [119]. Scatter/Gather operates on a user-selected subset [118], and degree of interest guides how much context to send [113]. Relevance feedback moves the next query away from nonrelevant items [116], and critiquing recommenders mix suggested critiques with critiques the user writes [117].

Hypertext offers in-place alternatives to new turns: StretchText [100], Fluid Documents [111], and LiquidText's collapse into thin lines [112]. Readers' marks are "loose designators" that only sometimes follow textual structure [114]. Threaded chat cut turns but lost a "single point of focus" [115]. Guidance on proactivity says to make invocation and termination cheap [106], support dismissal and granular feedback [107], show outcomes before acting [109], and disclose progressively [110]. The Office Mini Toolbar appeared faded and could be turned off [87]. Data Detectors offered actions on demand [120], whereas LiveDoc highlighted structures in advance [121]. For pen input, marking menus serve novices and experts with one gesture [122], Scriboli's "Handle" was the preferred select-then-command delimiter [123], InkSeine anchored queries to ink [124], Sloppy Selection snaps fast strokes to units [125], and a Microsoft patent anchors strokes to words, lines and paragraphs [126].

## 7. Implementation building blocks

| Purpose | Building block | Caveats |
|---|---|---|
| Read the selection | Selection API [128] | One range only; focusing an input hides the selection, so save the Range first. |
| Map a selection to a row or item | `Element.closest()` [129] | Rebuild the row from its cells plus the `th` texts. |
| Snap to sentences | `Intl.Segmenter` [134] | `Selection.modify` lacks sentence granularity in Firefox. |
| Keep the selection painted; mark states | CSS Custom Highlight API [133] | Baseline since June 2025; text styles only. |
| Position the toolbar | Popper virtual elements [141] | Already installed with Bootstrap. |
| Keep row IDs through sanitizing | DOMPurify [139] | `data-*` attributes survive by default. |
| Row identity in marked | marked tokens and renderer [135] | `tablerow()` sees only HTML, and rows have no positions; override `table()`. |
| Exact source positions | markdown-it [136]; marked-token-position [137]; remark [138] | Each has a cost: markdown-it replaces marked, marked-token-position cannot position rows, and remark is a large pipeline. Only needed for splicing. |
| Durable anchors | W3C TextQuoteSelector [127] | Store `{exact, prefix, suffix}` plus a block index. |
| Capture strokes | Pointer Events [132] | `touch-action: none` only in draw mode. |
| Hit-test strokes | `elementsFromPoint` [131]; `caretPositionFromPoint` [130] | Set the overlay to `pointer-events: none`; caret API Baseline only since Dec 2025, so fall back to `caretRangeFromPoint`. |
| Lasso and stroke drawing | d3 [140] | Already installed. |
| Ink polish | perfect-freehand [142]; Rough Notation [143] | Optional; Rough Notation misbehaves inside tables. |
| Shape recognition | $1, $P, $Q [144] | Rotation-invariant; only worth it beyond two or three gestures. |
| Prompt structure | OpenAI prompt guide [145] | XML tags and examples are portable; `json_schema` is OpenAI-only. |
| Provider constraints | DeepSeek docs [146] | Supports `json_object` only; content can come back blank; the API is stateless. |
| Platform protocol | Apps SDK and MCP Apps [147] | Reference only. |

The minimal path needs no new dependency. Stamp `data-row` attributes in a marked `table()` override, sanitize, find the unit with `closest()`, and post `{question, answer, selection, blockType, command}` to Flask, which assembles one prompt.

## 8. Gaps and opportunities

**What this project could do that no surveyed system does:**

1. **Snap to rows and items in ordinary chat replies.** Chat UIs use character ranges [57][90][91]; row selection exists only in data-file tables [60], document canvases [63][65] and paper tools [74].
2. **Make "not relevant" persist.** Trim and toggle exist [2][12], but no system tested here sends exclusions into later prompts. Remove the item from the resent answer and keep a visible, reversible stub [30][45][55].
3. **Let an anchored answer be promoted.** An inline, collapsible answer under the row with a "move to chat" action reconciles the trend toward the main thread [58][90] with users' wish to stay in place [56][57].
4. **Choose defaults by selection type.** Offer "More details" and "Not relevant" for a row and "Explain" for a sentence [78][120].
5. **Match the format for tables.** Apply the DirectGPT and Graphologue recipes [1][2] so that details for a row stay tied to that row.
6. **Add an optional stroke layer.** Circle to select and strike through for "not relevant" [40][84], hit-tested against the DOM [130][131].

**Risks and open questions:**

- **Distraction and copying:** popovers are the most common complaint [57][62][72]. Decide on a minimum length, a delay and an off switch, and keep native copy working.
- **Stale anchors:** re-rendering `v-html` destroys saved Ranges. Re-resolve anchors from `data-row` attributes or quote selectors [127]. This is inferred from the APIs; no surveyed source reports it.
- **Format compliance:** no format-following benchmark was verified. Check returned rows on the client.
- **Hallucinated details:** show the row's source link, as in [74][76], or add a verify step [5].
- **Attention:** limit open answers and nesting depth [110][115], and expect more mental demand than plain chat [25].
- **Accessibility and touch:** no source covers keyboard row selection, ARIA for the popover, screen-reader announcements or long-press conflicts on phones.
- **Evaluation:** compare against a quote-into-composer baseline [57] on time and prompt count, as DirectGPT did [1]. Add NASA-TLX and distraction ratings [9][25], frame the measures as gulfs of execution and evaluation [101], and use the human-AI guidelines as a heuristic checklist [107].
- **Survey gaps:** two relevant papers (Lignin, Branchat) could not be opened, and paper tools other than Elicit were not examined.

## Appendix A. Excluded items

These works and claims are not cited above. They are listed so the reader knows what was dropped.

**Failed verification.** *Claude "Reply" on selected text (Anthropic, 2026)* was marked unverifiable. Its only source is a user-filed issue labelled "invalid", and no Anthropic documentation describes the feature. Related issues report that in September 2026 Reply began opening an inline editor next to the selection, and that it appears on Windows in the Code tab. Both contradict parts of the claim. A parallel pass did confirm the issue's wording, so [62] is used only with this caveat.

**Claims removed during correction:**

- a Microsoft moderator statement about Android ink gestures
- a "rectangular lasso" in Goodnotes
- "desktop-only" selection editing in Gemini Canvas
- Wordcraft's "full paper later" (the IUI 2022 paper is a different paper)
- "first coined" for Shneiderman (1983)
- "anchors usually follow structure" for Marshall
- an "Action Pen" in Word

**No primary source could be opened (20):**

- Lignin, "Understanding the Role of AI-Enabled Live Tables in Scholarly Sensemaking" (UIST 2026)
- "Too Long to Read? Restructuring LLM Responses..."
- Branchat (CHI 2026 EA)
- XLibris / "Beyond Paper" (CHI 1998)
- "From Reading to Retrieval" (SIGIR 1999)
- Inkeraction (CHI 2024)
- TextTearing (UIST 2013; a third-party PDF only)
- Koenemann and Belkin (CHI 1996)
- the Shneiderman and Maes debate (1997)
- the Stanford IR book, chapter 9
- Ruthven and Lalmas (2003)
- the original Furnas (1986) and Rocchio (1971) papers, cited only through [113] and [116]
- SciSpace
- Sider
- Flowith
- Cursor's reported retirement of Cmd+K
- Microsoft Copilot's consumer "Ask" and "Apply Revision"
- Gemini's 2024 "Draft modified by user" marker
- Kindle "Ask this Book" reaching e-readers, and the related author opt-out controversy (secondary press only)

**Mentioned but not verified as items (14):**

- Magic Pen (arXiv 2610.11255)
- "When Prompts Become Pixels" (arXiv 2608.04726)
- LobeHub "Add to conversation" (an open PR)
- the IFEval and FoFo benchmarks
- Shaikh et al., "Grounding Gaps"
- Chandler and Sweller
- Mayer
- Pirolli and Card
- Ai2 Asta/ScholarQA
- Consensus
- Undermind
- Telescopic Text
- the telescopic-text library
- Toolglass and Magic Lenses

**Out of scope (13):**

- Gero et al., "Supporting Sensemaking of LLM Outputs at Scale"
- Rambler
- Texterial
- Intent Tagging
- Spatula
- From Words to Widgets
- Cells, Generators and Lenses
- Luminate
- Synergi
- Threddy
- DrawTalking
- Samsung S Pen AI
- LangChain Open Canvas

## References

### LLM-era research

1. Masson, Malacria, Casiez, Vogel. DirectGPT: A Direct Manipulation Interface to Interact with Large Language Models. CHI 2024. https://arxiv.org/pdf/2310.03691
2. Jiang, Rayan, Dow, Xia. Graphologue: Exploring Large Language Model Responses with Interactive Diagrams. UIST 2023. https://arxiv.org/pdf/2305.11473
3. Fok, Chang, August, Zhang, Weld. Qlarify: Recursively Expandable Abstracts for Dynamic Information Retrieval over Scientific Papers. UIST 2024 (the arXiv title says "Directed"). https://arxiv.org/html/2310.07581v2
4. Suh, Min, Palani, Xia. Sensecape: Enabling Multilevel Exploration and Sensemaking with Large Language Models. UIST 2023. https://arxiv.org/pdf/2305.11483
5. Laban, Vig, Hearst, Xiong, Wu. Beyond the Chat: Executable and Verifiable Text-Editing with LLMs (InkSync). UIST 2024. https://arxiv.org/pdf/2309.15337
6. Rhee et al. Penquiry: A Pen-based Interactive In-situ Q&A System Leveraging LLMs. UIST 2026. https://arxiv.org/html/2609.19870
7. Amin, Adatepe, Fernandes, Buschek, Butz. Conversations in Space: Non-Linear LLM Interaction in Everyday Use (CanvasConvo). arXiv 2605.15848, 2026. https://arxiv.org/html/2605.15848v2
8. Coenen, Davis, Ippolito, Reif, Yuan. Wordcraft: a Human-AI Collaborative Editor for Story Writing. HCI+NLP Workshop at EACL 2021. https://arxiv.org/pdf/2107.07430
9. Yan, Hwang, Wu, Head. Ivie: Lightweight Anchored Explanations of Just-Generated Code. CHI 2024. https://arxiv.org/html/2403.02491
10. Masson, Kim, Chevalier. Textoshop: Interactions Inspired by Drawing Software to Facilitate Text Editing. CHI 2025. https://arxiv.org/pdf/2409.17088
11. Reza et al. ABScribe: Rapid Exploration & Organization of Multiple Writing Variations in Human-AI Co-Writing Tasks using Large Language Models. CHI 2024. https://arxiv.org/pdf/2310.00117
12. Lingo et al. Componentization: Decomposing Monolithic LLM Responses into Manipulable Semantic Units. arXiv 2509.08203, 2025. https://arxiv.org/html/2509.08203v1
13. August et al. Paper Plain: Making Medical Research Papers Approachable to Healthcare Consumers with Natural Language Processing. ACM TOCHI 2023. https://arxiv.org/pdf/2203.00130
14. Head et al. Augmenting Scientific Papers with Just-in-Time, Position-Sensitive Definitions of Terms and Symbols (ScholarPhi). CHI 2021. https://arxiv.org/abs/2009.14237
15. Liu et al. Selenite: Scaffolding Online Sensemaking with Comprehensive Overviews Elicited from Large Language Models. CHI 2024. https://arxiv.org/pdf/2310.02161
16. Choi et al. In-Place Feedback: Reliable Refinement for Multi-Turn Expert-LLM Collaboration. EMNLP 2026. https://arxiv.org/html/2510.00777v2
17. Chen, Li, Liu, Qu, Xie. From Passive Consumption to Active Interaction: Exploring Interactive LLM Scaffolding to Support Learning Engagement. CHI 2026 Extended Abstracts. https://arxiv.org/html/2603.07277
18. Min, Xia. Feedforward in Generative AI: Opportunities for a Design Space. arXiv 2502.14229, 2025. https://arxiv.org/html/2502.14229v1
19. MacNeil et al. Prompt Middleware: Mapping Prompts for Large Language Models to UI Affordances. arXiv 2307.01142, 2023. https://arxiv.org/abs/2307.01142
20. Shen, Wang, Qu, Xie, Li. Interaction-Augmented Instruction: Modeling the Synergy of Prompts and Interactions in Human-GenAI Collaboration. CHI 2026. https://arxiv.org/html/2510.26069v2
21. Fang, Xu, Yang, Lin, Malacria, Yatani. LLM-based In-situ Thought Exchanges for Critical Paper Reading. IUI 2026. https://arxiv.org/pdf/2510.15234
22. Riche et al. AI-Instruments: Embodying Prompts as Instruments to Abstract & Reflect Graphical Interface Commands as General-Purpose Tools. CHI 2025. https://arxiv.org/pdf/2502.18736
23. Katz, Levy, Goldberg. Knowledge Navigator: LLM-guided Browsing Framework for Exploratory Search in Scientific Literature. Findings of EMNLP 2024. https://arxiv.org/abs/2408.15836
24. Zhang, Zhang, Zhu, Zhou, Rao. Mindalogue: LLM-Powered Nonlinear Interaction for Effective Learning and Task Exploration. arXiv 2410.10570, 2024. https://arxiv.org/pdf/2410.10570
25. Lou, Crowley, Dodson, Yoon. AnchoredAI: Contextual Anchoring of AI Comments Improves Writer Agency and Ownership. arXiv 2509.16128, 2025. https://arxiv.org/html/2509.16128v1
26. Huang, Gutierrez, Kamana, MacNeil. Memory Sandbox: Transparent and Interactive Memory Management for Conversational Agents. UIST 2023 Adjunct. https://arxiv.org/abs/2308.01542
27. Laban, Hayashi, Zhou, Neville. LLMs Get Lost In Multi-Turn Conversation. arXiv 2505.06120, 2025. https://arxiv.org/abs/2505.06120
28. Nanjundappa, Maaheshwari. Context Branching for LLM Conversations: A Version Control Approach to Exploratory Programming. arXiv 2512.13914, 2025. https://arxiv.org/abs/2512.13914
29. Ma et al. Beyond ChatBots: ExploreLLM for Structured Thoughts and Personalized Model Responses. CHI 2024 Extended Abstracts. https://arxiv.org/html/2312.00763
30. Barry, Hines. Mutable Transcripts: Mitigating Context Pollution through Editable Conversation State. NeurIPS 2026. https://arxiv.org/html/2609.31354
31. Subramonyam, Pea, Pondoc, Agrawala, Seifert. Bridging the Gulf of Envisioning: Cognitive Challenges in Prompt Based Interactions with LLMs. CHI 2024. https://arxiv.org/pdf/2309.14459
32. Tankelevitch et al. The Metacognitive Demands and Opportunities of Generative AI. CHI 2024. https://advait.org/files/tankelevitch_2024_GenAI_metacognition.pdf
33. Zamfirescu-Pereira, Wong, Hartmann, Yang. Why Johnny Can't Prompt: How Non-AI Experts Try (and Fail) to Design LLM Prompts. CHI 2023. https://people.eecs.berkeley.edu/~bjoern/papers/zamfirescu-johnny-chi2023.pdf
34. Cao, Jiang, Xia. Generative and Malleable User Interfaces with Generative and Evolving Task-Driven Data Model (Jelly). CHI 2025. https://arxiv.org/abs/2503.04084
35. Leviathan et al. Generative UI: LLMs are Effective UI Generators. Google Research blog, 2025; arXiv 2604.09577. https://research.google/blog/generative-ui-a-rich-custom-visual-interactive-user-experience-for-any-prompt/
36. Yen, Zhao, Vogel. Code Shaping: Iterative Code Editing with Free-form AI-Interpreted Sketching. CHI 2025. http://wvisdomlab.com/papers/code-shaping.pdf
37. Payandeh, Vogel, Zhao. Thinkink: 2D Spatial Ink-native Interaction with LLMs. arXiv 2607.21468, 2026. https://arxiv.org/html/2607.21468v1
38. Leung, Shimabukuro, Collins. AnnotateGPT: Designing Human-AI Collaboration in Pen-Based Document Annotation. CHI 2026. https://vialab.ca/research/meet-annotategpt
39. Wang et al. Inkitiate: Initiating and Steering Agent Assistance through Ink in a Spatial Workspace. arXiv 2610.39905, 2026. https://arxiv.org/abs/2610.39905
40. Gero, Chilton, Melancon, Cleron. Eliciting Gestures for Novel Note-taking Interactions. DIS 2022. https://www.cs.columbia.edu/~chilton/web/my_publications/GeroElicitingGesturesDIS2022.pdf
41. Yang et al. Set-of-Mark Prompting Unleashes Extraordinary Visual Grounding in GPT-4V. arXiv 2310.11441, 2023. https://arxiv.org/abs/2310.11441
42. Shtedritski, Rupprecht, Vedaldi. What does CLIP know about a red circle? Visual prompt engineering for VLMs. ICCV 2023. https://arxiv.org/abs/2304.06712
43. Cai et al. ViP-LLaVA: Making Large Multimodal Models Understand Arbitrary Visual Prompts. CVPR 2024. https://arxiv.org/abs/2312.00784
44. Yang et al. The Dawn of LMMs: Preliminary Explorations with GPT-4V(ision). arXiv 2309.17421, 2023. https://arxiv.org/abs/2309.17421
45. Jang, Ye, Seo. Can Large Language Models Truly Understand Prompts? A Case Study with Negated Prompts. TL4NLP Workshop, NeurIPS 2022. https://arxiv.org/abs/2209.12711
46. Rana. Semantic Gravity Wells: Why Negative Constraints Backfire. arXiv 2601.08070, 2026. https://arxiv.org/abs/2601.08070
47. Castricato et al. Suppressing Pink Elephants with Direct Principle Feedback. arXiv 2402.07896, 2024. https://arxiv.org/abs/2402.07896

### Practitioner and pattern sources

48. Gibbons, Mugunthan, Nielsen. Accordion Editing and Apple Picking: Early Generative-AI User Behaviors. NN/g, 2023. https://www.nngroup.com/articles/accordion-editing-apple-picking/
49. Budiu, Liu, Cionca, Zhang. The 6 Types of Conversations with Generative AI. NN/g, 2023. https://www.nngroup.com/articles/AI-conversation-types/
50. Mugunthan. Response Outlining with Generative-AI Chatbots. NN/g, 2024. https://www.nngroup.com/articles/response-outlining/
51. Campbell. Inline Action. Shape of AI. https://www.shapeof.ai/patterns/inline-action
52. Campbell. Follow up. Shape of AI. https://www.shapeof.ai/patterns/follow-up
53. Campbell. Inpainting. Shape of AI. https://www.shapeof.ai/patterns/inpainting
54. AI UX Patterns. Partial Regeneration. https://www.aiuxpatterns.com/pattern-partial-regeneration.html
55. Ricks, McCrosky. Does This Button Work? Investigating YouTube's ineffective user controls. Mozilla Foundation, 2022. https://assets.mofoprod.net/network/documents/Mozilla-Report-YouTube-User-Controls.pdf
56. OpenAI Developer Community. Anchored sub-chats for focused follow-up questions (and related threads), 2026. https://community.openai.com/t/anchored-sub-chats-for-focused-follow-up-questions/1400704

### Products

57. OpenAI. "Ask ChatGPT" on selected response text (staff replies on the OpenAI Developer Community), 2026. https://community.openai.com/t/feature-request-ask-chatgpt-for-selected-text-in-the-current-chat-for-desktop-app/1387522
58. OpenAI. ChatGPT release notes (Branch in new chat, 2025-09-04; Create a note from a response, 2026-06-18; canvas retired for GPT-5.5, 2026-05-28). https://help.openai.com/en/articles/6825453-chatgpt-release-notes
59. OpenAI. Introducing canvas, 2024. https://openai.com/index/introducing-canvas/
60. OpenAI. Extracting insights with ChatGPT data analysis. https://help.openai.com/en/articles/9213685-extracting-insights-with-chatgpt-data-analysis
61. OpenAI. Using the built-in browser in the ChatGPT desktop app. https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app
62. Anthropic (user-filed issue). Claude.ai floating "Reply" on selected text, issue #96244, 2026. https://github.com/anthropics/claude-code/issues/96244
63. Anthropic. Claude Science: Comments. https://claude.com/docs/claude-science/comments
64. Anthropic. What are artifacts and how do I use them? https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them
65. Google. Gemini Canvas help (desktop). https://support.google.com/gemini/answer/16047321?hl=en&co=GENIE.Platform%3DDesktop
66. Google Cloud. Gemini Enterprise: assistant canvas. https://docs.cloud.google.com/gemini/enterprise/docs/assistant-canvas
67. Google. Gemini release notes (2023-07-13; 2024-03-04). https://gemini.google/release-notes/
68. Mistral AI. Work with Files and Canvas. https://docs.mistral.ai/le-chat/research-analysis/files-upload
69. Microsoft. Draft content with Microsoft 365 Copilot Chat and Copilot Pages. https://support.microsoft.com/en-us/microsoft-365-copilot/draft-content-with-microsoft-365-copilot-chat-and-copilot-pages
70. Notion. Release 2.45, 2024-09-25. https://www.notion.com/releases/2024-09-25
71. Microsoft. VS Code: Inline chat. https://code.visualstudio.com/docs/copilot/chat/inline-chat
72. Monica. New in version 4.7.0. https://monica.im/help/Changelog/new_in_version_4.7.0
73. Heptabase. Work with AI. https://wiki.heptabase.com/work-with-ai
74. Elicit. Systematic reviews in Elicit. https://support.elicit.com/en/articles/14759154-systematic-reviews-in-elicit
75. Apple. Writing Tools (Mac User Guide). https://support.apple.com/guide/mac-help/writing-tools-write-improve-summarize-mchldcd6c260/mac
76. Perplexity. Getting started. https://www.perplexity.ai/hub/getting-started
77. Google. Use Mind Maps in Gemini Notebook (NotebookLM). https://support.google.com/notebooklm/answer/16212283?hl=en
78. Readwise. Ghostreader overview. https://docs.readwise.io/reader/guides/ghostreader/overview
79. Amazon. Kindle Recaps and Ask this Book (updated 2026-07-02). https://www.aboutamazon.com/news/books-and-authors/kindle-recaps-feature-ebook-series-refreshers
80. YouTube Help. Manage your recommendations & search results. https://support.google.com/youtube/answer/6342839?hl=en
81. Google. Circle to Search (Google Search Help). https://support.google.com/websearch/answer/14508957?hl=en
82. Microsoft. OneNote Copilot now supports inked notes, 2024. https://techcommunity.microsoft.com/blog/microsoft365copilotblog/onenote-copilot-now-supports-inked-notes/4189327
83. Goodnotes. Ask Goodnotes, 2024. https://www.goodnotes.com/blog/ask-goodnotes
84. Microsoft. Edit your document with natural gestures (Word Ink Editor). https://support.microsoft.com/en-us/office/edit-your-document-with-natural-gestures-7edbcf8e-0004-484d-9b62-501a31c23ee9
85. Apple. Enter text with Scribble on iPad. https://support.apple.com/guide/ipad/ipad355ab2a7/ipados
86. Apple. Use Image Wand with Apple Intelligence on iPad. https://support.apple.com/guide/ipad/use-image-wand-with-apple-intelligence-ipad92490c80/ipados
87. Harris. Running with the popular crowd (Office 2007 Mini Toolbar). Microsoft Office UI blog, 2006. https://learn.microsoft.com/en-us/archive/blogs/jensenh/running-with-the-popular-crowd
88. Sanna. Office XP: Build a Custom DLL to Expose Your Objects and Services through Smart Tag Technology. MSDN Magazine, 2002. https://learn.microsoft.com/en-us/archive/msdn-magazine/2002/january/office-xp-build-a-custom-dll-to-expose-your-objects-and-services-through-smart-tag-technology
89. Google Research. Predicting Text Selections with Federated Learning, 2021. https://research.google/blog/predicting-text-selections-with-federated-learning/

### Open-source tools

90. Open WebUI. Floating Quick Actions: settings docs and FloatingButtons.svelte source. https://docs.openwebui.com/getting-started/quick-start/settings/ and https://github.com/open-webui/open-webui/blob/main/src/lib/components/chat/ContentRenderer/FloatingButtons.svelte
91. LibreChat. Message actions ("Add to chat") docs and PR #13868, 2026. https://www.librechat.ai/docs/features/message_actions and https://github.com/danny-avila/LibreChat/pull/13868
92. LibreChat. Fork conversations. https://www.librechat.ai/docs/features/fork
93. big-AGI. ChatMessageBubble.tsx (selection bubble toolbar). https://github.com/enricoros/big-AGI/blob/v2-dev/src/apps/chat/components/message/ChatMessageBubble.tsx
94. Ma. Canvas Chat: Highlight and branch. https://ericmjl.github.io/canvas-chat/how-to/highlight-and-branch/
95. akarshgopal. TreeChat. https://github.com/akarshgopal/treechat
96. OlexG. Tangent. https://github.com/OlexG/tangent
97. MetaCorp. Obsidian Augmented Canvas. https://github.com/MetaCorp/obsidian-augmented-canvas
98. socketteer. Loom: multiversal tree writing interface. https://github.com/socketteer/loom
99. tldraw. make-real-starter. https://github.com/tldraw/make-real-starter
100. pro-vi. cc-stretch (StretchText replies; Nelson, Hypertext Note 8, 1967). https://github.com/pro-vi/cc-stretch

### Classic HCI, hypertext and IR

101. Hutchins, Hollan, Norman. Direct Manipulation Interfaces. Human-Computer Interaction 1(4), 1985. https://www.lri.fr/~mbl/ENS/FONDIHM/2013/papers/Hutchins-HCI-85.pdf
102. Shneiderman. Direct Manipulation: A Step Beyond Programming Languages. IEEE Computer 16(8), 1983. https://www.cs.umd.edu/~ben/papers/Shneiderman1983Direct.pdf
103. Clark, Brennan. Grounding in Communication. In Perspectives on Socially Shared Cognition, APA, 1991. https://web.stanford.edu/~clark/1990s/Clark,%20H.H.%20_%20Brennan,%20S.E.%20_Grounding%20in%20communication_%201991.pdf
104. Bolt. "Put-That-There": Voice and Gesture at the Graphics Interface. SIGGRAPH 1980. https://history.siggraph.org/learning/put-that-there-voice-and-gesture-at-the-graphics-interface-by-bolt/
105. Shneiderman. The Eyes Have It: A Task by Data Type Taxonomy for Information Visualizations. IEEE VL 1996. https://www.cs.umd.edu/~ben/papers/Shneiderman1996eyes.pdf
106. Horvitz. Principles of Mixed-Initiative User Interfaces. CHI 1999. https://courses.ischool.berkeley.edu/i296a-4/f99/papers/horvitz-chi99.pdf
107. Amershi et al. Guidelines for Human-AI Interaction. CHI 2019. https://www.microsoft.com/en-us/research/wp-content/uploads/2019/01/Guidelines-for-Human-AI-Interaction-camera-ready.pdf
108. Beaudouin-Lafon. Instrumental Interaction: An Interaction Model for Designing Post-WIMP User Interfaces. CHI 2000. https://www.lri.fr/~mbl/Stanford/CS477/papers/InstrumentalInteraction-CHI2000.pdf
109. Vermeulen, Luyten, van den Hoven, Coninx. Crossing the Bridge over Norman's Gulf of Execution: Revealing Feedforward's True Identity. CHI 2013. https://research.tue.nl/en/publications/crossing-the-bridge-over-normans-gulf-of-execution-revealing-feed
110. Nielsen. Progressive Disclosure. NN/g, 2006. https://www.nngroup.com/articles/progressive-disclosure/
111. Chang, Mackinlay, Zellweger. Fluidly Revealing Information in Fluid Documents. AAAI Spring Symposium on Smart Graphics, 2000. https://cdn.aaai.org/Symposia/Spring/2000/SS-00-04/SS00-04-028.pdf
112. Tashman, Edwards. LiquidText: A Flexible, Multitouch Environment to Support Active Reading. CHI 2011. https://andymatuschak.org/tat/refs/Tashman2011-LiquidText.pdf
113. Furnas. A Fisheye Follow-up: Further Reflections on Focus + Context. CHI 2006. http://vis-ucb-maneesh.stanford.edu/files/chi06/Furnas_p999.pdf
114. Marshall. Toward an Ecology of Hypertext Annotation. Hypertext 1998. https://www.cs.cmu.edu/~ab/English/papers%20from%20Joanna/marshall_ecology_1998_creating_a_summary.PDF
115. Smith, Cadiz, Burkhalter. Conversation Trees and Threaded Chats. CSCW 2000. https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-2000-43.pdf
116. Salton, Buckley. Improving Retrieval Performance by Relevance Feedback. JASIS 41(4), 1990. http://www.cs.ucr.edu/~vagelis/classes/CS172/publications/jasistSalton1990.pdf
117. Chen, Pu. Critiquing-based Recommenders: Survey and Emerging Trends. UMUAI 22, 2012. https://scholars.hkbu.edu.hk/en/publications/critiquing-based-recommenders-survey-and-emerging-trends-2/
118. Hearst, Pedersen. Reexamining the Cluster Hypothesis: Scatter/Gather on Retrieval Results. SIGIR 1996. https://my.eng.utah.edu/~cs7961/papers/hearst-pedersen-sigir96.pdf
119. Bates. The Design of Browsing and Berrypicking Techniques for the Online Search Interface. Online Review 13(5), 1989. https://pages.gseis.ucla.edu/faculty/bates/berrypicking.html
120. Nardi, Miller, Wright. Collaborative, Programmable Intelligent Agents (Apple Data Detectors). CACM 41(3), 1998. https://www.artifex.org/~bonnie/pdf/Nardi_program_agents.pdf
121. Miller, Bonura. From documents to objects: An overview of LiveDoc. 1998. https://www.miramontes.com/writing/livedoc/
122. Kurtenbach, Buxton. User Learning and Performance with Marking Menus. CHI 1994. https://www.billbuxton.com/MMUserLearn.html
123. Hinckley, Baudisch, Ramos, Guimbretière. Design and Analysis of Delimiters for Selection-Action Pen Gesture Phrases in Scriboli. CHI 2005. https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Scriboli-CHI-2005.pdf
124. Hinckley et al. InkSeine: In Situ Search for Active Note Taking. CHI 2007. https://www.patrickbaudisch.com/publications/2007-Hinckley-CHI07-InkSeine.pdf
125. Saund, Lank. Minimizing Modes for Smart Selection in Sketching/Drawing Interfaces. In Sketch-based Interfaces and Modeling, Springer, 2011. https://saund.org/papers/saund-lank-minimizing-modes-chapter-spr-v2.pdf
126. Shilman, Wei, Bargeron (Microsoft). Freeform digital ink annotation recognition. US Patent 7,574,048 B2, 2009. https://patents.google.com/patent/US7574048B2/en

### Libraries and APIs

127. W3C. Web Annotation Data Model (Text Quote and Text Position Selectors). W3C Recommendation, 2017. https://www.w3.org/TR/annotation-model/
128. MDN. Selection. https://developer.mozilla.org/en-US/docs/Web/API/Selection
129. MDN. Element.closest(). https://developer.mozilla.org/en-US/docs/Web/API/Element/closest
130. MDN. Document.caretPositionFromPoint(). https://developer.mozilla.org/en-US/docs/Web/API/Document/caretPositionFromPoint
131. MDN. Document.elementFromPoint() and elementsFromPoint(). https://developer.mozilla.org/en-US/docs/Web/API/Document/elementFromPoint
132. MDN. Pointer events. https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events
133. MDN. CSS Custom Highlight API. https://developer.mozilla.org/en-US/docs/Web/API/CSS_Custom_Highlight_API
134. MDN. Intl.Segmenter. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter
135. markedjs. marked src/Tokens.ts (v18). https://raw.githubusercontent.com/markedjs/marked/master/src/Tokens.ts
136. markdown-it. lib/token.mjs (Token.map). https://cdn.jsdelivr.net/npm/markdown-it/lib/token.mjs
137. Brix. marked-token-position. https://github.com/UziTech/marked-token-position
138. remarkjs. Source maps? (GitHub Discussion #1022), 2022. https://github.com/orgs/remarkjs/discussions/1022
139. Cure53. DOMPurify. https://github.com/cure53/DOMPurify
140. d3. d3-polygon (with d3.pointer and d3-shape). https://d3js.org/d3-polygon
141. Floating UI. Popper v2: virtual elements. https://github.com/floating-ui/popper-docs/blob/main/docs/v2/virtual-elements.md
142. Ruiz. perfect-freehand. https://github.com/steveruizok/perfect-freehand
143. Shihn. Rough Notation. https://github.com/rough-stuff/rough-notation
144. Wobbrock, Wilson, Li. Gestures without Libraries, Toolkits or Training: A $1 Recognizer for User Interface Prototypes (UIST 2007), and the $P and $Q successors. https://depts.washington.edu/acelab/proj/dollar/index.html and https://faculty.washington.edu/wobbrock/pubs/uist-07.01.pdf
145. OpenAI. Prompt engineering guide. https://developers.openai.com/api/docs/guides/prompt-engineering
146. DeepSeek. JSON Output (and Multi-round Conversation guide). https://api-docs.deepseek.com/guides/json_mode
147. OpenAI. Apps SDK: ChatGPT UI (MCP Apps). https://developers.openai.com/apps-sdk/build/chatgpt-ui
