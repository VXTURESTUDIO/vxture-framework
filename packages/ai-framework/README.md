# AI Framework: controlled content

Prepared as the AI core member of the 1.0.0-rc.0 pair. Public entries:

- `/contracts`: pure schema and run/draft state transitions, no UI imports.
- `/controller`: pure in-memory scope/conversation state and explicit command leases; no network or storage.
- `/react`: DS17-native `AiPanel`, `AiWorkspace` and `AiTaskReference`, requiring the optional React/DS peers.
- `/styles/panel.css`: domain composition using DS tokens; no control overrides.

The product creates one controller per active verified identity and injects it into the same panel content across App-host dock, drawer and page presentations. App and AI never import each other. The product owns transport, storage, authorization, models, tools, policies, attachments and rich-content renderers. Samples are explicit and do not invoke live authority.

`beginSubmission` synchronously locks the intent. Dispatch completion does not settle it: the product supplies a matching receipt to `settleSubmission`. Exceptions become outcome-unknown; restore the original receipt before retrying. Closing/hiding is never cancel. Model completion is never run success. Confirmation is versioned and expiring; UI approval alone grants no permission.

The controller rejects dirty-draft task switches; persist or explicitly discard through product policy before switching. `enterScope` clears private state and enters revalidating; only a product-authorized check may call `setAccess('ready')`. Late leases/history/events are ignored. `dispose` clears memory and notifies subscribers. Framework state is not an authentication boundary.

`AiPanel` uses plain escaped text by default. A product may supply a trusted React renderer, confirmation diff, context controls and composer tools. No model-supplied HTML, hidden upload, automatic send, background tool approval or implicit navigation. Artifact references are opaque callbacks, never download credentials.

`AiWorkspace` is the read-only work surface beside the conversation in an independent assistant workspace. Inject the same controller as `AiPanel`; current task status and artifact references then follow the same authoritative snapshot. The product supplies reviewed artifact content through `artifactContent` and resolves opaque `onArtifact` references through its authorized backend. Revoked access removes the work content. A workspace projection never sends, confirms, cancels or adopts a task on its own. Compose it through the App host's optional `pageWorkspace` slot and DS `WorkbenchLayout` canvas recipe; no App import is added to AI.

AF05 implements server mechanisms; AF06 integrates actual products. No AI server implementation or live product integration is claimed by this package.

`AiPanel.execution` accepts controlled `AiExecutionControls`: the framework supplies the fixed `ask_always`, `ask_high_risk` and `autonomous` menu in canonical order. Hosts select the built-in `modeLocale`, pass `disabledModes`, and supply the skill catalogue, selected options and change handling. Disabled modes stay visible and cannot be submitted. During RC migration the deprecated `modes` property is treated only as a restriction of enabled modes; its copy and ordering are ignored. The host must enforce the same restrictions at the server. The skill picker searches, selects up to eight IDs and clears selection without changing or sending the prompt. Options lock while a run is unresolved. The optional `SubmitCommand.options` is strictly parsed and captured immutably by `beginSubmission(intent, options)` and its journal; reconciliation retains the original options. Old commands without options remain valid.

Options request behavior, never grant authority. The server requires the host's explicit `authorizeOptions` for commands carrying options, rechecks before execution, and exposes the original `Execution.submission` to executors. `needsAiConfirmation(mode, trustedRisk, mandatory)` preserves mandatory confirmation; the product owns trusted risk classification and all execution authorization. The showcase uses deterministic local skills, not production model or tool integration.

Send chat messages and user-selected attachments directly in every mode. Put the confirmation check at the proposed business operation, such as filling a business form, creating a record, saving edits, or approving a workflow. Classify unassessed business risk as high. Show the operation, target and effect before confirming. A server-mandated approval applies in every mode and business permissions are still checked when the operation runs.

`AiPanel.attachments` accepts an `AiAttachmentControls` host upload/removal port, accepted types, limits and labels. The view reuses DS FileTrigger, InputGroup composer and file rows. Files enter the current versioned draft as opaque `AiAttachment` references (id/name/mediaType/bytes); bytes, URLs and credentials never enter command DTOs or the journal. File-only drafts can submit; uploads block sending until resolved. Draft/session restoration preserves references without uploading again. Unknown submission results preserve the original references; only a committed receipt clears them. Scope changes discard late upload results. Host validation and storage availability are required at execution.

`voicePlaceholder` is optional presentation-only content: a microphone icon with aria-disabled and a host-supplied planning hint. It never requests microphone permission or captures audio. Real voice input requires a separate host implementation. `sample` and context badges are informational; neither grants execution authority.
