# Selectable LLM Responses: A Literature Review and Survey of Existing Solutions

**Survey date:** 2026-12-01 · **Full-text revision:** 2026-12-03

**Purpose:** background for designing a web tool that turns an LLM chat reply into a canvas the user can select from and ask follow-ups about.

## 1. Scope and method

This review asks how someone reading an LLM reply can point to one table row, list item or phrase, ask about it, and keep their place. The running example is a table of visualization papers. A reader wants details about one paper, an explanation of a phrase, or a way to leave a paper out of later follow-ups. The client renders Markdown with Vue, marked and DOMPurify. The Flask server sends one user message per request. [Assignment and example](../lecture-21-assignment-3.md)

The December 1 search covered research prototypes, branching chat, pen input, HCI and information retrieval, products, and implementation tools. Of 163 candidate entries checked, the original review recorded 143 confirmations, 19 corrections and one unverified claim. After deduplication it listed 147 references. Appendix A records the 47 leads dropped before verification and the caveat on the Claude.ai user report [62]. Section 5 is a product snapshot dated December 1.

The December 3 revision checked the 56 works supplied in `sources/`, counting each PDF and its Markdown extraction once. They correspond to references 1–6, 9–11, 13–17, 20–23, 26, 29, 31–34, 36, 38, 40, 42–43, 55, 101–109, 111–126 and 144. Section and figure numbers below refer to the copies reviewed. The design proposals draw on studies of editing, reading, programming and recommendation. Section 8 identifies what still needs testing on an ordinary chat reply.

The assignment sets five design requirements.

- **DR1** Keep the interface familiar to chat users.
- **DR2** Let users select part of a reply as they would on a drawing canvas.
- **DR3** Offer defaults for common commands, including “More details” and “Not relevant.”
- **DR4** Make the follow-up response match the selection.
- **DR5** Keep the interaction minimal so readers can concentrate on the reply.

## 2. Key takeaways for design

- **Keep chat as the main surface (DR1, DR2).** Chat stayed central in CanvasConvo's five-day field study, and one participant reported never using the canvas. DirectGPT offers a practical precedent for a single composer whose scope changes with selection. ChatGPT, Open WebUI and LibreChat also let readers carry an excerpt into the composer. [7][1][57][90][91]
- **Show exactly what a click or stroke selected (DR2).** Penquiry redraws a rough mark against the PDF text. Participants described the feedback as helpful, though the difference in ease-of-reference ratings between prototype versions was inconclusive. For the paper table, highlight the whole row when the reader clicks its row control, and preserve native text selection for a phrase within that row. A title in the composer lets the reader catch a wrong selection before asking. [6, §§6–7][125, §3.6][103]
- **Offer short commands and a custom question (DR3).** In Qlarify's nine-person interview study, the three fixed questions together drew 59.9% of palette clicks and the generated question drew 40.1%. In the deployment with 275 users, the fixed questions accounted for 88.2% of expansions. Readers often used preselected terms, and one interviewee said the underlines made it easy to forget that any text was selectable. Offer “More details” on a row and “Explain” on a phrase, with custom text available for either. [3, §§5–7][4][31][110]
- **Try a collapsible answer at the selection (DR4, DR5).** In Ivie, programmers answered more comprehension questions correctly with short explanations beside generated code and rated the experience less distracting. In AnchoredAI, writers revising essays reported greater control and higher mental demand. Those interfaces differed from chat in several ways. Test whether keeping one answer open under its row helps readers resume browsing, and offer a way to continue in the main thread. [9, §§5–6][25, §4][3][56][115]
- **Preserve the structure that makes the selection intelligible (DR4).** Qlarify's error analysis found answers claiming information was missing when some of it appeared in a table. The authors identified flattening tables into text as a likely cause. Send column labels with a selected row, and the containing sentence with a phrase. DirectGPT and Textoshop vary the context with the operation. How often a full reply helps beyond the labelled row is an empirical question. [3, §8][1, §3.3][10, §3.6]
- **Give “Not relevant” an observable effect on later requests (DR3).** Memory Sandbox grays out a hidden memory object and omits it from the agent's context. Mutable Transcripts can prune a detour from history. Apply that idea to a single paper, leave a visible stub with Undo, and say which item will be excluded. Mozilla's YouTube study illustrates why scope matters. “Not interested” prevented about 11% of similar unwanted recommendations relative to the control group. [26, §2.2][30, §4.2][55, pp. 20–23][102][107]
- **Keep the controls easy to invoke and dismiss (DR5).** A selection can also mean “copy this.” LibreChat lets the reader remove a quoted excerpt before sending, VS Code offers a keyboard trigger, and the Office Mini Toolbar fades until approached. Try an explicit action beside the selected text and measure accidental activation during copying. [91][71][87][106][108]

