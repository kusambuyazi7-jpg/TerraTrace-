TerraTrace

Every Data Point Has a Story. Trace Its Origin. Verify Its Integrity.

TerraTrace is an AI-assisted environmental data intelligence platform designed to help researchers assess, reconcile and understand the reliability of environmental datasets.

Built with a focus on South African freshwater research, TerraTrace addresses a recurring problem in environmental data analysis: information is often distributed across different sources, recorded in different formats and collected using different methods. Combining these datasets without properly understanding their origins and compatibility can lead to misleading conclusions.

TerraTrace aims to make that process more transparent, explainable and traceable.

The Problem

Environmental researchers frequently work with datasets from multiple monitoring stations and information systems. These datasets may contain inconsistent station names, different measurement units, missing observations, conflicting metadata and varying collection methods.

Identifying whether two records represent the same monitoring location or whether datasets can scientifically be compared is not always straightforward.

Without proper data provenance and validation, researchers risk making decisions based on incomplete or incompatible information.

The Solution

TerraTrace provides a workspace for importing, inspecting, evaluating and reconciling environmental datasets.

Instead of silently combining records, the system uses evidence-based checks to identify potential relationships, highlight inconsistencies and preserve the information needed to understand how data was processed.

Its AI-assisted assessment capability adds another layer of analysis by evaluating existing station candidates and presenting supporting evidence, concerns and missing information for researcher review.

The researcher remains responsible for the final scientific decision.

Key Features

- Dataset Import: Import and inspect environmental CSV datasets.
- Data Integrity: Generate SHA-256 file hashes to support file identification and integrity checks.
- Metadata Inspection: Examine station information, observation counts, dates, parameters and measurement units.
- Station Discovery: Identify potential station relationships using explainable evidence-based matching.
- AI-Assisted Assessment: Use a configured AI model to evaluate candidate station relationships and explain supporting evidence and uncertainties.
- Compatibility Checks: Highlight potential differences and conflicts between datasets.
- Data Reconciliation: Support researcher-reviewed reconciliation without silently approving matches.
- Data Provenance: Maintain records of assessment and processing activity.
- Export: Generate CSV, HTML and JSON outputs for further analysis.

How AI Is Used

TerraTrace integrates an external AI model through an OpenAI-compatible API.

The existing reconciliation engine first identifies potential station candidates using deterministic evidence-based methods. The AI assessment component then receives relevant station metadata and summary statistics to evaluate the candidate relationship.

The AI returns a structured assessment containing:

- Candidate assessment and confidence.
- Supporting evidence.
- Potential conflicts and concerns.
- Missing information.
- An explanation and suggested researcher action.

AI is used to assist interpretation, not to replace scientific judgement. It does not automatically approve station matches or fabricate missing environmental observations.

AI availability: The AI integration is implemented in the application, but live inference currently depends on an externally configured API key, model availability and provider credits. The configured provider account has exhausted its available credits, so live AI assessments may be unavailable until API access is restored. The deterministic reconciliation functionality remains independently usable.

Technology Stack

- Backend: Node.js
- Frontend: HTML, CSS and JavaScript
- Data Processing: JavaScript-based CSV processing and reconciliation
- Mapping: Leaflet
- Data Integrity: SHA-256 hashing
- AI Integration: OpenAI-compatible Chat Completions API
- Persistence: Local JSON-based project storage

Target Users

TerraTrace is intended for:

- Environmental researchers and scientists.
- Freshwater and water-quality researchers.
- Environmental consultants.
- Research institutions and organisations working with environmental datasets.
- Professionals who need to inspect and reconcile information from multiple environmental sources.

Real-World Impact

Reliable environmental information is important for freshwater research, water-resource management and evidence-based environmental decisions.

By making dataset relationships, inconsistencies and processing decisions more visible, TerraTrace aims to reduce avoidable data-handling errors and help researchers better understand the information behind their analyses.

Its initial direction is informed by the South African environmental data landscape, including freshwater monitoring and research contexts.

Development During ForgeHacks

TerraTrace was developed and extended during ForgeHacks December 2026.

The hackathon work focused on turning the environmental data reliability concept into a working application, including dataset inspection, evidence-based station discovery, reconciliation workflows, provenance records, exports and an AI-assisted station assessment integration.

The AI integration extends the original deterministic reconciliation workflow by introducing model-based evaluation of identified station candidates.

Current Limitations

TerraTrace is an early-stage working prototype, not a production-ready environmental data infrastructure platform.

Current limitations include:

- CSV-focused dataset importing.
- No direct live integrations with external environmental data platforms.
- No automated river-network or hydrological topology analysis.
- Station discovery relies on deterministic evidence-based methods.
- AI assessments require an available external API service and sufficient provider credits.
- AI recommendations require researcher review.
- Local JSON persistence is not designed for multi-user production deployment.

These limitations define areas for future development.

Running Locally

Requirements: Node.js 20 or later and npm.

Clone the repository:

git clone https://github.com/kusambuyazi7-jpg/TerraTrace-.git
cd TerraTrace-

Install dependencies:

npm install

Start the application:

npm start

Open the application in your browser:

http://127.0.0.1:3000

AI Configuration

AI functionality requires a compatible API provider and valid credentials.

Create a local ".env" file:

AI_API_KEY=your_api_key
AI_MODEL=gpt-4o-mini
AI_BASE_URL=https://api.openai.com/v1
PORT=3000

Keep API credentials private. Never commit ".env" to the public repository.

Project Track

ForgeHacks December 2026 — AI for Social Good

TerraTrace applies AI to an environmental research challenge: improving the transparency, assessment and reliability of environmental data.

---

TerraTrace — Tracing environmental data, its origins and reliability.
