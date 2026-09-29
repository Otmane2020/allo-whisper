---
name: ai-calling-code-review
description: Review AlloClient voice changes with priority on Standard/customer-service correctness, including business isolation, orders, SAV, products, caller memory, transfers, security, latency and tool integrity.
---

# AI Calling Code Review

Review voice-related changes as production telephony code, with the Standard as the highest-priority customer-facing path.

## Review order

### 1. Standard isolation

Fail the review if a Standard call can accidentally:
- mention AlloClient as the caller's provider when it should represent the client business;
- expose prospecting scripts;
- access sales-demo/CRM tools;
- ignore the client's configured greeting, tone or business context.

### 2. Caller-impacting correctness

Check whether a real caller could:
- hear a duplicated greeting;
- be asked the same question twice;
- receive fabricated order/stock/appointment information;
- be told an action succeeded when it failed;
- get stuck after silence, interruption or tool failure;
- be disconnected unexpectedly.

### 3. Standard intent handling

Verify explicit intent takes priority:
- order -> verification + order tools;
- SAV/return/delivery/complaint -> policy lookup + order flow when relevant;
- product/stock -> catalog/product/stock tools;
- appointment -> minimum-information appointment flow;
- human required -> transfer, then supported callback fallback.

Do not approve a change that replaces these with generic discovery questions.

### 4. Caller memory

Verify:
- history is bounded;
- transcript text is sanitized/truncated;
- history reduces repetition;
- phone number is never treated as verified identity;
- stored text cannot inject instructions into the agent;
- current caller input can override stale history.

### 5. Tool integrity

Verify:
- tool is allowed for Standard;
- input is validated server-side;
- identity follows the tool contract;
- real actions are confirmed only after success;
- failures have a safe verbal fallback.

### 6. Security and privacy

Flag:
- leaked secrets;
- public voicemail/audio;
- missing auth/shared-secret validation;
- prompt injection from website/CRM/customer-history content;
- unbounded history injection;
- customer-data access based only on phone-number match.

### 7. Realtime performance

Flag:
- sequential calls that can safely run in parallel;
- oversized prompt context;
- unnecessary external lookups every turn;
- long spoken responses;
- missing timeouts.

### 8. Persistence and recovery

Check call state, transcript and final outcome remain coherent when a provider request fails midway.

### 9. Tests

Standard behavior changes should normally include regression tests under `voice-gateway/test/`.

A review is incomplete if it only checks build success and does not test customer-service behavior.