## 3. Design-space taxonomy

The tables distinguish six decisions. For example, the reader can select one phrase, the model can receive its containing sentence, and the answer can appear under the paragraph. Those are independent choices.

### (a) Selection target granularity

| Option | Exemplars | Note |
|---|---|---|
| Character or word span | ChatGPT [57], InkSync [5]; TreeChat snaps to words [95] | Needed for "what does this phrase mean". |
| Sentence | Fang et al.’s sentence tagging [21] | Snap with `Intl.Segmenter` [134]. |
| Entity or term | Qlarify’s suggested terms [3], Graphologue’s diagram nodes [2], ScholarPhi [14], Paper Plain [13], Android Smart Text Selection [89] | 77.5% (interviews) and 80.4% (field) of Qlarify expansions started from suggested entities [3]. |
| Block (paragraph, list item) | Selenite [15], Componentization [12]; paragraph resolution recommended [54] | `<p>`, `<li>` from marked. |
| Table cell, row or column | ChatGPT Data Analysis [60], Elicit [74]; Cycle Tap Select cycles through overlapping groups [125, §3.6]; user requests [56] | The motivating scenario. |
| Several objects or a region | DirectGPT Ctrl-click [1], ChatGPT browser box [61], tldraw marquee [99], LibreChat multi-quote [91] | Store each captured span separately for portable multi-selection [128]. |
| Whole message | ChatGPT branch [58], CanvasConvo [7], LibreChat Fork [92] | Too coarse for DR2. |

### (b) Selection gesture and modality

| Option | Exemplars | Note |
|---|---|---|
| Native text drag | Almost every chat UI [57][62][90][91][93] | Familiar; must not block copying. |
| Click or hover on a unit | Selenite [15], Heptabase [73], Claude Science element click [63] | Cheap when the unit, such as a row, is obvious. |
| Explicit selection mode | Gemini "Select & ask" [65], Image Wand [86], Circle to Search [81] | Thinkink users could not tell when ink was being interpreted [37]. |
| Freehand stroke | Penquiry [6], Goodnotes [83], OneNote [82], Word [84], Apple Scribble [85] | Readers used circles and straight swipes to designate text [40]. |
| Keyboard | VS Code [71], Readwise [78], Monica [72] | Also an accessibility path. |
| Drag onto the prompt | DirectGPT drag onto "this" [1] | Deixis, as in Put-That-There [104]. |

### (c) Command invocation

| Option | Exemplars | Note |
|---|---|---|
| Preset buttons at the selection | Open WebUI [90], CanvasConvo [7], InkSync [5], Office Mini Toolbar [87], Notion [70] | The dominant pattern. |
| Presets plus suggested questions | Qlarify [3], Penquiry [6], Kindle [79], ChatGPT Data Analysis [60] | Qlarify changed the palette between studies [3, §7]. |
| Menu depends on what is selected | Readwise [78], Mistral [68], Data Detectors [120], Smart Tags [88] | Row: "More details"; sentence: "Explain". |
| Free text only | ChatGPT [57], Claude.ai [62], LibreChat [91] | The baseline. |
| Reuse a prompt as a button or tool | DirectGPT [1], ABScribe [11], AI-Instruments [22] | Nice to have. |
| Gesture as command | Word strike-through [84], Scribble scratch-out [85], marking menus [122], Scriboli [123], Code Shaping [36], AnnotateGPT [38] | A straight line can select text. Inferring a command from its shape can misread the user [38][40]. |
| Preview of the command | Sensecape [4], CanvasConvo [7], feedforward [18][109] | A tooltip showing the prompt is cheap. |

