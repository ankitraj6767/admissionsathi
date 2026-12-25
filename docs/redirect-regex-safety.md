# Bounded regular-expression redirects

Redirect rules are CMS-authored and can be matched on every unmatched public URL. They must not execute arbitrary JavaScript regular expressions. The application accepts a deliberately small grammar for active regex rules.

## Supported examples

| Source | Destination | Explanation |
| --- | --- | --- |
| `^/old/(.*)$` | `/new/$1` | Match the rest of the path, including slashes. Terminal wildcard only. |
| `^/old/([^/]+)$` | `/new/$1` | One non-empty path segment. |
| `^/old/([a-z0-9-]+)/([0-9]{4})$` | `/new/$1/$2` | Slash-delimited slug and year. |
| `^/old/(\d+)/?$` | `/new/$1` | Integer path segment and optional trailing slash. |
| `^/old/(.*)\.html$` | `/articles/$1` | Terminal wildcard with fixed suffix. |

Literal regex punctuation must be escaped. Patterns are anchored, no flags are accepted from editors, matching remains case-insensitive and normalizes trailing slashes as before.

The grammar permits at most one simple character-class, digit/word or wildcard atom (with optional repetition and capture) per slash-delimited segment. Only the last segment can contain a wildcard which crosses slashes. Positive classes are restricted to simple ASCII path characters and same-category ASCII ranges; the only negative class is `[^/]`. Nested/repeated groups, alternatives, lookaround, backreferences, additional overlapping variable atoms and lazy quantifiers are not permitted. A bounded optional final slash is supported.

## Operational guardrails

- Maximum pattern length: 512 characters, at most 40 segments and 8 captures. Explicit repetition counts are bounded to 256. Variable-length simple captures can match the bounded input path.
- Maximum candidate path and expanded destination: 2,048 characters. Overlong or control-bearing paths are rejected before database reads and regex construction.
- Only validated patterns are compiled; the grammar separates repeated atoms with literal slash boundaries, with at most one terminal wildcard. Replacement expansion is bounded before allocation. Final destination still passes the internal path safety guard; external targets, scheme-relative paths, backslash and encoded separator bypasses are rejected.
- Unrecognized existing regex rules fail closed on the public site. Review their exact intended routes in Admin → Redirects and replace complex rules with multiple explicit or supported simple rules. No record is modified by the runtime guard.
- Active create, edit or bulk activation rejects unsafe patterns; an old unsafe rule can be disabled or archived without rewriting the source. Exact rules are unchanged apart from the path-length and destination safety guards.
- The existing database list limits and exact-match priority are preserved. No production database profile or mutation was performed.

This is intentionally not a complete ECMAScript regex language or an arbitrary-risk classifier. Use separate exact rules when the grammar cannot express a redirect.
