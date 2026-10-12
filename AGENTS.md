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

## Rules
- The PWA service worker is a hand-written static file (public/sw.js), not build-generated — it must ship with every hosting target (Lovable, Vercel) regardless of the build output folder.
- The brand logo is served from public/ (not a Lovable-hosted asset path) — so it loads on external hosts like Vercel.
- src/server.ts fills server-side public Supabase settings from the build-time VITE_* values when missing — external hosts only expose dashboard env vars at runtime; private keys are never derived.