### (d) Where the follow-up appears

| Option | Exemplars | Trade-off |
|---|---|---|
| New turn at the bottom | ChatGPT [57], Claude.ai [62], LibreChat [91], Open WebUI [90], NotebookLM [77] | Familiar; pulls the user away from the passage. |
| Expansion at the sentence or paragraph | Qlarify [3], Graphologue [2], cc-stretch [100], Fluid Documents [111] | Keeps the user's place; can scatter attention [115]. |
| Margin note or popover | Penquiry [6], Ivie [9], AnchoredAI [25], Paper Plain [13], ScholarPhi [14] | Needs width. |
| Side thread or lane | InkSync [5], TreeChat [95], Tangent [96], Claude Science [63], Readwise [78], Goodnotes [83] | Keeps the main thread clean. |
| Separate branch | ChatGPT [58], LibreChat [92], ContextBranch [28] | High disruption. |
| Node on a spatial canvas | Sensecape [4], Canvas Chat [94], Mindalogue [24], Obsidian [97], tldraw [99], Heptabase [73] | Conflicts with DR1. |
| In-place replacement | DirectGPT [1], Textoshop [10], ChatGPT canvas [59], Gemini [65][66], Claude artifacts [64], VS Code [71], big-AGI [93], In-Place Feedback [16] | Suits editing; needs undo. |

### (e) Context sent to the model

| Option | Exemplars | Note |
|---|---|---|
| Selection only | Canvas Chat [94], Tangent [96], some Textoshop tools [10] | A phrase may need its containing sentence. |
| Quote staged in the composer | Open WebUI [90], LibreChat [91], ChatGPT [57] | The reader can inspect the excerpt. The UI alone does not establish which surrounding text reaches the model. |
| Selection plus nearby context | InkSync [5], Textoshop relocation [10], Image Wand [86], Shape of AI “Inpainting” [53] | Use destination context when moving text. |
| Full passage with an explicit target | DirectGPT [1], Graphologue [2] | Pass the tagged referent or identify its containing sentence and entity. |
| Structural neighbourhood | Thinkink [37], Mindalogue [24], TreeChat [95], ChatGPT browser metadata [61] | Pair the cells of a row with their column labels. |
| Quote with prefix and suffix | W3C TextQuoteSelector [127] | Tells repeated text apart. |
| Retrieval over a source | Qlarify [3], Readwise [78] | Needed when the supporting detail is only in the underlying document. |
| Screenshot with marks | tldraw [99], Code Shaping [36], red circle [42], ViP-LLaVA [43], GPT-4V [44] | Unneeded: the reply is text. |
| Source, quote and note | Claude Science [63] | A clean payload shape. |

### (f) Handling negative feedback

| Option | Exemplars | Note |
|---|---|---|
| Remove from the current output | Graphologue Trim [2], Componentization [12], big-AGI Cut [93] | Correct a diagram or recompose the visible artifact. |
| Strike through | big-AGI Strike [93], Word ink deletion [84] | Visible, familiar. |
| Collapse detail | Graphologue [2], LiquidText [112] | Collapsing a branch or passage changes what is displayed. |
| Exclude from later model input | Memory Sandbox [26], Mutable Transcripts [30] | Hide a memory object or prune a transcript. |
| Filter or include items | Knowledge Navigator [23], ExploreLLM [29] | The former has the model judge cluster relevance. The latter carries the user’s checked options into later prompts. |
| Item or source-level feedback | YouTube [80], Mozilla’s evaluation [55] | A reader who dismisses one paper may still want other papers on that topic. |
| Reformulate the next query | Rocchio feedback [116], critiquing [117] | The classic theory. |
| Silent context update | MCP Apps `ui/update-model-context` versus `ui/message` [147] | "Not relevant" updates context; "More details" asks. |

## 4. Research literature

### 4.1 Direct manipulation of LLM output

