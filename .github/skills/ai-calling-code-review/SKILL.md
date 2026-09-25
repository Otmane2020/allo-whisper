---
name: ai-calling-code-review
description: Review AlloClient voice, telephony and AI-calling changes for regressions, security, caller experience, realtime latency and action integrity. Use for pull-request review or before merging changes touching voice-gateway or telephony.
---

# AI Calling Code Review

Review voice-related changes as production telephony code, not ordinary UI code.

## Review order

### 1. Caller-impacting correctness

Check whether a real caller could:
- hear a duplicated greeting;
- be asked the same question twice;
- receive fabricated order/stock/appointment information;
- be told an action succeeded when it failed;
- get stuck after silence, interruption or tool failure;
- be disconnected unexpectedly.

### 2. Call-purpose isolation

Ensure each context exposes only its allowed behavior.

- Standard/customer-service calls must not leak sales behavior.
- Public callbacks must not pretend to be cold calls.
- Cold prospecting must not imply prior consent.
- Internal prospect notes must never be spoken.

### 3. Tool integrity

Verify:
- the tool is allowed for the current purpose;
- input is validated server-side;
- caller-supplied identity is handled according to the tool contract;
- real actions are confirmed only after success;
- failures have a safe verbal fallback.

### 4. Security and privacy

Flag:
- leaked secrets;
- public voicemail/audio;
- missing auth or shared-secret validation;
- prompt injection from website/CRM/customer-history content;
- unbounded transcript/history injection;
- trusting a caller solely because their phone number matches history.

### 5. Realtime performance

Flag avoidable latency:
- sequential calls that can be parallel;
- oversized prompt context;
- unnecessary external lookups on every turn;
- long agent responses;
- missing timeouts.

### 6. Persistence and recovery

Check that call state, transcript and outcome remain coherent when a provider request fails midway.

### 7. Tests

Voice behavior changes should normally include regression tests under `voice-gateway/test/`.

A review is incomplete if it only checks syntax/build success and ignores actual telephone behavior.
