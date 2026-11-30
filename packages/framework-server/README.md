# Product Framework Server

Planned server-only library embedded in each product BFF. Status: private foundation, no public exports.

The product mounts routes and injects its own trusted configuration, credential access and storage ports. This package implements protocol and isolation mechanisms. It is not a standalone BFF service and owns no deployment-wide shared credentials.

No browser entry, container, listening port or automatic platform registration is provided.
