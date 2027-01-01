# Manus: release the rebuilt Electrician 309A course

**Do not start until the owner says this release can go live.** Claude will give you the exact merged commit. The owner will send you one zip file, `electrician-309a-private.zip`. This guide calls it the **309A package**.

309A changes from a free beta to a paid course at **CA$99 for 12 months**. It gets 500 new practice questions, 300 separate mock exam questions, 22 circuit drawings, a formula sheet, new notes and 168 written flashcards.

## The package is private

Our GitHub repository is public. The questions, answers, mock exam and flashcards are in the zip file and nowhere in the repository.

- Keep the zip and its files **outside the website checkout**. Unzip it so these four files sit directly in `$HOME/electrician-309a-private/`: `practice-500.json`, `mock-300.json`, `cards-168.json` and `release.json`.
- Run `git status` in the checkout. None of those names may appear. If one does, move it out before you do anything else.
- **Never commit it**, upload it, paste from it or keep it anywhere else. Commit nothing from this checkout while you work on the release.
- If a step says the package is missing or belongs to a different version, stop and ask the owner for the right one. Do not edit the files.

## The order matters

The site that is live today gives 309A away free. If the new questions are visible before the new build is serving, anyone can download them. So load them hidden, deploy, then show them.

Run everything from the merged commit, with the live external database settings you use for other imports. Each step runs this command, with the `--mode` shown:

```sh
node scripts/electrician-309a-release.mjs --package="$HOME/electrician-309a-private" --mode=dry-run
```

1. **Check the package.** Run `--mode=dry-run`. Expect `questions: 500`, `mockQuestions: 300`, `flashcards: 168` and `result: passed`. This takes a few seconds because it also draws 300 trial mock exams.
2. **Check the database.** Run `--mode=preflight`. Expect `state: absent`. Copy `packageSha256` and `targetSha256`, and keep both values after the release.
3. **Load everything, with practice hidden.** Set `CONFIRM_309A_PACKAGE` and `CONFIRM_309A_TARGET` to those two values, then run `--mode=stage`. Expect `state: hidden, changed: 500, privateRows: 468`.
4. **Deploy the merged commit, at a quiet hour.** Anyone halfway through an old free 309A mock exam will lose it. Confirm `/api/health` shows it.
5. **Show the questions.** With the same two settings, run `--mode=publish`. Expect `state: visible, changed: 500`.
6. **Verify.** Run `--mode=verify`. Expect `state: visible`.
7. **Delete your copy.** After the live checks below pass, delete the zip file and the `$HOME/electrician-309a-private/` folder. The site reads the database, not these files.

Between steps 4 and 5 the course page is up but has no practice questions, and checkout stays closed. Do step 5 straight after step 4.

## Check on the live site

- `https://echeloninstitute.ca/courses/electrician-309a` shows CA$99 and does not say "free beta".
- `https://echeloninstitute.ca/electrician-309a` gives a visitor 15 questions and no more.
- The mock exam, flashcards and games ask a visitor for a pass. **An admin account does not count as a pass**, so an admin who tries to start the mock is refused. That is correct, not a fault.
- The formula sheet opens for everyone. Circuit drawings show inside questions.
- The owner or Claude checks the paid mock exam, flashcards and games with an account that holds a 309A pass. Do not create a pass or a payment for this.
- Checkout opens at CA$99. Do not complete a payment.

## If something is wrong

- **Take the practice questions off the site:** run `--mode=hide` with the same two settings. It deletes nothing and works even if a question was corrected later. It does not need the package, so it still works after step 7.
- **Show the questions again after hiding them:** ask the owner for the same zip file, unzip it as above and run `--mode=publish` with the same two settings. If it says `stored text differs`, stop and tell the owner. It means a question was corrected after the release.
- **The mock exam or flashcards say they are temporarily unavailable:** wait a minute and reload. If it continues, tell the owner and send the server log lines that start with `[309A]`. Practice and notes keep working.
- **Put the old version back:** run `--mode=hide` first, then redeploy the previous commit. In the other order, the old free site would show the new questions.

## Do not

- Run the older 309A scripts, `scripts/import-309a-question-bank.mjs` or `scripts/recovery/release309ABetaBank.mjs`. They belong to the retired free version.
- Change or delete rows in the `certification_*` tables. The new build does not use them.
- Change or delete rows in `question_content_snapshots`. The mock exam and flashcards are stored there.
- Change any question, price or learner record.

## Report back

Send the output of each step, the live commit from `/api/health`, and anything that did not match.
