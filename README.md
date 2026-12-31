# CIN and LLPIN checker

Paste Indian company numbers (CINs) and LLP numbers (LLPINs), one per line. The page shows whether each has a valid format, what it means and exactly what is wrong if it fails.

One number gets a part-by-part breakdown. A list gets counts, filters, a table (cards on phones) and a CSV download.

## Run it

```bash
npm start   # then open http://localhost:4173
npm test
```

There is nothing to install or build. You need Node 20 or later for the tests and Python 3 for the local server.

## How it fits together

| File | Job |
|---|---|
| `js/codes.js` | State and company type codes |
| `js/checker.js` | Splits the text and checks each number. Knows nothing about the page |
| `js/csv.js` | Turns results into a CSV file |
| `js/app.js` | Reads the box and draws the results |
| `tests/` | Tests, including real company numbers |
| `docs/RULES.md` | The rules, their sources and what is still unconfirmed |

Pasted text goes from `app.js` to `checkList()`, which splits it, checks each entry and marks duplicates. `app.js` then draws the results. Pasted numbers never leave the browser.

## Choices

- **Fixes are suggested, never applied on their own.** Spaces, hyphens and lowercase are ignored, but no letter or digit changes until you choose "Use this".
- **"Valid format", not "valid company".** The format cannot show that a company exists.
- **LLPINs show no state, year or listing status**, because the number does not contain them.
