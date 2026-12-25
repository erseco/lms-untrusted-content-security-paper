# Remote ZIP access by HTTP Range: applicability per host (2026-12-25)

Labels: **[doc]** official documentation, **[obs]** observed today without an account (request given), **[code]** read in the PR head, **[unk]** unknown.

## Conclusions

1. **Google Drive (Drive app and Classroom app): the best candidate, not proven.** Ranges are documented and the browser preflight for `Authorization` + `Range` passes. A real authorized 206 was not tested.
2. **OneDrive: possible today on paper, but do not build on `@microsoft.graph.downloadUrl`.** Microsoft starts removing its embedded authorization on 1 April 2027. The app's current `/content` download also relies on the redirect that changes that day.
3. **eXeViewer: works now for GitHub raw directly, and for GitHub releases, Drive and Dropbox through its own proxy.** Arbitrary URLs vary by server. Its normal mode also saves the whole file, so only embed mode avoids the full download.
4. **Moodle Content Bank: supported by core code, same origin.** Not run on a live site.
5. **Omeka S Playground: no useful gain expected.** The files are served by PHP running inside the browser.
6. **The other seven need nothing.** Their viewers do not decode a ZIP in the browser.

Two limits apply everywhere:

- `readPackage` reads every non-media entry at open; only stored audio/video stays as a lazy `Blob.slice` [code]. Ranges therefore help packages dominated by stored media. The simulation in `results/` agrees.
- A remote range is not a `Blob`. The reader hands Blobs to the opaque iframe, so playing a remote entry means fetching that whole entry in the host page first, or adding a new streaming path.

## Matrix: hosts that decode a ZIP in the browser

| Question | Drive, OAuth (Drive + Classroom apps) | Drive, API key (`/view`) | OneDrive / SharePoint | eXeViewer | Moodle Content Bank | Omeka S Playground |
|---|---|---|---|---|---|---|
| Fetch today | whole Blob, `alt=media` [code] | whole Blob, `alt=media&key=` [code] | whole Blob, `/content` [code] | whole file, direct or by proxy [code] | whole Blob, pluginfile [code] | whole Blob, `originalUrl()` [code] |
| Byte ranges | yes [doc]; authorized 206 [unk] | same endpoint [doc]; 206 with key [unk] | yes, on `downloadUrl` only, may answer 200 [doc] | per source, see below [obs] | yes in core [code]; live [unk] | [unk] |
| Stable offsets | blob files yes, Google Docs exports no ranges [doc]; identity encoding [unk] | same | [unk] beyond the 206 example | GitHub raw 206 even when gzip offered [obs] | `no-transform`, raw file bytes [code]; server config [unk] | [unk] |
| Redirect / Authorization | redirect on success [unk] | no header used [code] | 302 to preauthenticated URL [doc]; browsers drop `Authorization` cross-origin [doc: Fetch] | release and Dropbox redirects block direct reads [obs] | same origin, cookie [code] | same origin [code] |
| CORS: send `Range` | yes, with `authorization` [obs] | yes [obs] | Graph preflight yes [obs]; download host [unk] | raw: only `bytes=a-b`; proxy: any [obs] | not needed | not needed |
| CORS: read `Content-Range` / `Accept-Ranges` / `ETag` | not exposed on the error replies seen [obs]; on 206 [unk] | same | Graph exposes `Content-Range`, `ETag` [obs]; download host [unk] | none of the three, raw or proxy [obs] | all readable (same origin) | all readable if sent |
| Total size beforehand | `size` [doc][code] | `size` [doc][code] | `size` [doc][code] | `HEAD` `Content-Length`: raw, proxied release [obs] | not in page data [code]; `HEAD` [code: core] | not in the fields read [code] |
| Revision id | `headRevisionId`, `md5Checksum`, `version` [doc]; Classroom does not request `headRevisionId` [code] | `md5Checksum`, `version` requested [code] | `cTag` (content), `eTag` (all) [doc][code] | ETag exists, unreadable from JS [obs] | ETag = content hash [code: core] | [unk] |
| Conditional requests | `If-Range` rejected by preflight; `If-Match` passes it [obs]; effect undocumented | same | `if-none-match` on `/content` [doc]; `If-Range` on download host [unk] | raw honours `If-Range` in curl, but browsers cannot send it [obs]; proxy drops it [code] | `If-None-Match` only; `If-Range` ignored [code: core] | [unk] |
| URL expiry | none for the API URL; access token expires | none found | "1 hour" and "within minutes" [doc] | signed release URL expires, `se=` [obs] | session | none seen |
| Limits | 200 units per `alt=media` get; 325,000/min/user; 1,000,000/min/project; 1 TiB/day, not yet enforced [doc] | same project quota | SharePoint: 3,000 requests/5 min/user, 1 unit per download [doc]; whether each range counts [unk] | proxy limits [unk]; app aborts proxy headers after 8 s [code] | none found | none |
| Whole file needed anyway? | View: no. Edit: yes. In-course package download: yes. Share: no [code] | only for package download [code] | Edit and package download: yes [code] | Yes in normal mode (IndexedDB, download). Embed mode: no save [code] | only package download [code] | only package download [code] |

