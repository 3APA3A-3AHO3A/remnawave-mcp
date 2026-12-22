# API token

**Panel → Settings → API tokens → Create.** Grant `read` only:

users, nodes, hosts, hwid, connections, bandwidth-stats, system, subscriptions, subscription-request-history, internal-squads, external-squads, config-profiles, node-plugins (other sections on `read` are optional).

Do not grant `write`, `*`, api-tokens, passkeys, auth or keygen.

> Remnawave scopes are "read/write", not GET/POST. GeoCheck, connection requests and user lookup work with `read` even though they are POST requests.
