# sf-agent-poc
LangChain + LangGraph agents over Salesforce (sales and order process).

## Use cases
Each use case below shows the integration, data flow, inputs and outputs, concepts and learnings.

| # | Use case | Goal | Image |
|---|---|---|---|
| 1 | Natural language to SOQL | Let a rep ask a question about Salesforce in plain English, without knowing SOQL. | [uc1-natural-language-to-soql.png](docs/images/uc1-natural-language-to-soql.png) |
| 2 | Account 360 summary | Give a rep one page of context about an account before a call. | [uc2-account-360.png](docs/images/uc2-account-360.png) |
| 3 | Call notes to CRM update | Turn call notes into CRM updates, with a person deciding before anything is written. | [uc3-notes-to-crm.png](docs/images/uc3-notes-to-crm.png) |
| 4 | Order validation | Check an order against business rules before it moves forward. | [uc4-order-validation.png](docs/images/uc4-order-validation.png) |

## Visual guides
One page per use case: integration, data flow, concepts, learnings and how to test.

- [Architecture overview](docs/images/architecture-overview.png): layers and components shared by all use cases.
- [UC1 Natural language to SOQL](docs/images/uc1-natural-language-to-soql.png): read-only, guarded SOQL.
- [UC2 Account 360](docs/images/uc2-account-360.png): multi-tool agent, Id validation.
- [UC3 Call notes to CRM](docs/images/uc3-notes-to-crm.png): LangGraph, writes only after approval.
- [UC4 Order validation](docs/images/uc4-order-validation.png): rules in Python, LLM only explains.

Text diagrams: [docs/use-cases.md](docs/use-cases.md)

![Architecture overview: layers and components shared by all use cases](docs/images/architecture-overview.png)

## Setup
Setup: python -m venv .venv, install requirements, copy .env.example to .env.
Check: python -m scripts.check_env
Tests: pytest -q
