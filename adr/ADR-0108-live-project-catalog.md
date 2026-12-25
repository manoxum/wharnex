# ADR-0108 — Backend-owned live project catalog

Status: Accepted by explicit operator request, 2026-12-25.

## Context

Each window read its recent projects from local storage once, at mount. A
project removed or added in one window stayed wrong in the others until they
were reopened. Removal was local only, and every start sent the local list back
to the backend, so a removed project could return. Deleted folders stayed listed.

## Decision

- `GET /api/projects/history` is the authority for every project list. It leaves
  out projects the operator removed and projects whose folder is gone.
- `DELETE /api/projects/history?project_path=<absolute path>` removes a project
  from the list. It records the path in `harness_forgotten_projects`, because the
  list is also derived from sessions. It never touches the folder, chats,
  sessions or artifacts. `POST` on the same route, sent when a project is
  opened, undoes it.
- `GET /api/projects/history/events` is a live stream (ADR-0076). It sends the
  whole list on connect and after each change. One observer serves all windows,
  runs only while one is connected, reacts at once to API changes and re-reads
  every three seconds for folders deleted outside Wharnex.
- A folder counts as gone only when it is inside the operator's home, the only
  place the containerized backend sees, and the nearest folder that still exists
  is not empty. An empty one may be an unmounted disk, which is not a removal. Nothing is recorded, so a folder that returns
  is listed again.
- Windows keep the list in local storage only as a first paint. A list that
  exists only there is handed to the backend once per browser profile.

## Compatibility

The table is created on start with `IF NOT EXISTS`; older binaries ignore it.
The first start may show projects that had been removed in one window only,
because that removal was never recorded; removing them again is permanent.
