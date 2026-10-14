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
- Keep carrier identifiers internal; sanitize customer-facing AI text at the output boundary (including split streaming tokens) and build voice sales context from allowlisted line fields to prevent provider branding leaks without changing telephony contracts.
- Keep homepage editorial datasets local to the public route rather than reusing simulated workspace data, so marketing changes cannot alter the functional demo or private screens.
