# AI features guide

Read this only if the app itself calls an AI model: chat, summaries, search, agents.

## The main idea
Treat everything the model reads as possibly hostile, and everything it writes as untrusted input. A message, web page, file or database row can contain instructions aimed at the model. No prompt wording reliably stops that, so limit what a fooled model can do.

## Rules
- **The server decides access, not the model.** Fetch only what the signed-in user may see, before it reaches the prompt. Tools run with that user's permissions, never an admin key.
- **Few, narrow tools.** `get_my_booking(id)`, not `run_sql`. Sending, paying, deleting and sharing need the user's click.
- **Output is untrusted.** Show it as text, or sanitise it. Do not load images or links from it automatically, because they can carry data out. Check structured output against a schema. Never pass it to SQL, a shell or `eval`.
- **No secrets in prompts.** Assume users can extract the system prompt.
- **Search over documents:** store the owner with every chunk and filter by owner in the query, not afterwards.
- **Cap the cost:** limits per user per minute and per day, a maximum input and output size, a maximum number of agent steps, and a spending cap with the provider. Multiply it out: users × daily limit × price. If that is over the monthly budget, as it often is, add a monthly cap per user and say what happens when the budget runs out. Keep the monthly budget in the app as well: before each call, reserve its worst-case cost in one database step, refuse if that passes the budget, and record the real cost afterwards. A run that stalled or crashed still counts towards that user's limits, or one bad file retried again and again drains the budget. Give each request an ID so a double click is not paid twice. Give the owner an off switch, and show them costs even for users who deleted everything.
- **Queue slow calls** and plan for the provider being down. Give each run an ID and save its result only if that run is still the current one, so a late result cannot overwrite a newer one.
- **Show where an answer came from** (page or quote) when it is based on a document, and say so when the answer is not there. Use the provider's citations feature if it has one, and check what it cannot be combined with. Claude's, for example, does not work together with structured output, so cards and cited answers are separate calls.
- **Links:** if the provider can fetch a page itself, let it. Then your server never opens an address a user chose. Check its limits first (address length, and whether the size cap covers PDFs), because the worst case sets the cost you reserve.
- **Try two models** on about ten real examples, scored without knowing which is which, before paying more.
- **Privacy:** tell users what is sent to the provider, send the least you can, and check its data retention terms. Deleting something also deletes the provider's copy. If users may be under 18, check the provider's rules and get proper advice before inviting them. If the plan assumes adults, ask at first sign-in and have the database refuse until they confirm.
- **Say it can be wrong** where a mistake matters, and keep a person in decisions about money, health or law.

## Exit checks
- The four AI lines in `launch-gate.md`.
- A small set of real example questions with expected answers, run again whenever the prompt or model changes.