## Matrix: hosts confirmed not to decode a ZIP in the browser

| Host | Delivery [code] | Range on the per-file endpoint | Can the opaque iframe load media natively? |
|---|---|---|---|
| Moodle mod_exelearning | extracted files, `content.php/{grant}/{cmid}/{revision}/...` | yes, through core file serving | Yes. The grant in the path is limited to that activity and revision; no cookie; `ACAO: *` |
| WordPress | extracted files through a content proxy | yes (`AssetResponse`) | Yes. The path holds a content hash, not an account credential |
| Omeka S (normal) | extracted files by hash | yes (`ContentController.php:178`) | Yes, same model, `ACAO: *` |
| Nextcloud | PHP reads one ZIP entry at a time on the server | yes, including `If-Range` | Yes. Grant in the path, `ACAO: *` |
| Liferay | servlet, `/o/exelearning-content/{token}/{path}` | yes (`FileResponses.java:51-107`) | Yes. Signed token in the path, `ACAO: *` |
| Chamilo | manifest plus one fetch per file; media only for the open page | **no**: `content.php` always sends the full entry | **No.** It also requires the session user, so the host page fetches and passes Blobs |
| Procomun | extracted files, stable or signed preview URL | no explicit range code (`Bun.file` response); runtime [unk] | Yes. Public hash, or a signed token valid for 2 hours; `ACAO: *` |



## Notes per provider

### Google Drive
- Code: OAuth `src/drive/drive-api.ts:135-155`; public `:634-648`; metadata fields `:112` and `:619`; the editor turns the Blob into a buffer at `src/pages/open-editor.ts:109`; scopes `drive.file`, `drive.install` in `src/config.ts`.
- Docs: "You can specify the portion of the file you want to download by using a byte range with the Range header"; "Partial downloads are not supported while exporting Google Workspace documents." https://developers.google.com/workspace/drive/api/guides/manage-downloads
- Fields: "The MD5 checksum for the content of the file"; "The ID of the file's head revision." https://developers.google.com/workspace/drive/api/reference/rest/v3/files
- Fixed revision: `revisions.get` works, but only for revisions marked "Keep Forever" (same download guide). That changes the user's file history, so it is not a free pin.
- Quotas: https://developers.google.com/workspace/drive/api/guides/limits . At 200 units, the per-user limit is about 1,625 range requests a minute.
- Observed: `OPTIONS www.googleapis.com/drive/v3/files/x?alt=media` with `authorization,range` gives 200 and allows both; with `if-range`, 403. Chromium, Firefox and WebKit sent `Range` plus a dummy bearer and could read the 401.
- Without `If-Range`, changes must be caught by comparing metadata before and after. This narrows the race but does not remove it. `Content-Range` is not essential: `size`, status 206 and `Content-Length` give enough to check a reply.

### Google Classroom app
- The browser downloads straight from Drive (`apps/web/src/drive/drive-api.ts:37-49`), called by the student, teacher, discovery and standalone pages.
- The worker only stores the Drive file id and resource key and handles auth, attempts and grades. It never carries package bytes (`apps/worker/src/routes/attachments.ts:15-46`).
- It has no editor, so previews do not need the full file. Whether a student's `drive.file` token can read the teacher's file is a separate live question.

### OneDrive / SharePoint
- Code: `/content` with a bearer, `src/onedrive/onedrive-api.ts:140-150`; `downloadUrl` is typed (`:56`) but not in the default `$select` (`:97-109`). Editor buffer: `src/pages/open-editor.ts:147`.
- Docs: "You must append the Range header to the actual @microsoft.graph.downloadUrl URL and not to the request for /content"; "If the range can't be generated the Range header may be ignored and an HTTP 200 response would be returned". https://learn.microsoft.com/en-us/graph/api/driveitem-get-content
- The same page says JavaScript apps "can't use the /content API" because of the 302. The current Fetch standard does follow such a redirect and drops `Authorization`, so the app may well work; I could not confirm it live.
- `cTag`: "An eTag for the content of the item. This eTag isn't changed if only the metadata is changed." https://learn.microsoft.com/en-us/graph/api/resources/driveitem
- Retirement (8 October 2026): from 1 April 2027 "Affected APIs stop returning 302 redirects to pre-authenticated URLs". `downloadUrl` in a response body will need a SharePoint token, or a Graph token if the tenant opts in. https://devblogs.microsoft.com/microsoft365dev/pre-authenticated-tempauth-urls-are-retiring-move-to-microsoft-entra-id-tokens-before-april-1-2027/ . The post does not mention CORS or ranges, nor say whether personal OneDrive differs.
- `contentStream` avoids the redirect; a comment by the author says ranges work, but the 2024 post presents it as beta. https://devblogs.microsoft.com/microsoft365dev/direct-streaming-of-sharepoint-driveitem-content-in-microsoft-graph-now-available
- Limits: https://learn.microsoft.com/en-us/sharepoint/dev/general-development/how-to-avoid-getting-throttled-or-blocked-in-sharepoint-online

