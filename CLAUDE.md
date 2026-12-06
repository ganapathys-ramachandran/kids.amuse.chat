# kids.amuse.chat

Free, playful learning for kids (about 8 to 13): no sign-up, no ads, nothing about a child stored or
sent. One repo, one GitHub Pages site, one domain. Created 2026-12-05 by merging the `study.amuse.chat`
and `music.amuse.chat` repos (full history kept) at the user's request.

## Layout
| Folder | Published at | Notes |
|---|---|---|
| `home/` | `/` | Home page (no JS), `404.html`, `styles.css`, and `CNAME` (the only one: `kids.amuse.chat`) |
| `study/` | `/study/` | Story lessons; read `study/CLAUDE.md`. Stories are Markdown in `study/content/` |
| `music/` | `/music/` | The instrument; read `music/CLAUDE.md` |
| `stories/` | `/stories/` | Planned: listen-along stories (Hindu mythology and others), no ads. Not built yet |
| `tools/assemble_site.py` | | Builds `_site/` from the parts (CI only; `_site/` is ignored) |
| `tests/` | | Home page + assembled-site checks (`python3 -m unittest discover tests` from the root) |

- Each part keeps its own `site/`, tests and relative links. Licenses (MIT code, CC BY 4.0 content),
  CONTRIBUTING, CONTRIBUTORS, PR template and the secrets scan (`.github/scripts/secrets_audit.py`) are at the root.
- CI (`.github/workflows/pages.yml`): secrets scan, then root + study + music tests (incl. headless Chrome),
  then assemble and deploy. Pushing to `main` deploys.
- Privacy promises are the same everywhere: see each part's CLAUDE.md. The home page has no scripts and
  one counter pixel (`p=/`). GoatCounter site `amusechat`; paths `/`, `/study...`, `/music` unchanged.

## Domains and DNS
- `amuse.chat` is a Route 53 hosted zone (`Z008145038PYZ8CH2EH8V`) in the user's AWS account.
  `kids` should be a CNAME to `ganapathys-ramachandran.github.io`. Change DNS only after the user approves
  the exact record.
- Old addresses `study.amuse.chat` and `music.amuse.chat`: the user chose "we've moved" pages, and later
  asked to delete the old repos; deleting them takes those pages down. Confirm before deleting.

## How the user works
- Often on a phone: phone-sized screenshots, skimmable messages. Ask before committing, pushing,
  creating/deleting repos, or changing DNS. Commit with the GitHub no-reply email.
