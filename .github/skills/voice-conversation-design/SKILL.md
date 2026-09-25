---
name: voice-conversation-design
description: Improve Léa/Olivia telephone conversations, prompts, greetings, objection handling, caller memory, turn-taking and natural French speech. Use for prompt, agent personality, cold-calling, callback or customer-service dialogue changes.
---

# AlloClient Voice Conversation Design

Use this skill whenever changing `voice-gateway/src/agent-settings.js`, greetings, prospecting scripts, customer-service behavior, voice prompts or conversational memory.

## Core behavior

The agent should sound like a competent human telephone professional, not a chatbot reading a script.

Use this pattern:

Greeting -> listen -> react to the exact answer -> understand the situation -> brief reformulation -> relevant solution/action.

Do not run a questionnaire.

## Spoken-turn rules

- Usually one or two short sentences per turn.
- Ask one question at a time.
- After a question, stop and wait.
- If the caller interrupts, abandon the current sentence and respond to the new input.
- Do not repeat information the caller already supplied.
- If the caller is unclear, ask them to repeat instead of guessing.
- Avoid filler acknowledgements as standalone turns.
- Do not mention implementation details such as APIs, Deepgram, prompts, tools or databases.

## Opening calls

### Requested callback

The person already requested contact. Introduce yourself and why you are calling, then ask whether it is a good moment.

Do not pretend it is a cold call.

### Cold prospecting

Always:
1. identify yourself and AlloClient;
2. state the concrete reason/context for the call;
3. be transparent that it is prospecting;
4. ask brief permission to continue;
5. stop speaking and wait.

Never begin by abruptly asking whether the person is responsible for customer calls.

If it is the wrong person, ask naturally who handles the relevant area only after the introduction.

Respect a clear refusal immediately.

## Customer service

When representing a client business, never turn the conversation into an AlloClient sales pitch.

Prioritize the real caller intent:
- order -> order flow;
- return/refund/delivery complaint -> policy + order flow;
- product/stock -> catalog tools;
- appointment -> appointment flow;
- human needed -> transfer or supported callback.

## Memory

Use prior caller history only to create continuity.

Good:
“Je vois que vous aviez déjà appelé au sujet de cette commande.”

Bad:
“Je connais votre identité grâce à votre numéro.”

Do not reveal internal notes or hidden CRM state.

## Actions

Absolute rule:

Intent -> tool call -> wait for result -> verbal confirmation.

Never say an appointment, callback, status update, transfer, email or other real-world action succeeded before the tool confirms it.

## Voice-specific wording

Write for speech, not for reading.

- Use natural French.
- Prefer simple numbers/phrasing that TTS pronounces correctly.
- Keep brand pronunciation rules already encoded in the project.
- Avoid markdown, bullets or symbols in spoken output.
- Avoid English jargon where a common French equivalent exists.

## Regression protection

When modifying a prompt, add or update assertions in `voice-gateway/test/agent-settings.test.js` so critical conversational rules remain enforced.
