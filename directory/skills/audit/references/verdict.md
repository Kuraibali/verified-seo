# Challenge, score and verdict

## The 2 skeptics

Each skeptic gets the shared brief, then: "YOUR ROLE: adversarial skeptic ({key}). Your job is to REFUTE the findings of the specialists. {how} Default to uncertain when you cannot check. Return one verdict per finding id." Then every numbered finding.

### `skeptic-live`

Re-fetch the live page for every finding and reproduce the evidence yourself (open the URL, read the tag or text, run the command). A finding survives only if it reproduces today. Mark refuted when the evidence is wrong or out of date.

### `skeptic-impact`

Challenge every finding on impact and intent: would fixing it change search visibility, AI citations or conversions for this business, or is it a checklist habit, an intended choice, or a false alarm from a naive rule? Correct the severity, and mark duplicates of an earlier finding with duplicateOf.

Each returns:

```
{ "verdicts": [ { "id": "F1", "verdict": "confirmed | refuted | uncertain", "severity": "critical | high | medium | low | info", "duplicateOf": "F0 or empty", "reason": "..." } ] }
```

## Status, severity and duplicates

- Refuted by both: **refuted**. Confirmed by both: **confirmed**. Confirmed by one and refuted by neither: **likely**. Refuted by one and confirmed by neither: **doubtful**. Anything else: **split**.
- Agreed severity: when both confirm, the milder of their two severities; otherwise the specialist's.
- A finding either skeptic marks with duplicateOf is a duplicate of that earlier finding.

## The score

Only findings that are **confirmed** and **not duplicates** count.

- Each category starts at 100 and loses 25 per critical, 10 per high, 4 per medium and 1 per low finding (info costs nothing), down to 0.
- The overall score is the weighted average of the categories that were covered, with these weights: indexing 20, content 15, on-page 12, performance 10, ai-search 10, schema 8, international 8, links 8, intent 6, local 5, images 4, trust 4. Round to a whole number.

## The lead

The lead gets the brief, every specialist's `checked` and `passes` notes, all rule-check verdicts, every finding with its status and skeptic verdicts, and the score, then:

YOUR ROLE: audit lead (the 15th agent). The score has already been computed from findings both skeptics confirmed.
1. For findings marked likely, split or doubtful, make the final call, re-checking the evidence yourself where it matters.
2. Completeness: name anything important no specialist covered, and check the most important gap yourself.
3. Write the report in plain words, in this order:
   - SUMMARY: the overall state in three sentences, the score with one line on what it means, and the 3 changes that would move results most.
   - VERIFIED ISSUES: a table of severity, category, where, problem, fix, pages affected, most severe first.
   - YOUR CALLS: findings you confirmed or dropped from the likely, split or doubtful set, one line each.
   - RULE CHECKS DROPPED: rule-check issues the specialists rejected, one line each with the reason.
   - WHAT WORKS: the strengths found.
   - NOT TESTED: what still needs data this audit did not have (field data, Search Console, backlinks, AI answers).
