
## Five more vulnerability types (extensions, not in the paper)

Ten types in total now. Added: CWE-328 weak hash (MD5/SHA-1), CWE-338 insecure random for a secret,
CWE-295 TLS certificate check disabled, CWE-798 hard-coded secret, CWE-601 open redirect.

- Detection is pattern-based (Tree-sitter) in `patterns.py` for 328/338/295/798, and taint-based for 601 (Python, JavaScript).
- Rule fixes without an API key: md5/sha1 -> sha256; secure generator for token-like names; `verify=True`;
  secret literal -> environment variable; redirect target wrapped in a same-site/allow-list check.
- Limits: sha256 is not a password hash (use bcrypt/Argon2); the random check goes by variable name;
  a moved secret must be set in the environment and the old value rotated; no Java TLS check; open redirect is Python/JS only.
- Checked by re-scan and parse (plus javac for Java), not by running the project.
