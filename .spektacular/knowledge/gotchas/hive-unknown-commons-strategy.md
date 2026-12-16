---
tags: [hive, hivectl, relay, strategy, capabilities]
---

# hivectl and the relay disagree on an unknown Commons strategy

Hive's contributor relay reads `HIVE_COMMONS_STRATEGY` and silently treats any value it does not know as `ranked` (`bin/contributor-relay.js`, `normalizeCommonsStrategy`). hivectl does the opposite: `ValidateCommonsStrategy` (`src/pkg/hivectl/profiles.go`) refuses an unknown strategy, so an older hivectl errors on a profiles file a newer one wrote with a new strategy.

So a new strategy (such as share-based work sharing) can look applied while an older relay quietly runs `ranked`. Before relying on any strategy beyond `ranked`, `spread` and `neediest`, check that both hivectl and the running relay advertise it as a capability; never infer it from a successful `hivectl hives strategy` call. Facts from hive v6 (release v6.242.1).
