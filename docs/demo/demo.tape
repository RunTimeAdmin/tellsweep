# Re-records docs/demo.gif with VHS (https://github.com/charmbracelet/vhs).
# From the repository root:
#   node docs/demo/make-fixture.mjs /tmp/invoice-bot
#   cd /tmp/invoice-bot && vhs /path/to/tellsweep/docs/demo/demo.tape
Output demo.gif
Set FontSize 14
Set Width 1230
Set Height 600
Set Padding 20
Set TypingSpeed 55ms
Set Theme "GitHub Dark"

Type "npx tellsweep . | head -18"
Enter
Sleep 5s
Hide
Type "clear"
Enter
Show
Type "npx tellsweep . --fix --yes | head -17"
Enter
Sleep 6.5s
