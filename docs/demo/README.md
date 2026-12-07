# The README demo

`docs/demo.gif` shows tellsweep 0.11.0 (recorded from the main branch before the release), on a small sample project: the first run finds 15
findings, `--fix` removes the debris (chat preamble and sign-off, citation markers, a comment written to the chat,
a box-drawing banner, a committed `.claude/settings.local.json`), and 8 findings stay for a person to judge.
`--fix` never rewrites copy or code, so a placeholder key, an import of a package nobody declared and stock
phrases are left for you.

To record it again after the output changes:

```
node docs/demo/make-fixture.mjs /tmp/invoice-bot
cd /tmp/invoice-bot
vhs <path to this repository>/docs/demo/demo.tape
```

Then copy the new `demo.gif` over `docs/demo.gif`. The fixture script makes a fresh git repository each time,
because `--fix` changes the files and untracks the tool file.
