# Product brief and evidence

The first audience is a team maintaining small Express and Python HTTP services. The adoption question is whether enabling controls will break legitimate traffic. The page makes that decision observable with a local example, then shows how to collect rule and decision events before enforcement. The preview ships no analytics. This is a positioning hypothesis based on documentation review, with no customer survey or performance study.

| Developer need | Evidence | Product decision |
|---|---|---|
| Harden browser responses | [Helmet](https://github.com/helmetjs/helmet#readme) covers CSP, HSTS and other policies. | Describe only the two headers set by these SDKs. Keep Helmet for broader policies. |
| Reduce repeated reset attempts | [express-rate-limit](https://express-rate-limit.mintlify.app/overview) documents repeated requests and shared stores. | Show a sixth request denied under a five-request example. State that the default is 100 and counters are local. |
| Prevent unwanted account changes | [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) recommends built-in defenses and session-bound tokens. | Support explicit origin checks and optional token verification. Preserve framework controls. |
| Assess false positives | [OWASP XSS guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) emphasizes context-specific defenses. | Show a legitimate search that can match a rule. Never claim complete protection. |

## What to validate next

In staging, measure which flagged requests are legitimate, the route-specific effect on latency and the fraction of clients sharing a quota. Compare equivalent traffic with and without the middleware. Review with service owners before blocking.

## GitHub Pages

The site directory is independent static HTML, CSS and JavaScript. Preview locally with `python -m http.server 4173 --directory site`. Deploy only those files with `git subtree push --prefix site origin gh-pages`. Choose Deploy from a branch, gh-pages, /(root) under Settings → Pages. A public Pages site can expose its static files even when the source repository is private. [GitHub plan requirements](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) apply. The public site hosts the reviewed npm tarball and Python wheel in a versioned directory. Keep previous versions available and use a new directory for each release.
