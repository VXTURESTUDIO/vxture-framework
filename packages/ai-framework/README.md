# AI Framework: controlled content

Private 0.0.0, not released. Public entries:

- `/contracts`: pure schema and run/draft state transitions, no UI imports.
- `/controller`: pure in-memory scope/conversation state and explicit command leases; no network or storage.
- `/react`: DS17-native `AiPanel`, requiring the optional React/DS peers.
- `/styles/panel.css`: domain composition using DS tokens; no control overrides.

The product creates one controller per active verified identity and injects it into the same panel content across App-host dock, drawer and page presentations. App and AI never import each other. The product owns transport, storage, authorization, models, tools, policies, attachments and rich-content renderers. Samples are explicit and do not invoke live authority.

`beginSubmission` synchronously locks the intent. Dispatch completion does not settle it: the product supplies a matching receipt to `settleSubmission`. Exceptions become outcome-unknown; restore the original receipt before retrying. Closing/hiding is never cancel. Model completion is never run success. Confirmation is versioned and expiring; UI approval alone grants no permission.

The controller rejects dirty-draft task switches; persist or explicitly discard through product policy before switching. `enterScope` clears private state and enters revalidating; only a product-authorized check may call `setAccess('ready')`. Late leases/history/events are ignored. `dispose` clears memory and notifies subscribers. Framework state is not an authentication boundary.

`AiPanel` uses plain escaped text by default. A product may supply a trusted React renderer, confirmation diff, context controls and composer tools. No model-supplied HTML, hidden upload, automatic send, background tool approval or implicit navigation. Artifact references are opaque callbacks, never download credentials.

AF05 implements server mechanisms; AF06 integrates actual products. No AI server implementation or live product integration is claimed by this package.
