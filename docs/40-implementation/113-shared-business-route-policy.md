# Shared business routes across independent planes

Products may keep separate customer/workforce URLs and mount one business implementation twice. They may also declare selected shared business paths. Authentication, API ownership, RP cookies, credentials and authorization always retain their fixed plane boundaries.

## Trusted routing declaration

Pass the same immutable route policy to the bound/registered App config, product access navigation, shell configuration and gate presentation. For example:

```ts
const routePolicy = parseProductRoutePolicy([{ prefix: '/shared-work', parameter: 'as' }]);
```

A shared route and its descendants require exactly one selector whose value is customer or workforce. Missing, duplicate and unknown selectors classify as neither plane. The selector chooses the intended entry; it never authenticates a person, chooses credentials, or grants access. The server still verifies its own plane session, current central state, product membership and business permissions.

Declarations are host code, never request-derived. They are copied and frozen when constructing the App and navigation. Prefixes are literal normalized local business paths; authentication, API and operations prefixes cannot be reassigned. Unlisted paths retain existing FW classification. Longest matching prefix wins. Encoded separators, nested escapes and foreign origins remain rejected.

Use the complete local destination including query and fragment for navigation/return validation. Server classification includes the query. Keep mounted customer and workforce auth routes independent. No declaration changes cookies, namespace, OIDC registration, token claims or platform operation scope.

## Composition ports

The registered workforce presentation requires workforceResources and workforceHistory in addition to policy. Public exports workforceResourceReport and projectHistoryPage project the existing wire contracts without product copies. Products supply product ID, environment, configured metrics and current scope. No platform endpoint is introduced.

## Validation and delivery

Tests cover strict selectors, reserved/malformed declarations, immutable snapshots, default compatibility, shared deep-link login/cancellation, shell/gate destinations, missing sessions and cross-plane cookie rejection. Run build, source tests and normal repository/PR checks. Actual platform login and product visual acceptance remain separate.

This additive API targets the next minor 2.3.0 cohort with DS 18.1.3. The existing stable preparation workflow validates all four packages at one version; only the App pair needs to be installed by an L2 product. AI packages remain optional. Publication uses the protected upstream release workflow and the human package-release gate; local candidate tests are not publication evidence.