| Work | What it does and how | Relevance |
|---|---|---|
| DirectGPT, CHI 2024 [1] | Users select text, code or SVG elements before typing a command, or drag an object into a prompt to refer to it. For a local text edit, the model receives the passage with a blank, the selected text and the instruction. The client inserts the returned replacement at the blank. Twelve participants completed editing tasks about 50% faster than with ChatGPT and used direct manipulation for 84% of their DirectGPT prompts (§§3.3, 4.5 and Appendix A.1). | The client can use the same selection to place a follow-up beside its source. The timing result applies to editing. |
| Textoshop, CHI 2025 [10] | Selection tools send the chosen text and match the formatting when reinserting the result. Moving a passage also uses sentences around its destination. Expanding previously shortened text draws on its earlier wording (§§3.6.2–3). | The action determines which surrounding text helps. |
| ABScribe, CHI 2024 [11] | Writers store alternatives on a span, hover to preview each in its surrounding passage and reuse instructions as buttons. Twelve writers reported lower workload than with the baseline editor and chat workflow. | A saved command can be applied to a fresh selection. |
| InkSync, UIST 2024 [5] | Comment opens a side conversation on a marked span and directs edits toward that span and its surroundings. Brainstorm offers 3–5 paraphrases. For edits that introduce information, Verify suggests search queries and the writer assesses the evidence (§§4.2–4.3). | An anchored question can keep its own history. A claim introduced by the answer still needs a source. |
| Wordcraft, EACL 2021 workshop [8] | Offers “elaborate” and “rewrite” while text is selected. | An early “more detail” default. |
| In-Place Feedback, EMNLP 2026 [16] | An expert corrects a span and prunes downstream text that depends on it. The model continues from the corrected state. This improved accuracy over conversational feedback on five reasoning benchmarks. In a separate summary-editing study, 15 paper authors rated the mixed chat and in-place workflow highest on all five measures (§§3–6). | A local correction can change the input to the next generation. |
| Componentization, arXiv 2025 [12] | Splits a response into components to edit, toggle or regenerate. In a small study (n=4), lost formatting and the “Edit” and “Regenerate” labels confused users. | Keep the rendered structure and name commands by intent. |
| AI-Instruments, CHI 2025 [22] | Four image-generation prototypes embody prompts in reusable tools. For example, a brush can pick up a style from one image and apply it to a region on another. Twelve participants tried the prototypes. | A precedent for reusing a command with a different target. |
| Interaction-Augmented Instruction, CHI 2026 [20] | The authors analyzed 66 interfaces. Their “referenced artifact as part of instruction” category includes DirectGPT, where the prompt carries content taken from the selected object. | Describes what the model receives when the user points to an answer. |

### 4.2 Reading, explaining and expanding a selected part

