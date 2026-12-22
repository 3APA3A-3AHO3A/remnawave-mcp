# What to ask

Ready templates are available in clients that support MCP prompts: **Panel summary**, **Client review**, **Sharing audit**, **Node check**. Elsewhere just type.

Or just ask:

- "How is the panel doing?" — online users, offline nodes, traffic, expiring subscriptions
- "Review client 1234" — subscription, devices, traffic per day and node, recent requests
- "Who seems to share their subscription?"
- "How many active and online users?"
- "Find the client with Telegram ID 123456789, show devices and expiry date"
- "Which nodes are offline?" / "Traffic per node for last week"
- "Run GeoCheck on node NL-1"
- "Who is on node DE-1 right now and from how many IPs?"
- "Top users by device count" / "Torrent report for the last day"
- With several panels: "Compare online users on main and second", "Which panel has the client with Telegram ID 123456789?"

GeoCheck and connection lists run on the node and cost its traffic, so a repeated request for the same node within 30 minutes (connections: 2 minutes) returns the previous result with a note instead of loading the node again.
