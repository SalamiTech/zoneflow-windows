# Security

Please **don't** open a public issue for security problems.

Report vulnerabilities privately through
[GitHub's private vulnerability reporting](https://github.com/SalamiTech/zoneflow-windows/security/advisories/new)
on this repository. Include steps to reproduce and the impact you see. You'll get a reply within a few days.

Notes for researchers:

- The Supabase URL and anon key in `src/lib/constants.ts` are public by design. Data access is enforced
  by row-level security. A way to read or change another user's data **is** a vulnerability, so please report it.
- Update artifacts are signed. The public key is in `src-tauri/tauri.conf.json`.
