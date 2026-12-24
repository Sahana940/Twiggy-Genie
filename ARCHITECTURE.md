# Architecture
```mermaid
flowchart LR
  Browser -->|SSE| Genie[Genie agent] -->|MCP| Server[/mcp tools/]
  Clients[External MCP clients] --> Server
  Server --> Core[core.py rules] --> DB[(Postgres)]
  Genie --> LLM
  Genie -->|confirmed yes| Core
```
One FastAPI service. Tables: users, restaurants, dishes, carts, confirmations, orders, chats.

## Guardrails
Allergen and diet checks run on add, view and preview. Descriptions never leave the server. Confirmation ids are tied to user and cart, expire in 10 minutes, and work once. Genie's model has no place_order; the server calls it after the user types yes.

## Trade-offs
- External MCP clients are trusted to ask the user before confirm_high_value and place_order.
- `is_open` decides closed restaurants; `open_hours` is not enforced.
- ETA uses straight-line distance (3 min/km) from the city centre unless the profile has coordinates.
- Order status is derived from elapsed time (30 s per stage), so it survives restarts.
- Login replaces the previous token.