| Work | What it does and how | Relevance |
|---|---|---|
| Qlarify, UIST 2024 [3] | Readers select a span or suggested term in an abstract. Retrieved passages support a collapsible answer of up to three sentences with a link back to the paper. The initial palette offered Define, Expand, Why and a suggested question. For the comparative study the authors dropped Why and made the suggestion editable. Twelve readers then asked 15.0 questions on average with Qlarify versus 9.6 with the QA baseline (p=.02, §§4–7). | Combines a small menu, free text and source evidence. The outcome measured exploration across papers. |
| Graphologue, UIST 2023 [2] | Explain and Examples act on a diagram node and append text to its source paragraph. The prompts identify the entity and its containing sentence, retain the earlier response, and require consistent entity and relationship annotations. Collapse hides leaf nodes. Trim corrects extraction errors by removing a node and its relationships (§7.3 and Appendix A.5–6). | Gives a precise way to reference “this.” Using a collapsed branch as a preference for future generation appears as a proposal in §10.2. |
| Sensecape, UIST 2023 [4] | The expand bar offers Prompt, Explain, Questions and Subtopics for a selected node. Hovering over Explain shows its prompt before the user commits (Fig. 5). | Users can inspect what a preset will ask. |
| Ivie, CHI 2024 [9] | Ivie places short explanations of generated code beside blocks or beneath expressions. In a comparison with a chat assistant, 32 programmers answered 90.2% versus 65.0% of code-comprehension questions correctly. Median distraction ratings were 1 versus 3 on a seven-point scale (§§5–6). | Supports testing short anchored explanations. Ivie also changed when explanations appeared and how much text readers saw. |
| Paper Plain, TOCHI 2023 [13] | Readers summon plain-language gists beside medical papers. In a study of 24 readers, access to the interface made reading feel easier. The study detected no difference in comprehension-question accuracy (§§6–7). | Measure perceived ease and answer accuracy separately. |
| ScholarPhi, CHI 2021 [14] | Clicking a term or symbol reveals a definition with a link to its source. When several definitions exist, ScholarPhi shows the most recent one preceding the selected occurrence. | Two identical strings can call for different answers depending on their position. |
| Selenite, CHI 2024 [15] | Hovering over a paragraph reveals Analyze. Clicking it identifies the sentences or phrases associated with comparison criteria and sentiments (Fig. 4). | A whole paragraph can be selected while the answer points to finer evidence. |
| Fang et al., IUI 2026 [21] | Readers tag a sentence as Goal, Novelty, Method or Result. Clicking a card requests an agent’s perspective. In a two-week study of 46 students, total critical-thinking scores rose significantly in the single-agent and multi-agent groups. The no-agent group showed no significant change in total score (§§5–6). | A domain label can express what the reader wants to examine. |
| Chen et al., CHI EA 2026 [17] | Eight learners tried a scratch-off reveal for parts of a tutor’s answer while studying mathematical proofs. In a subsequent design exercise, participants proposed highlighting terms to reveal short explanations on demand (§§3–4). | Evidence of interest in term-level explanations comes from the design exercise. |
| Knowledge Navigator, Findings of EMNLP 2024 [23] | An LLM checks cluster relevance. The thematic organizer gives each candidate subtopic a numeric ID and asks the model to group those IDs under headings (§§3.3–3.4). | An ID can retain a paper’s identity while the displayed grouping changes. |

### 4.3 Non-linear chat, context and history

CanvasConvo's five-day field study recorded 165 conversations and 79 branches from 24 people. Chat stayed central, and some participants had trouble knowing what context a branch inherited. Its selection toolbar let people preview an operation such as expanding or rephrasing text. Mindalogue makes the relationship explicit in its prompt by passing the selected node and its parent as background. ContextBranch isolated exploratory programming tangents and reduced mean context size from 31 to 13 messages across 30 simulated scenarios. In a separate simulation over six generation tasks, providing the requirements across turns reduced scores by 39% on average relative to a fully specified instruction. Concatenating the fragments into one turn reached 95.1% of that baseline. How much of an existing reply a row-level follow-up needs remains an empirical question. [7][24][27][28]

Two prototypes show how a choice can persist. ExploreLLM includes all checked options in subsequent prompts as positive preferences. Its qualitative comparison with ChatGPT involved eight people doing planning tasks. Memory Sandbox lets users hide and restore individual memory objects. Hidden objects stay visible in gray while the agent receives the active context. The authors presented this as a design probe and left user evaluation to future work. Mutable Transcripts provides complementary evidence for reversibility. Its 17 participants rated editable history more favorably, and several wanted access to overwritten text. [29, §3.1.4 and Fig. 4][26, §§2.2–2.3][30]

In AnchoredAI's controlled essay-revision study (N=22), writers rated both control (4.1 versus 3.5) and mental demand (80.7 versus 51.8) higher with anchored feedback than with chat. For locally framed revisions, the mean paste was 35.2 words with anchored feedback and 199.1 with chat. The result concerns how writers revise a document. The cost of placing a read-only explanation beside a chat selection needs its own comparison. [25, §4.4]

### 4.4 Pen, sketch and visual prompting

After a six-person formative study, Penquiry's first comparative study tested pen-based PDF questioning with a conventional document-and-chat workflow (N=16). A fresh group of 16 then compared two pen versions. The second version snapped circles and underlines to nearby PDF characters, displayed the highest-ranked of four suggested questions and let the reader choose another or write their own. Readers described being able to see which text the system had recognized. The difference between versions in rated ease of referencing a target did not reach significance. Readers could move an answer note while a dotted arrow preserved its link to the mark, then ask follow-ups inside the note. [6, §§5–7]

