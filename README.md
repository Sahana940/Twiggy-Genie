# Twiggy Genie
## Setup
    python -m venv .venv && source .venv/bin/activate
    pip install -r requirements.txt -r requirements-dev.txt
    cp .env.example .env   # fill in LLM_API_KEY and LLM_MODEL
    uvicorn app.main:app --env-file .env
Tests: `python -m pytest`. Evals (server running): `python evals/run.py`; set PRICE_IN and PRICE_OUT (USD per million tokens) for cost.

## Test token for MCP (`/mcp`, Streamable HTTP)
    curl -X POST URL/api/eval/token -H "Content-Type: application/json" -d '{"diet":"veg","allergens":[],"city":"Pune","budget":500}'
Send it as `Authorization: Bearer <token>`.

## Test logins
TODO: create one on the live site and list it here.

## Feature status
Done: auth, commerce API, MCP tools, chat with visible tool calls and cart, guardrails, eval script.
Partial: replies stream per step, not per token. Not done: preference memory, live tracking push, voice, group orders.

## Eval results
TODO: paste the summary from evals/results.json.

## AI usage log
TODO: the initial code was generated with Claude; record what you checked and changed.


## React frontend setup
See [README_IMPLEMENTATION.md](README_IMPLEMENTATION.md) for the added React frontend and local development commands.
