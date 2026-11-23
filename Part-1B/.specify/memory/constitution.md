<!--
Sync Impact Report
Version change: 1.0.0 -> 2.0.0
Modified principles: V. Independent Evaluation (clarify independence of checks, not personnel)
Added sections: none
Removed sections: none
Rationale: Permit student-led evaluation and review while preserving independent checks.
Impact: Reviewers and evaluators may have implemented the application.
Migration: Align dependent specifications, harness gates, tests, and instructions before evaluation;
preserve frozen cases, criteria, evidence, and required human review.
Deferred items: dependent artifact and harness alignment
-->
# AI Message Priority Classifier Constitution

## Core Principles

### I. Simplicity and Maintainability

The application MUST remain lightweight and modular. Input validation, AI classification, and
output validation MUST be separate responsibilities. Features, dependencies, and architectural
complexity MUST be limited to those needed for approved requirements.

### II. AI-Based Classification

Classification MUST use genuine AI model inference to assess message meaning and context;
hardcoded keyword rules alone are insufficient. The design MUST account for variation in
model-generated outputs.

### III. Input and Output Validation

Incoming messages MUST be validated and treated as untrusted data. Successful responses MUST be
valid JSON containing a priority of HIGH, MEDIUM, or LOW and a brief justification. Invalid
inputs, malformed model responses, and model failures MUST be handled safely and explicitly;
they MUST NOT be presented as successful classifications.

### IV. Specification-Driven Development

Requirements MUST be specified and reviewed before implementation. Implementation MUST be
limited to approved requirements, with traceability among requirements, implementation, and
tests.

### V. Independent Evaluation

The application MUST be evaluated using checks independent of the application implementation
and at least 15 meaningful test cases, including structural, behavioral property or invariant,
and semantic quality checks. The specification MUST define measurable acceptance criteria and a
passing threshold before evaluation.

### VI. Security and Evidence Integrity

Credentials and sensitive information MUST be protected. Genuine initial and final evaluation
results, failures, and corrective changes MUST be preserved. Evaluation criteria MUST NOT be
weakened merely to obtain a passing result. A human MUST review the final results.

## Application Scope

The application classifies natural-language messages by urgency, importance, and potential
impact, returning a structured JSON priority and brief justification. The technology stack and
AI provider remain open until selected through the approved specification process.

## Development and Evaluation Workflow

Requirements and acceptance criteria MUST be approved before implementation or evaluation.
Evaluation checks MUST be independent of the application implementation. Reviewers and
evaluators MAY also have implemented the application. The evaluation MUST record its results
and corrective changes for human review. The passing threshold MUST be set in the specification,
not assumed by this constitution.

## Governance

This constitution governs project specifications, implementation, and evaluation. Amendments
MUST document their rationale and impact and receive human approval; any necessary migration
steps MUST be recorded. Reviews MUST check compliance and resolve or explicitly document
violations before approval.

Constitution versions use semantic versioning: MAJOR for incompatible principle removals or
redefinitions, MINOR for new principles or materially expanded guidance, and PATCH for
non-semantic clarifications.

**Version**: 2.0.0 | **Ratified**: 2026-11-22 | **Last Amended**: 2026-11-22