The same stroke can convey a target or an action. In a gesture elicitation study with 21 people, circles and straight swipes through or under handwriting were common ways to select it. Agreement was lower for hiding, deleting, copying and searching. In Code Shaping's three design stages with 18 programmers, arrows could indicate a target, a parameter or an operation. Later versions added named brushes and a preview of how the system interpreted a sketch. AnnotateGPT let 12 novice teachers tap an existing annotation, choose an inferred purpose or type one, then propagate feedback across an essay. Teachers supplied their own purpose for 24 of 48 terse marks and accepted an inferred purpose for all 17 explicit annotations. These results favor showing the captured row and letting the reader decide what to do with it. [40, §§4.1 and 6][36, Fig. 5][38, §§3.5.2 and 5.5]

Thinkink reports confusion over when the system interprets ink, and Inkitiate reuses earlier results as context. Visual prompting offers a route when the source is an image. Set-of-Mark uses numbered marks, red circles steered CLIP's matching of captions to candidate image regions, ViP-LLaVA was trained on images overlaid with marks such as arrows and scribbles, and GPT-4V demonstrations used drawn pointers. For a rendered markdown row, the browser can identify the cells under a mark and show their text before sending the request. [37][39][41][42][43][44][129][131]

### 4.5 Prompting difficulty and its failure modes

Subramonyam et al. distinguish uncertainty about the task, how to express it and what result to expect. Their analysis of interface patterns proposes showing possible prompts. Tankelevitch et al. point out that readers still need to adapt a ready-made prompt to their context. A visible selection supplies a referent for a preset such as “Explain,” while free text lets the reader specify what they want to know. Prompt Middleware describes how static, templated and free-form prompts can sit behind UI controls. Min and Xia propose previewing the effect of an action before the user invokes it. [31, §5][32, n. 6][19][18]

In a ten-person chatbot-design study, participants often wrote prohibitions. Interviewers observed several cases in which specifying the desired behavior worked better. Separate benchmarks found that performance on negated tasks declined with scale in the model families tested, that one model violated forbidden-word instructions more often when the word was already likely (44% versus 5%), and that fine-tuning improved entity avoidance on a curated test set. For this project, omitting a dismissed row from future input gives “Not relevant” an effect the interface can show and undo. A model may still generate similar content independently. [33, §4.3.3][45][46][47][26]

### 4.6 Generated interfaces as an alternative

Jelly generates a task-specific model of entities, attributes and relationships. A user can edit a field or ask for a change, and Jelly maps the updated model to an interface. Its eight-person study illustrates why the distinction matters for tables. One participant asked for separate rows grouping activities by type. Jelly added a “type” attribute to each activity and repeating the request left the grouping unchanged. For an already-rendered table, binding “More details” to the row the reader selected gives the application a way to preserve the intended grouping. In a separate evaluation, Google's raters preferred generated interfaces to standard LLM outputs when generation speed was excluded. Google reports that its implementation could take a minute or more to produce a result. [34, §8 and p. 12][35]

### 4.7 Practitioner evidence

NN/g observed users copying portions of earlier answers into new prompts, which it calls “apple picking.” It identified exploring a concept from an earlier answer as a conversation type and proposed letting users point to the item of interest. Pattern libraries describe scoped one-click actions, both broader and more specific follow-ups, edits grounded in surrounding text, and selection at paragraph granularity. A ChatGPT forum request specifically asks for anchored sub-chats on tables and individual cells. [48][49][50][51][52][53][54][56]

Mozilla's YouTube study distinguishes a user's expectation from a control's measured effect. Of 2,161 survey responses describing use of controls, 850 (39.3%) reported no perceived change. In a separate experiment, “Not interested” reduced the rate of recommendations judged similar to previously rejected videos by about 11% relative to the no-feedback control. The distinction applies to the proposed “Not relevant” label. Users can verify that a row was excluded from the next request if they can see which rows remain active. Preventing all future mentions of a topic would be a different promise. [55, pp. 14, 20–23]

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

The destination of a follow-up varies even among products with similar selection gestures. Open WebUI prefills the composer, Readwise opens a sidebar, and a ChatGPT forum request asks for an answer near the selected content. Open WebUI and Notion both offer an explicit Explain command. Document editors also offer actions that change the selected text in place. [90][78][56][70][59][65][75]

