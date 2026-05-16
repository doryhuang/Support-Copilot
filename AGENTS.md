# Furbo Support Copilot - Agent Instructions

This application is an AI assistant for Furbo customer service representatives.

## Core Purpose
To help CS agents process Zendesk tickets faster by:
1. Summarizing long conversations.
2. Identifying missing technical info (e.g. SN, App version).
3. Generating multi-tone reply drafts in Traditional Chinese.

## Key Technologies
- **React + Vite**: Frontend.
- **Tailwind CSS**: Styling with Furbo brand identity.
- **Gemini 3 Flash**: AI processing (Summarization & Reply Generation).

## Maintenance Notes
- **Gemini Service**: Located in `src/services/geminiService.ts`. Ensure the system instructions include Furbo product knowledge.
- **Branding**: Colors are defined in `src/index.css` under stylized theme variables.
- **Zendesk Integration**: Currently a standalone "Copy & Paste" tool to avoid complex API setup, but can be extended with Zendesk App API if needed.
