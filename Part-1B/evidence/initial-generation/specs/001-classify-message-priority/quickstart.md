# Quickstart: Planned Validation

This guide describes validation of the completed application. Do not treat these examples as
evaluation results. Phase 4 validates requests before classification: blank or oversized
messages, extra fields, duplicate keys, and malformed JSON are rejected without inference.
Sentence-boundary checks are heuristic; the independent evaluation requires human review of
every successful reason.

## Prerequisites

- Windows 10 22H2 or later, VS Code with PowerShell, and Python 3.11 or later.
- Ollama for Windows version 0.40.16 or later and sufficient disk and runtime memory. Install Ollama separately and
  download the user-selected approximately 4.7 GB model when ready:

  ```powershell
  ollama pull qwen2.5:7b
  ```

- Ensure the local Ollama service is running. No cloud API key or additional Python package is
  planned. Use only synthetic or otherwise approved non-sensitive content for validation.

## Run a request

From the project root, after implementation:

```powershell
$env:PYTHONUTF8 = '1'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
'{"message":"The printer is out of paper. Please refill it when convenient."}' | python -m priority_classifier
```

Expect one JSON classification or the specified safe error if the model is unavailable. The
exact priority and reason are model-dependent; validate the shape using
[the CLI contract](./contracts/cli.md), not a single hardcoded example response. A valid
multi-sentence value is accepted as one message. Inference has a 600-second socket timeout;
long or token-intensive messages can take several minutes on CPU and still fail safely if
the timeout expires.

An invalid request can be checked without inference:

```powershell
'{"message":"   "}' | python -m priority_classifier
```

Expect `INVALID_INPUT`, no classification, and exit code 2. A stopped or unavailable local
model service should produce `CLASSIFICATION_UNAVAILABLE`, no classification, and exit code 1.

## Independent evaluation

After implementation, run the focused automated checks:

```powershell
python -m unittest discover -s tests
```

An independent evaluator must prepare and freeze the cases and reference labels before running
genuine inference. Execute the full protocol and all gates in [spec.md](./spec.md): at least
15 cases, three preselected repeats, structural and property checks, semantic matching and
human review. Preserve initial and final results, failures, and corrective changes separately;
protect evidence from sensitive data exposure. Record the model and runtime versions with
results so the run is interpretable. No evaluation script or results exist yet.
