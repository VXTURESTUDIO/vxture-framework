# Internal development showcase

Private, local-only package. Not published or deployed as a product.

The navigator uses a fixed 32px trigger and an isolated Shadow DOM panel. It never wraps, resizes or adds padding to product content, never locks document scrolling, and never adds a backdrop. Outside clicks continue to the page and do not dismiss the panel. Open state, category and search survive navigation/reload; restoring the open panel never steals page focus. Only explicit controls or Esc close the panel; Alt+Shift+D restores fully hidden tools. Hidden state persists locally.

The same browser implementation mounts in React previews and the local architecture HTML. `scripts/showcase/generate-catalog.mjs` derives the directory from frame-registry and the existing gate definitions, then adds legacy/reference destinations. There is no second hand-maintained scene list. It runs on source dev startup and plan synchronization, without running tests or an application build.

Categories: public entry, gates, product pages, layouts, auxiliary, entry flow, shared references and collapsed legacy samples. The navigator supports plane selection, search, current scene, previous/next and local review status. Review keys include canonical query parameters, keeping gate states separate; feedback is not engineering approval or authorization.

Only localhost development mounts the React entry. Non-development builds resolve the internal package to disabled.tsx. The static overlay is injected only into local preview copies of the architecture HTML, never the canonical document. Public __dev files are generated development artifacts; omit them from product deployment.