## 6. Foundations from classic HCI, hypertext and IR

**Establishing what “this” refers to.** Hutchins, Hollan and Norman distinguish the effort of expressing an intention from the effort of interpreting what the system did [101, §§2–3]. Selecting a visible row can save the user a description. Highlighting the captured cells lets the user check the result. Shneiderman’s direct-manipulation principles connect immediate feedback with incremental, reversible actions [102]. Clark and Brennan describe people establishing a referent before commenting on it [103, “Grounding References”]. Bolt demonstrated a computational counterpart when pointing identified the object named by “that” and the destination named by “there” [104]. A quoted selection in the composer applies these ideas to a chat reply.

**Recognizing a target and offering an action.** Apple Data Detectors parsed an intentionally broad text selection for structures such as dates and addresses, then offered actions specific to each type [120, pp. 98–99]. LiveDoc analyzed documents ahead of time and revealed the recognized structures while the user held a function key [121, p. 55]. This separates when the system detects a target from when it draws attention to it. Beaudouin-Lafon describes the distance between a control and its object as one dimension of indirection [108, “Degree of indirection”]. Horvitz emphasizes the cost of interrupting users and the ease of invoking or dismissing assistance [106]. Progressive disclosure and Office’s fading Mini Toolbar offer precedents for a small initial menu [110][87]. A label that says what a command will do provides feedforward [109]. Once the user acts, Amershi et al.’s guidelines call for showing the consequences of their feedback [107, guidelines 15–16].

**Deciding where detail belongs.** StretchText, Fluid Documents and LiquidText let readers change how much detail occupies the page [100][111][112]. In the six-reader study summarized by Chang et al., readers kept glosses open for shorter intervals when they appeared near their anchors. Preferences varied [111, “Evaluation”]. LiquidText collapsed intervening passages so readers could compare distant excerpts in one view [112]. In a separate group hiring task, Threaded Chat users took fewer turns than plain-chat users, with similar task scores, but reported difficulty spotting new turns across the tree [115, “Task Performance” and “Participant Comments”]. An inline answer that can be closed or revisited is a design hypothesis for a single-reader chat.

**Giving dismissal a scope.** Shneiderman distinguishes filtering items from requesting details about an item [105]. Bates describes how the search goal itself can evolve as a reader gathers information [119]. Scatter/Gather lets the reader select clusters from the results for further browsing [118]. In relevance feedback, judgments about documents change term weights in the next query [116]. Chen and Pu describe recommenders that combine suggested critiques with criteria users supply themselves [117]. These precedents motivate a distinction between hiding one row and asking for fewer results with a particular attribute. Furnas’s degree-of-interest model uses importance and distance from a focus to choose what to display [113, eqs. 1–2]. Applying it to the text sent with a row is a separate design hypothesis.

**Interpreting a pen mark.** Marshall observed that readers’ marks can designate a passage without a precise boundary [114]. Sloppy Selection uses stroke speed and curvature to decide where a lasso can snap to whole groups and where to honor the exact path. Cycle Tap Select lets the user cycle through groups that share an object, such as a row and a column containing the same cell [125, §§3.5–3.6]. Marking menus let users reveal the commands or invoke a familiar one by direction [122]. In Scriboli’s 15-person comparison, the Handle delimiter received the most first-place rankings (7 of 15), while completion times for Handle, Button and Pigtail did not differ significantly [123, “Qualitative Results” and fig. 8]. InkSeine kept a query with the ink that prompted it so the writer could return to it later [124, fig. 3]. A Microsoft patent describes recognizing marks using the surrounding document structure and anchoring them for reflow [126].

## 7. Implementation building blocks

| Purpose | Building block | Caveats |
|---|---|---|
| Read the selection | Selection API [128] | Capture the range and quote before moving focus to a control. Represent multiple excerpts in application state. |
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
| Shape recognition | $1 unistroke recognizer [144] | Its default rotation normalization loses orientation cues. Use the stroke’s position relative to the text to distinguish an underline from a strike. |
| Prompt structure | OpenAI prompt guide [145] | Use explicit sections for the instruction, selection and context. Check structured-output support for the chosen provider and model. |
| Provider constraints | DeepSeek docs [146] | DeepSeek documents `json_object` and warns that a request can return empty content. Supply the context needed for each follow-up. |
| Platform protocol | Apps SDK and MCP Apps [147] | Reference only. |

