<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the call-center UI operator-first and dense; telephony/session logic remains isolated from presentation changes to protect live calls.
- Every authenticated business with an assigned line can use its own operator console; never gate it by a hard-coded email.
- Voicemail recordings live in the private `voicemail-recordings` bucket and use owner-scoped metadata, because call audio must never be public.

## Voice priority

- The Standard/customer-service agent is the primary voice path and takes priority over prospecting behavior.
- Standard represents the client business, never AlloClient commercially.
- Explicit caller intent (order, SAV, delivery, return, product/stock, appointment, human transfer) takes priority over generic discovery.
- Caller history may reduce repetition but never replaces identity verification.

## GitHub Copilot project skills

Repository-specific agent skills live under `.github/skills/`.
For Standard, AI calling, telephony, voice conversation or voice-related code review, load the matching project skill before changing production behavior.
