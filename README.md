## Profile availability lifecycle

`PATCH /api/profiles/me/availability` updates the authenticated profile's availability. On replica-set or sharded MongoDB deployments, the profile update and cancellation of pending connections run in one MongoDB transaction. Accepted connections are not changed, and Firestore conversations are never deleted.

On standalone MongoDB deployments that reject transactions, the service uses a compensating fallback: it conditionally updates the profile, cancels pending requests one at a time, and tracks successful cancellations. If a later cancellation fails, it restores the requests changed by that operation and restores the prior profile status. If compensation itself fails, the API returns `503` and logs the rollback failure for recovery. Repeating an availability value already in effect performs no writes.

Reactivating a profile only restores its visibility. Previously cancelled requests and conversations are not recreated.