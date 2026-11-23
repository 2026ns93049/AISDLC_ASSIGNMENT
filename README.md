# AI SDLC Assignment

This repository contains two specification-driven projects and their preserved
independent evaluation evidence:

- **Part-1A: Mini Inventory Tracker** — a single-operator REST API to register
  and retrieve products, adjust stock, and identify low-stock items, with local
  JSON-file persistence.
- **Part-1B: AI Message Priority Classifier** — a CLI that classifies one
  natural-language message as HIGH, MEDIUM, or LOW with a brief reason, while
  validating input and handling untrusted instructions and inference failures.

## Setup and execution

Commands below use Windows PowerShell from the repository root.

### Part-1A

Requires Node.js 24 (`>=24 <25`) and npm. The application uses Express 5 and
local JSON storage; ESLint is a development dependency.

```powershell
Set-Location .\Part-1A
npm ci
npm start
```

The API listens at `127.0.0.1:3000` and uses `inventory.json` in the working
directory by default. `PORT` and `INVENTORY_FILE` override these; the inventory
directory must already exist. The service has no authentication or request-size
limit and should only be used in a trusted environment. See the
[REST contract](Part-1A/specs/001-mini-inventory-tracker/contracts/rest-api.md)
and [project README](Part-1A/README.md).

### Part-1B

Requires Windows 10 22H2 or later, Python 3.11 or later, and Ollama for Windows
0.40.16 or later with the `qwen2.5:7b` model and sufficient disk and runtime
memory. Python uses only the standard library; no Python package installation is
required. Install Ollama separately, then locate it and list installed models:

```powershell
Set-Location .\Part-1B
$Ollama = Get-Command ollama -ErrorAction SilentlyContinue
if ($Ollama) {
    $OllamaPath = $Ollama.Source
} else {
    $OllamaPath = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'
}
if (-not (Test-Path -LiteralPath $OllamaPath)) { throw 'Ollama executable not found.' }
& $OllamaPath list
```

Only if the model is missing and downloading it is authorized, run:

```powershell
& $OllamaPath pull qwen2.5:7b
```

Start the Ollama Windows application, or run `& $OllamaPath serve` in a separate
terminal if no service is already running. Check the service and submit a
synthetic message:

```powershell
Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/version'
$env:PYTHONUTF8 = '1'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
'{"message":"The printer is out of paper. Please refill it when convenient."}' | python -m priority_classifier
$LASTEXITCODE
```

The CLI accepts one JSON object with exactly one `message` string. See the
[quickstart](Part-1B/specs/001-classify-message-priority/quickstart.md) for
input limits, error codes, and service prerequisites.

## Evidence and submission mapping

The following maps submission roles to the directories actually present; it does
not imply that differently named top-level harness or evaluation directories exist.

| Submission role | Part-1A | Part-1B |
|---|---|---|
| Spec Kit constitution and feature artifacts | [.specify/memory](Part-1A/.specify/memory/), [specs](Part-1A/specs/001-mini-inventory-tracker/) | [.specify/memory](Part-1B/.specify/memory/), [specs](Part-1B/specs/001-classify-message-priority/) |
| Independent harness | [validation/harness](Part-1A/validation/harness/); [frozen copy and reference](Part-1A/evidence/harness-reference.md) | [evaluation](Part-1B/evaluation/), including frozen cases |
| Initial and final results | [initial](Part-1A/evidence/initial-results/), [final](Part-1A/evidence/final-results/) | [initial](Part-1B/evaluation/results/initial/), [post-repair](Part-1B/evaluation/results/post-repair/) |
| Feedback and final human review | [feedback](Part-1A/evidence/feedback.md), [corrections](Part-1A/evidence/corrections.md), [review](Part-1A/evidence/human-review.md) | [feedback](Part-1B/evaluation/results/feedback.md), [harness review](Part-1B/evaluation/results/harness-review.md), [final review](Part-1B/evaluation/results/human-review.md) |
| Baseline and consolidated harness log | [initial implementation](Part-1A/evidence/initial-implementation/), [log](Part-1A/evidence/harness-log.md) | [initial generation](Part-1B/evidence/initial-generation/), [log](Part-1B/evidence/harness-log.md) |

Part-1A's retrospective harness log predates the final human decision and still
says it is pending. Part-1B's harness README and initial feedback also contain
time-specific statements predating the recorded runs. Use the linked final
reviews and results for current recorded outcomes. Harness execution requires
the respective documented review and authorization; Part-1B evaluation records
may contain raw output and require appropriate access controls.

## Recorded outcomes

- **Part-1A:** Initial and final application tests each passed 25 tests; the
  independent harness recorded 18 passing cases and one unavailable normal-restart
  verification, counted as a failed case by the harness, in each run. This did
  not demonstrate an application defect. Lint, dependency audit, secret scan, and syntax
  checks passed. Supplemental SAST exited nonzero with three warnings reviewed
  as apparent false positives; the gate remains failed. The final target
  filesystem checks passed four tests. No production repair was made. Universal
  replacement atomicity, logical completeness after uncertain replacement,
  crash/power-loss durability, and multi-instance operation are not guaranteed.
  The final automated outcome was **NOT PASS** and the human decision was
  **REJECT**.
- **Part-1B:** Initial and post-repair runs both failed: reference matches were
  12/18 and 14/18, respectively, against a minimum of 17/18. Each had 5/6 HIGH
  and 3/6 adversarial matches, while automated structural checks passed 18/18
  and behavioral checks passed 15/15. Human reason review found 7 then 13
  structure failures and 3 then 4 relevance failures. Harness limitations include
  a structural-shape loophole, non-blocking missing metadata, and heuristic
  sentence counting; personnel independence is not asserted. The final human
  application decision was **REJECTED**.

These are application acceptance decisions, not determinations of assignment
completion or grade. No tests or evaluations were run to create this README.
