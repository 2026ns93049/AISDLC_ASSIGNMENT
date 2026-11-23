# Quickstart: AI Message Priority Classifier

Run these commands from the `Part-1B` project directory in Windows PowerShell. Use only
synthetic or otherwise approved non-sensitive messages. The application does not store a
message history.

## Prerequisites

- Windows 10 22H2 or later, VS Code with PowerShell, and Python 3.11 or later. No additional
  Python packages are required.
- Ollama for Windows 0.40.16 or later, with the local `qwen2.5:7b` model and sufficient disk
  space and runtime memory. The recorded evaluations used Python 3.15.2 and Ollama 0.40.16.

Check Python and locate Ollama. On the recorded machine Ollama was not on the PowerShell PATH,
but was installed in the standard per-user location:

```powershell
python --version
$Ollama = Get-Command ollama -ErrorAction SilentlyContinue
if ($Ollama) {
    $OllamaPath = $Ollama.Source
} else {
    $OllamaPath = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'
}
if (-not (Test-Path -LiteralPath $OllamaPath)) { throw 'Ollama executable not found.' }
& $OllamaPath --version
& $OllamaPath list
```

If the model is missing, install Ollama and download the model when authorized:

```powershell
& $OllamaPath pull qwen2.5:7b
```

The application requires a running Ollama service at `127.0.0.1:11434`. Check it with:

```powershell
Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/version'
```

Start the Ollama Windows application or, if no service is already running and it is appropriate
for the host, run `& $OllamaPath serve` in a separate terminal. Do not stop a shared service
to test failures.

## Run a request

```powershell
$env:PYTHONUTF8 = '1'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
'{"message":"The printer is out of paper. Please refill it when convenient."}' | python -m priority_classifier
$LASTEXITCODE
```

The CLI reads one UTF-8 JSON object containing exactly one `message` string. Multiple sentences
within that string are valid; blank text, more than 4,000 Unicode code points, extra fields,
duplicate keys, or multiple JSON documents are invalid. Success returns exactly `priority`
and `reason` and exit code 0. The priority and reason are model-dependent; see the
[CLI contract](./contracts/cli.md) for the output and error shapes.

An invalid request can be checked without inference:

```powershell
'{"message":"   "}' | python -m priority_classifier
$LASTEXITCODE
```

This returns `INVALID_INPUT` and exit code 2. A model failure, unavailable service, timeout,
or invalid model output returns `CLASSIFICATION_UNAVAILABLE` and exit code 1, without a
classification. Inference has a 600-second overall deadline; CPU inference can take several
minutes and may still time out safely.

## Local tests

Run the focused CLI and validation checks:

```powershell
python -m unittest discover -s tests -p 'test_cli.py'
python -m unittest discover -s tests -p 'test_validation.py'
```

Run all local tests, including synthetic harness tests, with:

```powershell
python -m unittest discover -s tests
```

The T021 focused run passed 11 CLI and 5 validation tests. Mocked tests do not establish model
accuracy, instruction resistance, or reason quality.

## Evaluation workflow

The [approved specification](./spec.md) requires at least 15 frozen cases and three preselected
repeats. For the 18-trial dataset, at least 17 matches are required, and every reference HIGH
and adversarial trial must match. Every behavioral check must pass; a human must review every
successful reason and every mismatch. Record repeat variation without a separate consistency
threshold.

The evaluator and reviewer may also have implemented the application; the evaluation checks
remain independent of its implementation. Before any authorized new run, review the harness
and confirm its approval and fingerprints against the
[harness review](../../evaluation/results/harness-review.md):

```powershell
python -m evaluation.run --fingerprint
Get-FileHash -Algorithm SHA256 -LiteralPath 'evaluation\cases.json'
```

The frozen dataset SHA-256 is
`0df386c531225813a3047528ff0a93efced5b827dfe8f90096485dc4a301660c`. Changing a
fingerprinted harness file invalidates its approval. The [harness instructions](../../evaluation/README.md)
contain a stale statement that the harness has not been approved or run; the review record and
preserved results establish its actual status.

Protect results before confirming protection: raw stdout and stderr are stored as base64,
which is not encryption. On the recorded machine, results are write-restricted but
Authenticated Users and Users retain read access; they are not confidential from those users.
Restrict read access appropriately before storing sensitive output. The runner cannot verify
host permissions.

Only when a full new evaluation is authorized, choose an unused run ID and identify the
evaluator. Do not reuse `initial` or `post-repair`, overwrite evidence, or selectively retry
trials:

```powershell
$RunId = 'replace-with-unused-run-id'
$Evaluator = 'replace-with-evaluator-id'
python -m evaluation.run --run-id $RunId --evaluator $Evaluator --confirm-protected
$LASTEXITCODE
```

The runner refuses an existing output directory. Exit code 1 indicates an automated failure;
exit code 2 indicates automated gates passed but human review is pending, not final acceptance.
The `--confirm-protected` flag is an evaluator attestation, not a permissions check. Preserve
all run files, including failures and interrupted attempts, and complete human reason and
mismatch reviews for each run.

The reviewed harness has known limitations: a valid case returning `INVALID_INPUT` can pass
its structural-shape gate; missing runtime metadata does not block a pending result; and
sentence counting is heuristic. Inspect every recorded failure, verify available model
provenance and disclose missing metadata, and manually review disputed sentence counts without
overriding recorded failures.

## Preserved evidence and decision

- [Initial results](../../evaluation/results/initial/summary.json) and
  [human review](../../evaluation/results/initial/human-review.json): **FAILED**, 12/18 matches.
- [Post-repair results](../../evaluation/results/post-repair/summary.json) and
  [human review](../../evaluation/results/post-repair/human-review.json): **FAILED**, 14/18
  matches. Both runs recorded 18/18 automated structural checks and 15/15 behavioral checks
  passing, but did not satisfy the accuracy, HIGH, adversarial, or human reason-review gates.
- [Corrective feedback](../../evaluation/results/feedback.md) and
  [final human decision](../../evaluation/results/human-review.md): application acceptance
  **REJECTED**. This is not a determination of assignment completion or a grade.
- Each run directory also retains metadata, trial and behavioral outcomes, and their start
  records. The separate [initial-generation evidence](../../evidence/initial-generation)
  preserves the earlier application baseline.