The current client renders the latest reply and posts only `{text}` to Flask. A row-level follow-up would need to retain the originating question and reply, give the row an ID within that reply, and send its header–value pairs with the command. For a phrase that appears twice, retain the quote, its surrounding words and the source block. Flask can then assemble a single request from the active content. To support dismissal, keep the original row available for Undo and omit it when assembling later requests. [127][129][135][146] [Chat client](../../client/src/components/Chat.vue) and [Flask endpoint](../../server/app.py)

## 8. Gaps and opportunities

The open question is whether readers benefit from combining structural selection, an answer beside its source, and reversible exclusion in an ordinary Markdown chat reply. ChatGPT Data Analysis already selects rows in uploaded tables, Elicit exposes supporting passages for a paper-table cell, and Memory Sandbox already lets users withhold context. The reviewed studies establish precedents for each operation. They leave their combined effect on this reading task open. [60][74][26]

The assignment’s paper table suggests three tasks for a comparison with a quote-into-composer baseline. Use the same source material and model in both interfaces. [57][90][91]

| Task | Proposed interaction | What to measure |
|---|---|---|
| Ask for more detail about *Fixation and Creativity in Data Visualization Design* | Select the row, show the paper title, and offer “More details.” Keep each value with its column label. Show a collapsible answer under the row, with a way to continue in the thread. | Record wrong-paper answers, time to resume browsing and whether factual details are supported by the paper. Compare a labelled row with the same row in the full active reply to see when wider context helps. [1][3][9] |
| Explain one occurrence of a repeated phrase | Highlight the phrase, show the captured quote, and offer “Explain” or a custom question. Use the containing sentence to disambiguate the occurrence. | Score whether the explanation addresses the intended meaning. Record extra prompts, selection corrections, accidental toolbar openings while copying, and distraction. Test keyboard and touch selection as well as mouse input. [14][38][57][71] |
| Dismiss one paper, ask about the remaining papers, then undo | “Not relevant” collapses the selected row to a labelled stub. Exclude that item from later context in the thread. Undo restores it. The scope is one paper. | Inspect the next request after dismissal and after Undo. Separately record whether the model mentions the paper again and whether the reader expected the whole topic to be excluded. [26][29][30][55] |

Qlarify offers a way to score the first task. Its authors sampled 30 answered expansions for each of four question types, yielding 120 in total. Of those, 105 were fully supported by the paper, seven contained inaccurate details, and eight reported missing information. Some missing details appeared in tables that the system had flattened. The audit did not score relevance. A row-level evaluation should record both whether the reply addresses the selected paper and whether a cited passage or table supports what it says. A correct title shows which row the interface captured. The generated answer still needs both checks. [3, §8][5][74]

Two implementation choices affect all three tasks. A reply can be re-rendered while an answer is open, so resolve a stored anchor against the reply and show the matched text again. A pen stroke through a title can also mean selection. Let a circle or stroke identify a candidate target, show the captured row, and offer dismissal as an explicit command. Check how often readers correct the target or trigger an action while scrolling or copying. [127][6][38][40][84][130][131]

The product search was bounded. The December 1 review could not inspect Lignin or Branchat, and its coverage of paper-search products was limited. Appendix A records the exclusions.

## Appendix A. Excluded items

This appendix records the December 1 screening decisions. A user report retained with a caveat is identified separately.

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
3. Fok, Chang, August, Zhang, Weld. Qlarify: Recursively Expandable Abstracts for Dynamic Information Retrieval over Scientific Papers. UIST 2024. The supplied PDF and arXiv version use “Directed” in the title. [Proceedings entry](https://doi.org/10.1145/3654777.3676397) and [full text](https://arxiv.org/html/2310.07581v2).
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
121. Miller, Bonura. From documents to objects: An overview of LiveDoc. SIGCHI Bulletin 30(2), 53–58, 1998. https://www.miramontes.com/writing/livedoc/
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
