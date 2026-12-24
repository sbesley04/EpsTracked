# Who each name refers to

`names.csv` has one row for each distinct sender or recipient name in
`data/frozen/paper_dataset.json`. The site's profiles are built from it, so
nobody is matched to a profile by guessing from part of a name.

| Column | Meaning |
|---|---|
| `surface` | The name exactly as it appears in the frozen data |
| `display` | What the site shows |
| `canonical` | The full name of the person or organization, several joined with `\|` |
| `kind` | See below |
| `note` | Why, whenever the match is not obvious from the name |

| Kind | Used for | Has a profile |
|---|---|---|
| `person`, `organization` | An identified party | Yes |
| `accuser` | A victim or accuser who has spoken publicly under their own name | No |
| `unnamed` | A described but unidentified person or group | No |
| `unknown` | Blank, "unknown sender", or a scanning error | No |
| `ambiguous` | A single name or handle that could be several people | No |

## Rules

- Different spellings are merged only when the source threads show the same
  person. The note says why.
- A single first name is not matched to a person unless the thread settles it.
- Nobody described as a victim or accuser gets a profile. Their name is shown
  only if they have spoken publicly under it. When that is unclear, it is
  withheld.

## Corrections to single events

`event_corrections.csv` fixes events that the model credited to the wrong person
or described wrongly. Each was read against its thread. The corrections are
applied before the names are looked up.

| Column | Meaning |
|---|---|
| `id` | The event, or the thread when the field is `entitiesFound` |
| `field` | `actor`, `recipient`, `eventDescription`, `flagReasoning`, `traffickingIndicators` or `entitiesFound` |
| `old` | The party as it stands, the text to replace, or the name found in the thread |
| `new` | What takes its place. A new party needs a row in `names.csv`. Blank removes it |
| `reason` | What the thread shows. For event fields, the event's page shows it |

Quotations and flags are never changed. A correction that does not match its
event stops the build. Not every event has been checked this way.

## Withheld names

Rows for withheld names are not in this repository. Neither are the `ambiguous`
rows for names in the frozen data, so a missing row does not mean the name belongs to a victim. Both are in a
private CSV
with the same columns plus `withheld_terms`, the names to remove from event
text, joined with `|`. Set `EPSTRACKED_PRIVATE_NAMES` to its path. Files ending
in `.private.csv` are ignored by git, but keep it outside the repository anyway.

Tests that need every name are skipped when the variable is unset. Before
publishing a new dataset, run them with it set.
