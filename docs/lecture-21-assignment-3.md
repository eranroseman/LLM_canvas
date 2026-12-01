# Assignment 3: Development

Presenter: Naimul Hoque

## Rapid Development

- For the last few classes, we will develop a small tool together.
- That will be assignment 4 and class activities.
- You can use any AI for coding. We want to develop quickly.

The slide shows a rapid development cycle with six stages:

1. Assess Needs
2. Specify Requirement
3. Build prototypes
4. High fidelity prototyping
5. Evaluate with users

The cycle then returns to Assess Needs.

## LLM Response

Example of an LLM response to the question "What are some good visualization papers on creativity?"

The response opens by dividing visualization research on creativity into three streams: understanding the creative process, studying creative and artistic visual representations, and developing creativity-support tools. Given the research focus on creativity as a process, it prioritizes papers that investigate creativity as a process rather than simply presenting novel visual artifacts.

Under "1. Creativity and the visualization design process", it lists:

| Paper | Venue | Key contribution |
|---|---|---|
| Fixation and Creativity in Data Visualization Design: Experiences and Perspectives of Practitioners | VIS 2021 | Investigates design fixation through interviews with 15 practitioners and examines barriers to creativity. |
| How Visualization Designers Perceive and Use Inspiration | CHI 2025 | Examines sources of inspiration, creative practices, and the tension between inspiration and imitation. |
| Beyond Problem Solving: Framing and Problem–Solution Co-Evolution in Data Visualization Design | — | Conceptualizes visualization design as an evolving process rather than a predefined problem-solving activity. |
| Five Design-Sheets: Creative Design and Sketching for Computing and Visualisation | IEEE TVCG, 2016 | Introduces a structured methodology for generating, comparing, and refining alternative design ideas. |

## LLM Response: Follow-up on a Paper

A user wants more details on one paper in the table (Fixation and Creativity in Data Visualization Design), so they point at that row and ask for more information.

## Direct Manipulation

The idea: directly select an item in the response and provide shortcuts for common commands, such as "provide more details".

Selection targets are shown as radio-style circles beside each paper in the table.

## Direct Manipulation: Highlighting Text

A user highlights a phrase in the response and asks what it means.

Highlighted phrase: "creativity in visualization is not necessarily synonymous with creating unconventional visualizations."

Surrounding text from the response:

> Together, these papers provide a foundation for discussing creativity across six dimensions: fixation, inspiration, problem framing, conceptualization, ideation, and creative expression.
>
> They also support an important conceptual distinction for your survey: creativity in visualization is not necessarily synonymous with creating unconventional visualizations. A conventional visualization may emerge from a highly creative design process, whereas an unconventional visualization may emerge from a relatively routine one.
>
> I have included some adjacent HCI and design research intentionally. The linked papers in the first section were verified through search; some of the other bibliographic details should be checked before incorporating them into your manuscript.

## Project Idea

- LLM responses are long.
- We often ask follow-up questions based on a part of the LLM response.
- How can we select part of an LLM response as of interest and ask for additional details?
- **Direct manipulation of LLM response. Make the LLM response a canvas where you can draw.**

## Design Requirements

- **DR1:** Should mimic familiar chat interfaces like ChatGPT.
- **DR2:** We should be able to directly select part of the LLM response. It will work as a drawing canvas.
- **DR3:** We need some defaults for common commands, like "provide more details about this item" and "this item is not relevant".
- **DR4:** The follow-up response should match your selection.
- **DR5:** The interaction should be minimal and should not distract users too much.

## Setup

- You can use any AI for coding. We want to develop quickly.
- An initial repo is set up. You can use it or use any other framework that you like.
- Git clone: https://research-git.uiowa.edu/nhoque/llm-canvas.git

## Expectation

- We are not looking for a perfect solution. The instructor wants to see a decent effort.
- The problem is open-ended, so you have the freedom to think creatively.
- Everyone should work individually.
- All AI use is permitted.