### eXeViewer: every remote source
Routing is in `js/app.js:460-513` (URL conversion), `:640-649` (proxies), `:707-900` (download). It accepts any `http(s)` URL that `fetch` can read; everything is collected into one Blob.

| Source | Route in the app | Range result today [obs] |
|---|---|---|
| GitHub raw / `blob` links | direct, then proxies | **Direct 206 in all three browsers.** Suffix ranges and `If-Range` fail because `OPTIONS` answers 403 |
| GitHub release assets | direct, then proxies | Direct fails in all three (no CORS on the redirect or asset). **Proxy 206**, and `HEAD` gives the size |
| GitHub `codeload` archives | direct, then proxies | Range ignored: 200 with the full file |
| Google Drive share links | own proxy, then optional Apps Script | **Proxy 206** (curl). Direct is refused: 403 when `Sec-Fetch-Site: cross-site` is present. Apps Script returns the whole file as base64 JSON, so no ranges |
| Dropbox share links | direct, then proxies | Direct fails in browsers. **Proxy 206** (curl) |
| Nextcloud / ownCloud `/s/{token}` | direct, then proxies | [unk]; the proxy forwards `Range`, the server decides |
| Any other URL | direct, then corsproxy.io, allorigins, cors.eu.org | [unk] per server; third-party proxies not probed |

- Proxy: `github-proxy.exelearning.dev` forwards `Range` (`docs/github-proxy-worker.js:1026-1029`) but not `If-Range`, and exposes only `Content-Disposition`, `Content-Type`, `Content-Length` (`:635-640`). Exposing `Content-Range` and `ETag` and forwarding `If-Range` would be a small change, but its canonical source is in moodle-playground.
- A single `bytes=a-b` range needs no preflight: MDN, "it can be used in cross-origin requests without triggering a preflight request". https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Range . Browsers also add `Accept-Encoding: identity` when `Range` is set. https://fetch.spec.whatwg.org/
- Full file: normal mode saves it to IndexedDB (`js/app.js:947-950`) and offers it for download (`:1385`).

### Moodle Content Bank
- `reader/view.js:40-45` fetches the package from the core `contentbank` file area (`classes/local/packager.php:184-192`).
- Core on `main` (`public/lib/filelib.php:2175-2290`, https://github.com/moodle/moodle/blob/main/public/lib/filelib.php) sends `Accept-Ranges: bytes`, a content-hash ETag and 206, unless `$CFG->disablebyteserving` is set or X-Sendfile hands the job to the web server. I did not check older supported branches.
- Extracted files also exist per file, but `lib.php:48` calls `require_login()`. The opaque iframe should not carry the session cookie, so native playback would need a grant like the one in mod_exelearning.

### Omeka S Playground
- `asset/js/playground-reader.js:14-51`; the renderer turns this path on only when `EXELEARNING_PLAYGROUND` is set (`ExeLearningRenderer.php:79-86`).
- Its service worker mentions ranges only for cached downloads (`omeka-s-playground/sw.js:411-415`). Whether PHP-served originals answer 206 was not tested.

### Native remote media
No other per-file route was found for Drive, OneDrive or eXeViewer: their endpoints address the whole ZIP, not an entry. A media element cannot add an `Authorization` header, and an API key or preauthenticated URL inside the iframe would be visible to package scripts. Bytes for these hosts should keep going through the host page.

## What needs a live account or site

1. **Drive, OAuth and API key:** a real `Range` GET returns 206 in the three browsers; which headers it exposes; whether it redirects; whether `If-Match` does anything; what happens when the file is replaced mid-read; behaviour with resource keys, shared drives and files flagged as abusive.
2. **Classroom:** a student token reading the teacher's file.
3. **OneDrive personal and SharePoint separately:** `/content` in the browser today; `Range` on `downloadUrl` (CORS, 206 or 200, exposed headers, real lifetime); the same with the tenant's new Graph URL setting enabled; whether each range is throttled as one request.
4. **Moodle:** 206 for the package on a real site, with and without X-Sendfile, and on older branches.
5. **Omeka S Playground:** whether the original file answers 206.
6. **Nextcloud / ownCloud shares in eXeViewer:** direct CORS and ranges, and through the proxy.
7. **Procomun:** whether Bun answers 206 for these media responses. Chamilo's missing range support is read from code, not run.

## Method

- The code was read at the pull request heads of 25 December 2026.
- Probes used curl and Playwright (Chromium 160, Firefox 162, WebKit 27.2) against public files, without credentials.
