---
name: Pretix event access
description: Event-level API access and event-specific item identifiers for Pretix.
---

Pretix API keys can have access to an event's metadata without having permission to read its items or use its exhibitor and voucher endpoints. When adding a conference year, verify the app key can access the new event and its required resources. Ticket item IDs are event-specific; discover them from the selected event instead of carrying IDs forward from a prior year.

**Why:** The new public event was reachable, but the existing key could not access it through the API, and the app had fixed item IDs from the prior year's event.

**How to apply:** When switching event slugs, test API access for event metadata, items, exhibitors, and vouchers; keep item resolution scoped to the selected event.
