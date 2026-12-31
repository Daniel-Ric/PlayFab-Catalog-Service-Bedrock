# Changelog

## 19.1.1 (2026-12-31)

### Dependencies

| Package | Previous | Updated |
| --- | --- | --- |
| `axios` | `1.22.0` | `1.23.0` |
| `express-openapi-validator` | `5.8.1` | `5.9.1` |
| `inquirer` | `16.0.1` | `16.0.3` |
| `lru-cache` | `11.6.3` | `11.6.8` |

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v19.1.0...v19.1.1) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.1.1/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.1.1/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 19.1.0 (2026-12-30)

### Fixes

- Preserve subscription dates in indexed offers (catalog)
- Reject invalid search pages and repeated cursors (catalog)
- Prevent error caching and forward retry delays (api)
- Validate scan fragments and retain verified snapshots (catalog)

### Performance

- Avoid rebuilding snapshots for empty incremental scans (catalog)
- Reuse unchanged offers across snapshot generations (catalog)
- Reuse sorted offers and cached snapshot statistics (catalog)
- Move index processing to a dedicated worker (catalog)

### Build and maintenance

- Potential fix for code scanning alert no. 93: Incomplete string escaping or encoding

### API changes

| Method | Endpoint | Change |
| --- | --- | --- |
| `GET` | `/marketplace/browse` | Response schema changed |
| `GET` | `/marketplace/home` | Response schema changed |
| `GET` | `/marketplace/index-stats` | Response schema changed |
| `GET` | `/marketplace/coverage` | Response schema changed |

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v19.0.2...v19.1.0) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.1.0/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.1.0/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 19.0.2 (2026-12-23)

### Documentation

- Generate task guides and linked API and schema references (wiki)

### Build and maintenance

- Check generated links and preserve custom pages during sync (wiki)

### Dependencies

| Package | Previous | Updated |
| --- | --- | --- |
| `express-openapi-validator` | `5.6.2` | `5.8.1` |
| `inquirer` | `15.0.0` | `16.0.1` |
| `js-yaml` | `5.6.0` | `5.6.1` |
| `lru-cache` | `11.6.0` | `11.6.3` |

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v19.0.1...v19.0.2) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.0.2/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.0.2/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 19.0.1 (2026-12-18)

### Build and maintenance

- Update production dependencies

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v19.0.0...v19.0.1) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.0.1/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.0.1/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 19.0.0 (2026-12-18)

### Breaking changes

- Unify pack classification across search and browse (catalog) — Content kind filters and pack sorting now use classified pack types. Update integrations that rely on tag-only matching or previous result ordering.
- Prioritize display prices in catalog filters and sorting (pricing) — Price filters, sorting and facets now prioritize display prices and enforce explicit currency matching. Review price-dependent queries and restart affected pagination.
- Preserve image roles and correct artwork selection (media) — Image.Type now accepts additional catalog image roles. Update clients to handle arbitrary image types beyond Thumbnail and Screenshot.
- Declare bearer authentication for the Minecraft token endpoint (api) — The OpenAPI contract now requires bearer authentication for /marketplace/mc-token. Configure generated clients to send the API bearer token.

### Fixes

- Preserve nested skin counts in indexed offers (catalog)
- Register the authenticated creator pages route (marketplace)
- Honor fresh requests and accept detail expansions (marketplace)
- Resolve store prices and exclude inactive discounts (marketplace)
- Calculate rating distributions from actual star counts (stats)
- Prevent false subscription updates after image normalization (watcher)

### Documentation

- Document index routes and complete Postman coverage (catalog)

### API changes

| Method | Endpoint | Change |
| --- | --- | --- |
| `GET` | `/marketplace/browse` | Changed optional query:scope, Added optional query:archived, Added optional query:packType, Added optional query:contentTypes, Added optional query:creatorId, Added optional query:tag, Added optional query:tagsAll, Added optional query:platform, Added optional query:free, Added optional query:purchasable, Added optional query:minPrice, Added optional query:maxPrice, Added optional query:minRating, Added optional query:maxRating, Added optional query:minRatingCount, Added optional query:startDateFrom, Added optional query:startDateTo, Added optional query:creationDateFrom, Added optional query:creationDateTo, Added optional query:lastModifiedDateFrom, Added optional query:lastModifiedDateTo, Added optional query:sort, Added optional query:dir |
| `GET` | `/marketplace/home` | Added optional query:creator, Response schema changed |
| `GET` | `/marketplace/resolve/friendly/{alias}/{friendlyId}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/resolve/{alias}/{itemId}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/all/{alias}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/availability/{alias}/{itemId}` | Response schema changed |
| `GET` | `/marketplace/compare/{creatorName}` | Response schema changed |
| `GET` | `/marketplace/creator-pages/{alias}` | Response schema changed |
| `GET` | `/marketplace/details/{alias}/{itemId}` | **Breaking** · Added optional query:expand, Response schema changed |
| `GET` | `/marketplace/free/{alias}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/friendly/{alias}/{friendlyId}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/latest/{alias}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/mc-token` | **Breaking** · Authentication changed |
| `GET` | `/marketplace/popular/{alias}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/recommendations/{itemId}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/sales` | Response schema changed |
| `GET` | `/marketplace/sales/{alias}` | Response schema changed |
| `GET` | `/marketplace/search/{alias}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/{creatorName}/stats` | Response schema changed |
| `GET` | `/marketplace/marketplace-pass/{alias}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/realms-plus/{alias}` | **Breaking** · Response schema changed |
| `GET` | `/marketplace/tag/{alias}/{tag}` | **Breaking** · Response schema changed |

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v18.0.3...v19.0.0) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.0.0/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v19.0.0/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 18.0.3 (2026-12-18)

### Dependencies

| Package | Previous | Updated |
| --- | --- | --- |
| `express-rate-limit` | `8.7.5` | `8.7.6` |
| `helmet` | `8.3.0` | `9.0.0` |
| `inquirer` | `14.3.2` | `15.0.0` |
| `js-yaml` | `4.3.2` | `5.6.0` |
| `lru-cache` | `11.5.4` | `11.6.0` |

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v18.0.2...v18.0.3) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v18.0.3/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v18.0.3/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 18.0.2 (2026-12-12)

### Security

- Validate featured layouts before publishing events (watcher)
- Require featured items in the validated layout page (watcher)

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v18.0.1...v18.0.2) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v18.0.2/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v18.0.2/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 18.0.1 (2026-12-12)

### Security

- Replace yamljs to remove vulnerable glob dependency (deps)
- Validate journal events and reject oversized records (sse)

### Dependencies

| Package | Previous | Updated |
| --- | --- | --- |
| `js-yaml` | `—` | `4.3.2` |
| `yamljs` | `0.3.0` | `—` |

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v18.0.0...v18.0.1) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v18.0.1/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v18.0.1/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 18.0.0 (2026-12-12)

### Breaking changes

- Install stable or preview releases interactively (version) — Tag lookups and automatic tag fallback now exclude prereleases by default. Clients that track preview tags must pass includePrerelease=true to GET /version.

### Performance

- Stream state records to atomic JSON files (watcher)
- Release retained catalog index after expiry (catalog)

### Improvements

- Simplify development comparison refresh handling (catalog)

### Documentation

- Document development and staging offer comparisons (catalog)
- Document offer availability and unavailable item IDs (sales)

### Build and maintenance

- Number previews per semantic version and detect incompatible API changes
- Show the version alone in GitHub release titles

### API changes

| Method | Endpoint | Change |
| --- | --- | --- |
| `GET` | `/marketplace/sales` | Response schema changed |
| `GET` | `/marketplace/sales/{alias}` | Response schema changed |
| `GET` | `/marketplace/dev-comparison` | Compare development and staging marketplace offers against production |

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v17.9.8...v18.0.0) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v18.0.0/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v18.0.0/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 17.9.8 (2026-12-12)

### Documentation

- Explain preview testing and stable promotion

### Build and maintenance

- Publish grouped release notes for preview and stable channels

### Dependencies

| Package | Previous | Updated |
| --- | --- | --- |
| `axios` | `1.21.1` | `1.22.0` |
| `inquirer` | `14.3.1` | `14.3.2` |
| `undici` | `8.14.0` | `8.14.1` |

[Full changelog](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/compare/v17.9.7...v17.9.8) · [API documentation](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v17.9.8/readme.md) · [Postman collection](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/blob/v17.9.8/PlayFab%20Service%20-%20VMC.postman_collection.json)

## 17.9.7 (2026-12-05)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Stabilize watcher tests (6a7f582)
- Impact: Test coverage with a small change footprint across test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Tests: 2 files: test/notificationReliability.test.js, test/subscriptionWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +26 / -19
## 17.9.2 (2026-11-24)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix pagination for visible catalog items (6675a53)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/marketplaceService.js
- Shared utilities: 2 files: src/utils/playfab.js, src/utils/visibleCatalogPage.js

### Release Metrics

- Version bump: patch
- Files changed: 3
- Line changes: +48 / -36

## 17.9.3 (2026-11-24)

### Summary

- Change type: Repository update
- Main change: PlayFab - Handle unavailable items in active sales (0357486)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 2 files: src/services/marketplaceService.js, src/services/salesWatcher.js
- Shared utilities: 2 files: src/utils/availableCatalogItems.js, src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 4
- Line changes: +33 / -4

## 17.9.4 (2026-11-24)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix backpressure in streamed catalog responses (a5a0990)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/middleware/etag.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +23 / -5

## 17.9.5 (2026-11-24)

### Summary

- Change type: Repository update
- Main change: PlayFab - Extend timeout for full popular catalog scans (6ce1b27)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/catalogBridgeService.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +1 / -1

## 17.9.6 (2026-11-24)

### Summary

- Change type: Repository update
- Main change: PlayFab - Unmount creator pages endpoint (ab9f228)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/index.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +0 / -2
## 17.9.0 (2026-11-12)

### Summary

- Change type: Documentation
- Main change: PlayFab - Add enriched featured servers and optimized server details (44c9d4f)
- Impact: Documentation with a medium change footprint across repository files, application logic.
- Bump reason: medium change footprint (8 files, 606 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/featuredServersController.js
- API routes: 1 file: src/routes/marketplace/featured-servers.js
- OpenAPI documentation: 2 files: src/docs/paths/marketplace.featured-servers.yaml, src/docs/schemas/FeaturedServer.yml
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Service layer: 2 files: src/services/featuredServersService.js, src/services/serverScreenService.js

### Release Metrics

- Version bump: minor
- Files changed: 8
- Line changes: +577 / -29

## 17.9.1 (2026-11-12)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (5711a19)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +38 / -0
## 17.8.1 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix missing featured items by setting hardware memory tier (e3d8940)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredServersService.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +1 / -0

## 17.8.2 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (337a7d7)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +25 / -0
## 17.8.0 (2026-11-10)

### Summary

- Change type: Documentation
- Main change: PlayFab - Add creator pages endpoint (5a1cdcd)
- Impact: Documentation with a medium change footprint across repository files, application logic.
- Bump reason: medium change footprint (8 files, 419 total line changes)

### Changed Areas

- API controllers: 2 files: src/controllers/healthController.js, src/controllers/marketplace/creatorPagesController.js
- API routes: 1 file: src/routes/marketplace/creator-pages.js
- Application source: 1 file: src/index.js
- OpenAPI documentation: 1 file: src/docs/paths/marketplace.creator-pages.yaml
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 8
- Line changes: +419 / -0
## 17.7.0 (2026-11-10)

### Summary

- Change type: Documentation
- Main change: PlayFab - Add grouped Dressing Room categories (d91d4dc)
- Impact: Documentation with a medium change footprint across repository files, application logic.
- Bump reason: medium change footprint (6 files, 88 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/featuredPersonaController.js
- API routes: 1 file: src/routes/marketplace/featured-persona.js
- OpenAPI documentation: 2 files: src/docs/paths/marketplace.featured-persona.yaml, src/docs/schemas/FeaturedPersona.yml
- README: 1 file: readme.md
- Service layer: 1 file: src/services/featuredPersonaService.js

### Release Metrics

- Version bump: minor
- Files changed: 6
- Line changes: +78 / -10

## 17.7.1 (2026-11-10)

### Summary

- Change type: Documentation
- Main change: PlayFab - Fix catalog OpenAPI response descriptions (b0fd482)
- Impact: Documentation with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- OpenAPI documentation: 1 file: src/docs/paths/catalog-index.yaml

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +2 / -2
## 17.4.0 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Reuse catalog scans and deduplicate detail requests (8c29e85)
- Impact: Repository update with a medium change footprint across application logic.
- Bump reason: medium change footprint (4 files, 240 total line changes)

### Changed Areas

- Runtime configuration: 1 file: src/config/cache.js
- Service layer: 2 files: src/services/advancedSearchService.js, src/services/marketplaceService.js
- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: minor
- Files changed: 4
- Line changes: +169 / -71

## 17.4.1 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Preserve ETags for streamed catalog responses (678bb07)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/middleware/etag.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +25 / -2

## 17.5.0 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Persist large watcher states in background (666594f)
- Impact: Repository update with a medium change footprint across application logic.
- Bump reason: medium change footprint (7 files, 154 total line changes)

### Changed Areas

- Service layer: 5 files: src/services/catalogIndexStore.js, src/services/contentUpdateWatcher.js, plus 3 more
- Shared utilities: 2 files: src/utils/storage.js, src/utils/storageWorker.js

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +121 / -33

## 17.5.1 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Pipeline watcher searches and item details (0696aaf)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/itemWatcher.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +94 / -41

## 17.6.0 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Append SSE events with background compaction (94a5ca6)
- Impact: Repository update with a medium change footprint across application logic.
- Bump reason: medium change footprint (3 files, 182 total line changes)

### Changed Areas

- Service layer: 2 files: src/services/eventJournal.js, src/services/eventJournalWorker.js
- Shared utilities: 1 file: src/utils/journalRecords.js

### Release Metrics

- Version bump: minor
- Files changed: 3
- Line changes: +176 / -6

## 17.6.1 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Document watcher pipelines and journal persistence (149d8ac)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- README: 1 file: readme.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +3 / -1

## 17.6.2 (2026-11-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Configure concise commit messages (91324f2)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Repository files: 1 file: .idea/vcs.xml

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +4 / -0
## 17.3.7 (2026-11-09)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix client version discovery (09271f2)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredServersService.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +8 / -3
## 17.3.4 (2026-11-08)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix upstream retry hints (2220fe9)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Shared utilities: 2 files: src/utils/playfab.js, src/utils/retryAfter.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +24 / -11

## 17.3.5 (2026-11-08)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Coordinate upstream budgets and cooldowns (b8ae51b)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 2 files: src/services/playfabUpstreamGuard.js, src/services/sharedUpstreamBudget.js
- Tests: 1 file: test/playfabUpstreamGuard.test.js

### Release Metrics

- Version bump: patch
- Files changed: 3
- Line changes: +53 / -10

## 17.3.6 (2026-11-08)

### Summary

- Change type: Repository update
- Main change: PlayFab - Document shared upstream budgets (3241c12)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- README: 1 file: readme.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +2 / -1
## 17.3.3 (2026-11-08)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix rate limiting and pagination (e5d4532)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/index.js
- Service layer: 1 file: src/services/marketplaceService.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +23 / -24
## 17.3.2 (2026-10-28)

### Summary

- Change type: Repository update
- Main change: PlayFab - FIx vulnerable packets (02ebdbd)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +13 / -13
## 17.3.1 (2026-10-16)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add persistent state handling to sales watcher (e57b7d6)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/salesWatcher.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +31 / -14
## 17.3.0 (2026-10-13)

### Summary

- Change type: Repository update
- Main change: PlayFab - Refactor content watcher for improved state handling (84fc8b6)
- Impact: Repository update with a medium change footprint across application logic.
- Bump reason: medium change footprint (2 files, 643 total line changes)

### Changed Areas

- Service layer: 2 files: src/services/contentBinaryEvidence.js, src/services/contentUpdateWatcher.js

### Release Metrics

- Version bump: minor
- Files changed: 2
- Line changes: +582 / -61
## 17.2.1 (2026-10-08)

### Summary

- Change type: Bug fix
- Main change: update proxy-addr to patched 2.0.8 (#81) (bcf916c)
- Impact: Bug fix with a small change footprint across project dependencies, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package-lock.json
- Tests: 1 file: test/proxyTrust.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +44 / -3
## 17.2.0 (2026-10-06)

### Summary

- Change type: Documentation
- Main change: PlayFab - Add creator image support (660de15)
- Impact: Documentation with a medium change footprint across repository files, application logic.
- Bump reason: medium change footprint (7 files, 101 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/creatorsController.js
- OpenAPI documentation: 3 files: src/docs/openapi-base.yaml, src/docs/paths/creators.yml, plus 1 more
- README: 1 file: readme.md
- Repository files: 1 file: .env.example
- Service layer: 1 file: src/services/creatorRegistryService.js

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +94 / -7
## 17.1.3 (2026-10-01)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix vulnerable dependencies (4384019)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +13 / -41
## 17.1.0 (2026-10-01)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add persona piece type filters (9da7166)
- Impact: Test coverage with a medium change footprint across application logic, test coverage.
- Bump reason: medium change footprint (8 files, 96 total line changes)

### Changed Areas

- API routes: 1 file: src/routes/marketplace/search-advanced.js
- OpenAPI documentation: 3 files: src/docs/openapi-base.yaml, src/docs/paths/catalog-index.yaml, plus 1 more
- Service layer: 2 files: src/services/advancedSearchService.js, src/services/catalogOfferIndex.js
- Tests: 2 files: test/advancedCursorCoverage.test.js, test/catalogIndex.test.js

### Release Metrics

- Version bump: minor
- Files changed: 8
- Line changes: +95 / -1

## 17.1.1 (2026-10-01)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Preserve known item translations (0c23da6)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/itemWatcher.js
- Tests: 1 file: test/notificationReliability.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +55 / -2

## 17.1.2 (2026-10-01)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Extend bridge timeouts and diagnostics (ae4f260)
- Impact: Test coverage with a small change footprint across repository files, application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/catalogBridge.js
- Service layer: 1 file: src/services/catalogBridgeService.js
- Tests: 1 file: test/catalogBridge.test.js

### Release Metrics

- Version bump: patch
- Files changed: 4
- Line changes: +111 / -6
## 17.0.0 (2026-09-20)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Improve catalog indexing and clean repository (ae1ecd8)
- Impact: Test coverage with a large change footprint across repository files, CI and workflow automation, application logic.
- Bump reason: large change footprint (34 files, 1096 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/salesController.js
- API routes: 1 file: src/routes/marketplace/catalog-index.js
- Application source: 5 files: src/index.js, src/middleware/pagination.js, plus 3 more
- GitHub automation scripts: 1 file: .github/scripts/generate-wiki.js
- OpenAPI documentation: 5 files: src/docs/paths/catalog-index.yaml, src/docs/schemas/AdvancedSearchResponse.yaml, plus 3 more
- Repository files: 2 files: .env.example, .gitignore
- Other areas: 4 additional groups.

### Release Metrics

- Version bump: major
- Files changed: 34
- Line changes: +1060 / -36
## 16.6.0 (2026-09-11)

### Summary

- Change type: Documentation
- Main change: PlayFab - Persist and replay missed SSE notifications (a524517)
- Impact: Documentation with a medium change footprint across repository files, application logic.
- Bump reason: medium change footprint (6 files, 92 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/eventsController.js
- OpenAPI documentation: 1 file: src/docs/paths/events.stream.yaml
- Repository files: 2 files: .dockerignore, .gitignore
- Service layer: 2 files: src/services/eventJournal.js, src/services/sseHub.js

### Release Metrics

- Version bump: minor
- Files changed: 6
- Line changes: +83 / -9

## 16.7.0 (2026-09-11)

### Summary

- Change type: Repository update
- Main change: PlayFab - Restore watcher recovery and reliable state updates (161061e)
- Impact: Repository update with a medium change footprint across application logic.
- Bump reason: medium change footprint (8 files, 222 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js
- Service layer: 4 files: src/services/contentUpdateWatcher.js, src/services/featuredContentWatcher.js, plus 2 more
- Shared utilities: 3 files: src/utils/projectors.js, src/utils/watcherCursor.js, plus 1 more

### Release Metrics

- Version bump: minor
- Files changed: 8
- Line changes: +157 / -65

## 16.8.0 (2026-09-11)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Configure notification watchers and cover recovery regressions (f215a5c)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (3 files, 245 total line changes)

### Changed Areas

- Application source: 1 file: src/scripts/setup.js
- Repository files: 1 file: .env.example
- Tests: 1 file: test/notificationReliability.test.js

### Release Metrics

- Version bump: minor
- Files changed: 3
- Line changes: +242 / -3
## 16.4.2 (2026-09-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Save local watcher changes (5630bec)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 4 files: src/services/contentUpdateWatcher.js, src/services/itemWatcher.js, plus 2 more

### Release Metrics

- Version bump: patch
- Files changed: 4
- Line changes: +98 / -60

## 16.4.3 (2026-09-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Retry transient catalog bridge failures and improve error diagnostics (8eccb77)
- Impact: Repository update with a small change footprint across repository files, application logic.
- Bump reason: patch-level repository update

### Changed Areas

- README: 1 file: readme.md
- Service layer: 1 file: src/services/catalogBridgeService.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +36 / -8

## 16.5.0 (2026-09-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Merge watcher changes and catalog bridge fixes (7dcfb79)
- Impact: Repository update with a medium change footprint across repository files, application logic.
- Bump reason: medium change footprint (6 files, 202 total line changes)

### Changed Areas

- README: 1 file: readme.md
- Service layer: 5 files: src/services/catalogBridgeService.js, src/services/contentUpdateWatcher.js, plus 3 more

### Release Metrics

- Version bump: minor
- Files changed: 6
- Line changes: +134 / -68

## 16.5.1 (2026-09-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Merge remote release changelog (85829e1)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +19 / -0
## 16.4.1 (2026-09-09)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix Dependabot security vulnerabilities (c4bf03f)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package-lock.json

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +6 / -6
## 12.10.0 (2026-09-04)

### Summary

- Change type: Feature
- Main change: prefer v2 item access (dbb9b32)
- Impact: Feature with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: feature commit marker

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/detailsController.js
- API routes: 2 files: src/routes/marketplace/details.js, src/routes/marketplace/search.js
- Application source: 1 file: src/middleware/pagination.js
- OpenAPI documentation: 2 files: src/docs/paths/marketplace.details.yaml, src/docs/schemas/MarketplaceSearchNative.yaml
- README: 1 file: readme.md
- Service layer: 2 files: src/services/marketplaceSearchService.js, src/services/marketplaceService.js
- Other areas: 2 additional groups.

### Release Metrics

- Version bump: minor
- Files changed: 12
- Line changes: +78 / -15

## 12.11.0 (2026-09-04)

### Summary

- Change type: Feature
- Main change: add availability matrix (27035a1)
- Impact: Feature with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: feature commit marker

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/availabilityController.js
- API routes: 1 file: src/routes/marketplace/availability.js
- Application source: 1 file: src/index.js
- OpenAPI documentation: 1 file: src/docs/paths/marketplace.availability.yaml
- README: 1 file: readme.md
- Service layer: 1 file: src/services/availabilityService.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +365 / -0

## 12.12.0 (2026-09-04)

### Summary

- Change type: Feature
- Main change: guard upstream traffic (e94d9d9)
- Impact: Feature with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: feature commit marker

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js
- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/cache.js
- Service layer: 5 files: src/services/itemWatcher.js, src/services/playfabUpstreamGuard.js, plus 3 more
- Shared utilities: 1 file: src/utils/playfab.js
- Tests: 2 files: test/cacheMetrics.test.js, test/playfabUpstreamGuard.test.js

### Release Metrics

- Version bump: minor
- Files changed: 11
- Line changes: +325 / -41

## 13.0.0 (2026-09-04)

### Summary

- Change type: Bug fix
- Main change: harden catalog data boundaries (f05b5bf)
- Impact: Bug fix with a large change footprint across repository files, application logic, test coverage.
- Bump reason: large change footprint (33 files, 1202 total line changes)

### Changed Areas

- API controllers: 2 files: src/controllers/marketplace/playerSearchController.js, src/controllers/sessionController.js
- API routes: 1 file: src/routes/marketplace/player-search.js
- Application source: 2 files: src/index.js, src/scripts/setup.js
- OpenAPI documentation: 4 files: src/docs/openapi-base.yaml, src/docs/paths/marketplace.player-search.yaml, plus 2 more
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Other areas: 5 additional groups.

### Release Metrics

- Version bump: major
- Files changed: 33
- Line changes: +482 / -720

## 13.1.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: catalog v2 (40f331c)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (12 files, 93 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/detailsController.js
- API routes: 2 files: src/routes/marketplace/details.js, src/routes/marketplace/search.js
- Application source: 1 file: src/middleware/pagination.js
- OpenAPI documentation: 2 files: src/docs/paths/marketplace.details.yaml, src/docs/schemas/MarketplaceSearchNative.yaml
- README: 1 file: readme.md
- Service layer: 2 files: src/services/marketplaceSearchService.js, src/services/marketplaceService.js
- Other areas: 2 additional groups.

### Release Metrics

- Version bump: minor
- Files changed: 12
- Line changes: +78 / -15

## 13.2.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: availability matrix (6c61078)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (7 files, 365 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/availabilityController.js
- API routes: 1 file: src/routes/marketplace/availability.js
- Application source: 1 file: src/index.js
- OpenAPI documentation: 1 file: src/docs/paths/marketplace.availability.yaml
- README: 1 file: readme.md
- Service layer: 1 file: src/services/availabilityService.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +365 / -0

## 13.3.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: upstream guard (0119373)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (11 files, 370 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js
- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/cache.js
- Service layer: 5 files: src/services/itemWatcher.js, src/services/playfabUpstreamGuard.js, plus 3 more
- Shared utilities: 1 file: src/utils/playfab.js
- Tests: 2 files: test/cacheMetrics.test.js, test/playfabUpstreamGuard.test.js

### Notable Changes

- # Conflicts:
- #	src/utils/playfab.js

### Release Metrics

- Version bump: minor
- Files changed: 11
- Line changes: +327 / -43

## 14.0.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: api hardening (5608d12)
- Impact: Test coverage with a large change footprint across repository files, application logic, test coverage.
- Bump reason: large change footprint (32 files, 1199 total line changes)

### Changed Areas

- API controllers: 2 files: src/controllers/marketplace/playerSearchController.js, src/controllers/sessionController.js
- API routes: 1 file: src/routes/marketplace/player-search.js
- Application source: 2 files: src/index.js, src/scripts/setup.js
- OpenAPI documentation: 4 files: src/docs/openapi-base.yaml, src/docs/paths/marketplace.player-search.yaml, plus 2 more
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Other areas: 5 additional groups.

### Notable Changes

- # Conflicts:
- #	src/services/marketplaceSearchService.js
- #	src/utils/playfab.js

### Release Metrics

- Version bump: major
- Files changed: 32
- Line changes: +480 / -719

## 14.1.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: complete project disclaimers (6789e9f)
- Impact: Test coverage with a medium change footprint across application logic, test coverage.
- Bump reason: medium change footprint (14 files, 106 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/availabilityController.js
- API routes: 1 file: src/routes/marketplace/availability.js
- OpenAPI documentation: 1 file: src/docs/paths/marketplace.availability.yaml
- Runtime configuration: 1 file: src/config/runtimeValidation.js
- Service layer: 2 files: src/services/availabilityService.js, src/services/playfabUpstreamGuard.js
- Shared utilities: 1 file: src/utils/catalogSanitizer.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 14
- Line changes: +106 / -0

## 15.0.0 (2026-09-04)

### Summary

- Change type: Feature
- Main change: add secure legacy field mode (46c88a5)
- Impact: Feature with a large change footprint across repository files, application logic, test coverage.
- Bump reason: large change footprint (25 files, 430 total line changes)

### Changed Areas

- API routes: 1 file: src/routes/marketplace/search.js
- Application source: 2 files: src/index.js, src/scripts/setup.js
- OpenAPI documentation: 3 files: src/docs/openapi-base.yaml, src/docs/schemas/MarketplaceSearchNative.yaml, plus 1 more
- README: 1 file: readme.md
- Repository files: 3 files: .dockerignore, .env.example, plus 1 more
- Runtime configuration: 1 file: src/config/runtimeValidation.js
- Other areas: 3 additional groups.

### Release Metrics

- Version bump: major
- Files changed: 25
- Line changes: +343 / -87

## 16.0.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: secure compatibility mode (17a9d6e)
- Impact: Test coverage with a large change footprint across repository files, application logic, test coverage.
- Bump reason: large change footprint (25 files, 430 total line changes)

### Changed Areas

- API routes: 1 file: src/routes/marketplace/search.js
- Application source: 2 files: src/index.js, src/scripts/setup.js
- OpenAPI documentation: 3 files: src/docs/openapi-base.yaml, src/docs/schemas/MarketplaceSearchNative.yaml, plus 1 more
- README: 1 file: readme.md
- Repository files: 3 files: .dockerignore, .env.example, plus 1 more
- Runtime configuration: 1 file: src/config/runtimeValidation.js
- Other areas: 3 additional groups.

### Release Metrics

- Version bump: major
- Files changed: 25
- Line changes: +343 / -87

## 16.1.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: reduce environment options (90a34ef)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (9 files, 78 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/availabilityController.js
- Application source: 1 file: src/scripts/setup.js
- README: 1 file: readme.md
- Repository files: 1 file: .env.example
- Service layer: 2 files: src/services/availabilityService.js, src/services/playfabUpstreamGuard.js
- Shared utilities: 1 file: src/utils/playfab.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 9
- Line changes: +28 / -50

## 16.2.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: reduce environment configuration (cd2ea8d)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (9 files, 78 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/availabilityController.js
- Application source: 1 file: src/scripts/setup.js
- README: 1 file: readme.md
- Repository files: 1 file: .env.example
- Service layer: 2 files: src/services/availabilityService.js, src/services/playfabUpstreamGuard.js
- Shared utilities: 1 file: src/utils/playfab.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 9
- Line changes: +28 / -50

## 16.3.0 (2026-09-04)

### Summary

- Change type: Bug fix
- Main change: recover from offset and upstream failures (82d095e)
- Impact: Bug fix with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (7 files, 298 total line changes)

### Changed Areas

- README: 1 file: readme.md
- Service layer: 2 files: src/services/marketplaceService.js, src/services/playfabUpstreamGuard.js
- Shared utilities: 1 file: src/utils/playfab.js
- Tests: 3 files: test/catalogPagination.test.js, test/marketplaceFilters.test.js, plus 1 more

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +263 / -35

## 16.4.0 (2026-09-04)

### Summary

- Change type: Test coverage
- Main change: recover catalog fetches (9e7f39c)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (7 files, 298 total line changes)

### Changed Areas

- README: 1 file: readme.md
- Service layer: 2 files: src/services/marketplaceService.js, src/services/playfabUpstreamGuard.js
- Shared utilities: 1 file: src/utils/playfab.js
- Tests: 3 files: test/catalogPagination.test.js, test/marketplaceFilters.test.js, plus 1 more

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +263 / -35
## 12.9.1 (2026-09-03)

### Summary

- Change type: Repository update
- Main change: PlayFab - Apply dependency security fixes (eca87e7)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package-lock.json

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +13 / -12
## 12.8.1 (2026-08-20)

### Summary

- Change type: CI and automation
- Main change: PlayFab - Add pull request template to standardize contributions (1830a46)
- Impact: CI and automation with a small change footprint across CI and workflow automation.
- Bump reason: patch-level repository update

### Changed Areas

- GitHub configuration: 1 file: .github/pull_request_template.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +46 / -0

## 12.9.0 (2026-08-20)

### Summary

- Change type: Test coverage
- Main change: Merge remote-tracking branch 'origin/main' (ab4e168)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (10 files, 516 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js
- Application source: 1 file: src/index.js
- Changelog: 1 file: CHANGELOG.md
- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/eventNames.js
- Service layer: 2 files: src/services/contentUpdateWatcher.js, src/services/itemWatcher.js
- Other areas: 2 additional groups.

### Release Metrics

- Version bump: minor
- Files changed: 10
- Line changes: +510 / -6
## 12.7.0 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add content update watcher (9a51d08)
- Impact: Repository update with a medium change footprint across application logic.
- Bump reason: medium change footprint (6 files, 289 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js
- Application source: 1 file: src/index.js
- Runtime configuration: 1 file: src/config/eventNames.js
- Service layer: 2 files: src/services/contentUpdateWatcher.js, src/services/itemWatcher.js
- Shared utilities: 1 file: src/utils/eventPayload.js

### Release Metrics

- Version bump: minor
- Files changed: 6
- Line changes: +286 / -3

## 12.7.1 (2026-08-20)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add content update watcher tests (1e7b98b)
- Impact: Test coverage with a small change footprint across test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Tests: 2 files: test/contentUpdateWatcher.test.js, test/itemWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +85 / -0

## 12.7.2 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Document content update watcher (7fe37b9)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- README: 1 file: readme.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +11 / -3

## 12.8.0 (2026-08-20)

### Summary

- Change type: Test coverage
- Main change: Merge (01db8f2)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (9 files, 388 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js
- Application source: 1 file: src/index.js
- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/eventNames.js
- Service layer: 2 files: src/services/contentUpdateWatcher.js, src/services/itemWatcher.js
- Shared utilities: 1 file: src/utils/eventPayload.js
- Other areas: 1 additional group.

### Notable Changes

- Add content update watcher

### Release Metrics

- Version bump: minor
- Files changed: 9
- Line changes: +382 / -6
## 12.6.6 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Simplify request logging CRLF sanitization logic (HOTFIX for CodeQL) (d7ba31a)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/middleware/requestLogger.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +2 / -2

## 12.6.7 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (139d6f2)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +76 / -0
## 12.6.2 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Simplify CRLF sanitization in request logging (21cea27)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/middleware/requestLogger.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +2 / -2

## 12.6.3 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Fix uninitialized `status` in healthController logic (5c51a72)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +1 / -1

## 12.6.4 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Simplify transient error logging in subscriptionWatcher (35757f4)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/subscriptionWatcher.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +1 / -2

## 12.6.5 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (43e9c51)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +140 / -0
## 12.5.15 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Improve security headers and migrate cookies/headers to Map usage (580c1dc)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/index.js
- Service layer: 1 file: src/services/catalogBridgeService.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +19 / -7

## 12.5.16 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Improve title validation and enhance file handling safety (5b8541a)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- API controllers: 1 file: src/controllers/titlesController.js
- Shared utilities: 1 file: src/utils/titles.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +19 / -8

## 12.5.17 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Refactor release URL handling and migrate results to Map usage (b6d14ad)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 2 files: src/services/marketplaceSearchService.js, src/services/versionUpdateService.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +6 / -6

## 12.5.18 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Sanitize request logging to prevent CRLF injection (60ca007)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/middleware/requestLogger.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +4 / -2

## 12.5.19 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Improve SSE client heartbeat handling and sanitize log messages (7d73c5a)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 2 files: src/services/sseHub.js, src/services/subscriptionWatcher.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +6 / -3

## 12.6.0 (2026-08-20)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Remove unused code and improve input sanitization (0e2134a)
- Impact: Test coverage with a medium change footprint across CI and workflow automation, application logic, test coverage.
- Bump reason: medium change footprint (8 files, 92 total line changes)

### Changed Areas

- API controllers: 2 files: src/controllers/healthController.js, src/controllers/marketplace/searchAdvancedController.js
- Application source: 1 file: src/index.js
- GitHub automation scripts: 2 files: .github/scripts/create-version-release.js, .github/scripts/generate-wiki.js
- Runtime configuration: 1 file: src/config/catalogBridge.js
- Service layer: 1 file: src/services/marketplaceService.js
- Tests: 1 file: test/catalogBridge.test.js

### Release Metrics

- Version bump: minor
- Files changed: 8
- Line changes: +15 / -77

## 12.6.1 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (c970f46)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +38 / -0
## 12.5.13 (2026-08-20)

### Summary

- Change type: CI and automation
- Main change: Add GitHub Actions workflow for CodeQL analysis (0827fd9)
- Impact: CI and automation with a small change footprint across CI and workflow automation.
- Bump reason: patch-level repository update

### Changed Areas

- GitHub workflows: 1 file: .github/workflows/codeql.yml

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +49 / -0

## 12.5.14 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (18e5ae6)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +61 / -0
## 12.5.10 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add SSE client limits as well as connection error handling (5df49b2)
- Impact: Repository update with a small change footprint across repository files, application logic.
- Bump reason: patch-level repository update

### Changed Areas

- README: 1 file: readme.md
- Service layer: 1 file: src/services/sseHub.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +24 / -1

## 12.5.11 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add client key handling and improve SSE connection management (5681bee)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- API controllers: 1 file: src/controllers/eventsController.js
- Service layer: 1 file: src/services/sseHub.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +41 / -18

## 12.5.12 (2026-08-20)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add abuse rate limiter with configurable defaults (669519f)
- Impact: Repository update with a small change footprint across repository files, application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/index.js
- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/rateLimiter.js

### Release Metrics

- Version bump: patch
- Files changed: 3
- Line changes: +19 / -3
## 12.5.9 (2026-08-10)

### Summary

- Change type: Repository update
- Main change: PlayFab - Patch ip-address SSRF vulnerabilities (c8ac2e4)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Upgrade the overridden ip-address dependency to 10.3.1 to address parsing and classification flaws that can bypass SSRF protections and trust-boundary checks.

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +4 / -4
## 12.5.7 (2026-08-05)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add item validation and watchable marketplace item helpers (6f0f73f)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +32 / -0

## 12.5.8 (2026-08-05)

### Summary

- Change type: Repository update
- Main change: PlayFab - Integrate isValidItem and isWatchableMarketplaceItem validations (fe3ee61)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 3 files: src/services/itemWatcher.js, src/services/marketplaceService.js, plus 1 more
- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 4
- Line changes: +19 / -14
## 12.4.1 (2026-08-02)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add catalog item sorting, filtering, and batching enhancements (dcd8f30)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +92 / -5

## 12.5.0 (2026-08-02)

### Summary

- Change type: Repository update
- Main change: PlayFab - Set batch caps to 0 for unlimited results (e8e35a8)
- Impact: Repository update with a medium change footprint across repository files, application logic.
- Bump reason: medium change footprint (7 files, 48 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js
- Application source: 1 file: src/scripts/setup.js
- README: 1 file: readme.md
- Repository files: 1 file: .env
- Service layer: 2 files: src/services/advancedSearchService.js, src/services/marketplaceService.js
- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +24 / -24

## 12.5.1 (2026-08-02)

### Summary

- Change type: Repository update
- Main change: PlayFab - Replace isValidItem with standardized Boolean filtering (1145576)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 3 files: src/services/itemWatcher.js, src/services/marketplaceService.js, plus 1 more
- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 4
- Line changes: +17 / -28

## 12.5.2 (2026-08-02)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add unit tests for catalog pagination limits (cbdf9ff)
- Impact: Test coverage with a small change footprint across test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Tests: 1 file: test/catalogPagination.test.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +32 / -0

## 12.5.3 (2026-08-02)

### Summary

- Change type: Repository update
- Main change: PlayFab - Refactor searchLoopAllItems with efficient item fetch helper (f8cac8c)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/marketplaceService.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +1 / -9

## 12.5.4 (2026-08-02)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add support for additional catalog total count variants (a67a650)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/marketplaceService.js
- Shared utilities: 1 file: src/utils/playfab.js
- Tests: 1 file: test/marketplaceFilters.test.js

### Release Metrics

- Version bump: patch
- Files changed: 3
- Line changes: +3 / -2

## 12.5.5 (2026-08-02)

### Summary

- Change type: Repository update
- Main change: PlayFab - Remove redundant filtered search with increased batch caps (f5d3a7c)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/advancedSearchService.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +0 / -5

## 12.5.6 (2026-08-02)

### Summary

- Change type: Repository update
- Main change: PlayFab - Update dependency versions in package-lock.json (54d381c)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package-lock.json

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +22 / -12
## 12.4.0 (2026-07-30)

### Summary

- Change type: CI and automation
- Main change: PlayFab - Standardize GitHub workflows (f4e0af0)
- Impact: CI and automation with a medium change footprint across CI and workflow automation.
- Bump reason: medium change footprint (7 files, 322 total line changes)

### Changed Areas

- GitHub automation scripts: 1 file: .github/scripts/create-version-release.js
- GitHub configuration: 1 file: .github/dependabot.yml
- GitHub workflows: 5 files: .github/workflows/automated-version-tags.yml, .github/workflows/ci.yml, plus 3 more

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +157 / -165
## 12.3.18 (2026-07-26)

### Summary

- Change type: Repository update
- Main change: Bump lru-cache from 11.5.1 to 11.5.2 (b1359bd)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [lru-cache](https://github.com/isaacs/node-lru-cache) from 11.5.1 to 11.5.2.
- [Changelog](https://github.com/isaacs/node-lru-cache/blob/main/CHANGELOG.md)
- [Commits](https://github.com/isaacs/node-lru-cache/compare/v11.5.1...v11.5.2)
- --

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 12.3.19 (2026-07-26)

### Summary

- Change type: Repository update
- Main change: Merge (f3d1ae8)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump lru-cache from 11.5.1 to 11.5.2

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 12.3.6 (2026-07-17)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add PLAYFAB_DEVICE_ID to .env configuration (c33ecd2)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Repository files: 1 file: .env

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +1 / -0

## 12.3.7 (2026-07-17)

### Summary

- Change type: Documentation
- Main change: PlayFab - Add session expiration skew and fallback TTL handling (999df7e)
- Impact: Documentation with a small change footprint across repository files, application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/scripts/setup.js
- OpenAPI documentation: 1 file: src/docs/paths/session.yml
- README: 1 file: readme.md
- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 4
- Line changes: +39 / -14

## 12.3.8 (2026-07-17)

### Summary

- Change type: Repository update
- Main change: PlayFab - Enhance device ID stability and setup handling (576c399)
- Impact: Repository update with a small change footprint across repository files, application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/scripts/setup.js
- README: 1 file: readme.md
- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 3
- Line changes: +17 / -3

## 12.3.9 (2026-07-17)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add unit tests for session handling and device ID (6fe91a6)
- Impact: Test coverage with a small change footprint across test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Tests: 1 file: test/playfabSession.test.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +54 / -0

## 12.3.10 (2026-07-17)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add reusable retry delay helper and 503 test (f93981f)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Shared utilities: 1 file: src/utils/playfab.js
- Tests: 1 file: test/playfabSession.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +15 / -7

## 12.3.11 (2026-07-17)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add error normalization and tests for upstream timeouts (35db0a2)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/catalogBridgeService.js
- Tests: 1 file: test/catalogBridge.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +39 / -1

## 12.3.12 (2026-07-17)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Handle transient subscription errors (027e3ff)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/subscriptionWatcher.js
- Tests: 1 file: test/subscriptionWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +27 / -3

## 12.3.13 (2026-07-17)

### Summary

- Change type: Repository update
- Main change: PlayFab - Update bridge timeout default to 60 seconds (57e4108)
- Impact: Repository update with a small change footprint across repository files, application logic.
- Bump reason: patch-level repository update

### Changed Areas

- README: 1 file: readme.md
- Repository files: 1 file: .env
- Runtime configuration: 1 file: src/config/catalogBridge.js

### Release Metrics

- Version bump: patch
- Files changed: 3
- Line changes: +3 / -2
## 12.3.2 (2026-07-11)

### Summary

- Change type: Repository update
- Main change: PlayFab - Improve error handling with retryable status logic (329aa67)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +3 / -1

## 12.3.3 (2026-07-11)

### Summary

- Change type: Repository update
- Main change: PlayFab - Enhance error handling with retryable status check (0545918)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +3 / -1

## 12.3.4 (2026-07-11)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add retryable upstream status checker for error handling (09eece6)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +6 / -0

## 12.3.5 (2026-07-11)

### Summary

- Change type: Repository update
- Main change: PlayFab - Expose retryable upstream status checker (dc68b85)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Shared utilities: 1 file: src/utils/playfab.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +4 / -1
## 12.3.1 (2026-07-08)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add support for server content-kinds (f90fc33)
- Impact: Test coverage with a small change footprint across repository files, application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- OpenAPI documentation: 2 files: src/docs/openapi-base.yaml, src/docs/schemas/AdvancedSearchRequest.yaml
- README: 1 file: readme.md
- Service layer: 1 file: src/services/advancedSearchService.js
- Tests: 1 file: test/marketplaceFilters.test.js

### Release Metrics

- Version bump: patch
- Files changed: 5
- Line changes: +29 / -5
## 12.3.0 (2026-07-07)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add separate events for featured content added/removed (620b0d5)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (6 files, 179 total line changes)

### Changed Areas

- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/eventNames.js
- Service layer: 1 file: src/services/featuredContentWatcher.js
- Shared utilities: 1 file: src/utils/eventPayload.js
- Tests: 2 files: test/eventPayload.test.js, test/featuredContentWatcher.test.js

### Release Metrics

- Version bump: minor
- Files changed: 6
- Line changes: +170 / -9
## 12.2.5 (2026-07-06)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Simplify item change detection logic in featured content (58372f2)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredContentWatcher.js
- Tests: 1 file: test/featuredContentWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +19 / -18
## 12.2.4 (2026-07-05)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add content-only change detection for featured content updates (ed3daf0)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredContentWatcher.js
- Tests: 1 file: test/featuredContentWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +32 / -1
## 12.2.3 (2026-07-04)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Track detailed changes for featured content updates (4d3f1f3)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredContentWatcher.js
- Shared utilities: 1 file: src/utils/eventPayload.js
- Tests: 2 files: test/eventPayload.test.js, test/featuredContentWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 4
- Line changes: +28 / -2
## 12.2.2 (2026-07-03)

### Summary

- Change type: Test coverage
- Main change: PlayFab - FIX: Track item changes in featured content (0f78d70)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredContentWatcher.js
- Shared utilities: 1 file: src/utils/eventPayload.js
- Tests: 2 files: test/eventPayload.test.js, test/featuredContentWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 4
- Line changes: +28 / -6
## 12.2.0 (2026-07-02)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Improve sales event handling with item change tracking (3dfffc0)
- Impact: Test coverage with a medium change footprint across application logic, test coverage.
- Bump reason: medium change footprint (4 files, 220 total line changes)

### Changed Areas

- Service layer: 1 file: src/services/salesWatcher.js
- Shared utilities: 1 file: src/utils/eventPayload.js
- Tests: 2 files: test/eventPayload.test.js, test/salesWatcher.test.js

### Release Metrics

- Version bump: minor
- Files changed: 4
- Line changes: +195 / -25

## 12.2.1 (2026-07-02)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (ac2435d)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +58 / -0
## 12.1.1 (2026-07-02)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add suggestion scoring and sorting logic (31ddc26)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/marketplaceSearchService.js
- Tests: 1 file: test/marketplaceSearchService.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +92 / -5

## 12.1.2 (2026-07-02)

### Summary

- Change type: Documentation
- Main change: PlayFab - Enhance search suggestion schema with grouping and scoring (f9430ea)
- Impact: Documentation with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- OpenAPI documentation: 1 file: src/docs/schemas/MarketplaceSearchNative.yaml

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +42 / -13

## 12.1.3 (2026-07-02)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (a0bf5e7)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +22 / -0
## 12.1.0 (2026-06-30)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add sales event handling (b28f7ac)
- Impact: Test coverage with a medium change footprint across application logic, test coverage.
- Bump reason: medium change footprint (5 files, 357 total line changes)

### Changed Areas

- OpenAPI documentation: 1 file: src/docs/schemas/SaleEvent.yaml
- Service layer: 1 file: src/services/salesWatcher.js
- Shared utilities: 1 file: src/utils/eventPayload.js
- Tests: 2 files: test/eventPayload.test.js, test/salesWatcher.test.js

### Release Metrics

- Version bump: minor
- Files changed: 5
- Line changes: +332 / -25
## 12.0.2 (2026-06-25)

### Summary

- Change type: Repository update
- Main change: Bump axios from 1.18.0 to 1.18.1 (82ad470)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [axios](https://github.com/axios/axios) from 1.18.0 to 1.18.1.
- [Release notes](https://github.com/axios/axios/releases)
- [Changelog](https://github.com/axios/axios/blob/v1.x/CHANGELOG.md)
- [Commits](https://github.com/axios/axios/compare/v1.18.0...v1.18.1)

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 12.0.3 (2026-06-25)

### Summary

- Change type: Repository update
- Main change: Merge (4f73ccc)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump axios from 1.18.0 to 1.18.1

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 11.2.7 (2026-06-23)

### Summary

- Change type: Repository update
- Main change: Bump body-parser from 2.2.2 to 2.3.0 (246f2ab)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [body-parser](https://github.com/expressjs/body-parser) from 2.2.2 to 2.3.0.
- [Release notes](https://github.com/expressjs/body-parser/releases)
- [Changelog](https://github.com/expressjs/body-parser/blob/master/HISTORY.md)
- [Commits](https://github.com/expressjs/body-parser/compare/v2.2.2...v2.3.0)

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +46 / -16

## 12.0.0 (2026-06-23)

### Summary

- Change type: Test coverage
- Main change: Merge branch 'main' into dependabot/npm_and_yarn/body-parser-2.3.0 (aeb717a)
- Impact: Test coverage with a large change footprint across repository files, project dependencies, application logic.
- Bump reason: large change footprint (14 files, 1842 total line changes)

### Changed Areas

- API controllers: 2 files: src/controllers/healthController.js, src/controllers/versionController.js
- API routes: 1 file: src/routes/version.js
- Application source: 2 files: src/index.js, src/scripts/setup.js
- Changelog: 1 file: CHANGELOG.md
- Dependencies: 2 files: package-lock.json, package.json
- OpenAPI documentation: 1 file: src/docs/paths/version.yaml
- Other areas: 5 additional groups.

### Release Metrics

- Version bump: major
- Files changed: 14
- Line changes: +1821 / -21

## 12.0.1 (2026-06-23)

### Summary

- Change type: Repository update
- Main change: Merge (4778380)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump body-parser from 2.2.2 to 2.3.0

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +48 / -18
## 11.2.5 (2026-06-23)

### Summary

- Change type: Repository update
- Main change: Bump axios from 1.17.0 to 1.18.0 (7dfc3c4)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [axios](https://github.com/axios/axios) from 1.17.0 to 1.18.0.
- [Release notes](https://github.com/axios/axios/releases)
- [Changelog](https://github.com/axios/axios/blob/v1.x/CHANGELOG.md)
- [Commits](https://github.com/axios/axios/compare/v1.17.0...v1.18.0)

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 11.2.6 (2026-06-23)

### Summary

- Change type: Repository update
- Main change: Merge (dea8b57)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump axios from 1.17.0 to 1.18.0

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 11.2.2 (2026-06-22)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add repository details to package.json (c99eadc)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package.json

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +4 / -0
## 11.1.2 (2026-06-22)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add GitHub version update step to setup (e74d899)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/scripts/setup.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +80 / -6
## 11.0.3 (2026-06-22)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add update check config and rate limits (8f1be96)
- Impact: Repository update with a small change footprint across repository files, application logic.
- Bump reason: patch-level repository update

### Changed Areas

- API controllers: 1 file: src/controllers/healthController.js
- Repository files: 1 file: .env

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +20 / -1
## 11.0.0 (2026-06-22)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add version update service implementation (35a5a18)
- Impact: Repository update with a large change footprint across application logic.
- Bump reason: large change footprint (1 files, 890 total line changes)

### Changed Areas

- Service layer: 1 file: src/services/versionUpdateService.js

### Release Metrics

- Version bump: major
- Files changed: 1
- Line changes: +890 / -0
## 10.2.3 (2026-06-14)

### Summary

- Change type: Documentation
- Main change: PlayFab - Expand AdvancedSearchResponse schema and meta with new fields (8ed6e33)
- Impact: Documentation with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- OpenAPI documentation: 1 file: src/docs/schemas/AdvancedSearchResponse.yaml
- Service layer: 1 file: src/services/advancedSearchService.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +31 / -6
## 10.1.0 (2026-06-11)

### Summary

- Change type: Repository update
- Main change: Bump inquirer from 14.0.0 to 14.0.2 (e4cdaf7)
- Impact: Repository update with a medium change footprint across project dependencies.
- Bump reason: medium change footprint (2 files, 240 total line changes)

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [inquirer](https://github.com/SBoudrias/Inquirer.js) from 14.0.0 to 14.0.2.
- [Release notes](https://github.com/SBoudrias/Inquirer.js/releases)
- [Commits](https://github.com/SBoudrias/Inquirer.js/compare/inquirer@14.0.0...inquirer@14.0.2)
- --

### Release Metrics

- Version bump: minor
- Files changed: 2
- Line changes: +120 / -120

## 10.2.0 (2026-06-11)

### Summary

- Change type: Repository update
- Main change: Merge (554e981)
- Impact: Repository update with a medium change footprint across project dependencies.
- Bump reason: medium change footprint (2 files, 240 total line changes)

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump inquirer from 14.0.0 to 14.0.2

### Release Metrics

- Version bump: minor
- Files changed: 2
- Line changes: +120 / -120
## 10.0.1 (2026-06-11)

### Summary

- Change type: Repository update
- Main change: Bump undici from 8.3.0 to 8.4.1 (7fa753f)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [undici](https://github.com/nodejs/undici) from 8.3.0 to 8.4.1.
- [Release notes](https://github.com/nodejs/undici/releases)
- [Commits](https://github.com/nodejs/undici/compare/v8.3.0...v8.4.1)
- --

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 10.0.2 (2026-06-11)

### Summary

- Change type: Repository update
- Main change: Merge (6b9e58b)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump undici from 8.3.0 to 8.4.1

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 10.0.0 (2026-06-11)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add lightweight list options and boolean query flags (e112020)
- Impact: Test coverage with a large change footprint across repository files, application logic, test coverage.
- Bump reason: large change footprint (22 files, 668 total line changes)

### Changed Areas

- API routes: 9 files: src/routes/marketplace/all.js, src/routes/marketplace/compare.js, plus 7 more
- OpenAPI documentation: 8 files: src/docs/paths/marketplace.all.yaml, src/docs/paths/marketplace.compare.yaml, plus 6 more
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Service layer: 1 file: src/services/marketplaceService.js
- Shared utilities: 1 file: src/utils/playfab.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: major
- Files changed: 22
- Line changes: +619 / -49
## 9.1.6 (2026-06-05)

### Summary

- Change type: Repository update
- Main change: Bump axios from 1.16.1 to 1.17.0 (33dd4c9)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [axios](https://github.com/axios/axios) from 1.16.1 to 1.17.0.
- [Release notes](https://github.com/axios/axios/releases)
- [Changelog](https://github.com/axios/axios/blob/v1.x/CHANGELOG.md)
- [Commits](https://github.com/axios/axios/compare/v1.16.1...v1.17.0)

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 9.1.7 (2026-06-05)

### Summary

- Change type: Repository update
- Main change: Merge (c9f7196)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump axios from 1.16.1 to 1.17.0

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 9.1.4 (2026-06-05)

### Summary

- Change type: Repository update
- Main change: Bump helmet from 8.1.0 to 8.2.0 (063cf5c)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [helmet](https://github.com/helmetjs/helmet) from 8.1.0 to 8.2.0.
- [Changelog](https://github.com/helmetjs/helmet/blob/main/CHANGELOG.md)
- [Commits](https://github.com/helmetjs/helmet/compare/v8.1.0...v8.2.0)
- --

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +8 / -5

## 9.1.5 (2026-06-05)

### Summary

- Change type: Repository update
- Main change: Merge (7df793d)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump helmet from 8.1.0 to 8.2.0

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +8 / -5
## 9.1.2 (2026-05-31)

### Summary

- Change type: Repository update
- Main change: PlayFab - Remove redundant timestamp updates in watcher error handlers (9010e90)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 3 files: src/services/itemWatcher.js, src/services/priceWatcher.js, plus 1 more

### Release Metrics

- Version bump: patch
- Files changed: 3
- Line changes: +2 / -9

## 9.1.3 (2026-05-31)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (6933ca1)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +41 / -0
## 9.1.0 (2026-05-31)

### Summary

- Change type: Test coverage
- Main change: PlayFab - !!HOTFIX!! Add non-overlapping runner to improve watcher concurrency (4e988b3)
- Impact: Test coverage with a medium change footprint across application logic, test coverage.
- Bump reason: medium change footprint (10 files, 220 total line changes)

### Changed Areas

- Runtime configuration: 1 file: src/config/cache.js
- Service layer: 7 files: src/services/creatorPartnerWatcher.js, src/services/featuredContentWatcher.js, plus 5 more
- Shared utilities: 1 file: src/utils/watcherRun.js
- Tests: 1 file: test/watcherRun.test.js

### Release Metrics

- Version bump: minor
- Files changed: 10
- Line changes: +197 / -23

## 9.1.1 (2026-05-31)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (1c778bd)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +25 / -0
## 9.0.0 (2026-05-31)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add native search endpoints and enhanced marketplace caching (27467cd)
- Impact: Test coverage with a large change footprint across repository files, application logic, test coverage.
- Bump reason: large change footprint (16 files, 2104 total line changes)

### Changed Areas

- API controllers: 2 files: src/controllers/marketplace/resolveController.js, src/controllers/marketplace/searchController.js
- API routes: 3 files: src/routes/marketplace/resolve.js, src/routes/marketplace/search-advanced.js, plus 1 more
- OpenAPI documentation: 5 files: src/docs/paths/marketplace-resolve-batch.yaml, src/docs/paths/marketplace-search-advanced.yaml, plus 3 more
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Service layer: 2 files: src/services/advancedSearchService.js, src/services/marketplaceSearchService.js
- Other areas: 2 additional groups.

### Release Metrics

- Version bump: major
- Files changed: 16
- Line changes: +2096 / -8
## 8.8.0 (2026-05-29)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add expand=refs support and improved catalog pagination logic (d2cd632)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (7 files, 118 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/allController.js
- API routes: 1 file: src/routes/marketplace/all.js
- OpenAPI documentation: 1 file: src/docs/paths/marketplace.all.yaml
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Service layer: 1 file: src/services/marketplaceService.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 7
- Line changes: +106 / -12
## 8.6.0 (2026-05-28)

### Summary

- Change type: Repository update
- Main change: Bump inquirer from 13.4.3 to 14.0.0 (fc1c151)
- Impact: Repository update with a medium change footprint across project dependencies.
- Bump reason: medium change footprint (2 files, 224 total line changes)

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [inquirer](https://github.com/SBoudrias/Inquirer.js) from 13.4.3 to 14.0.0.
- [Release notes](https://github.com/SBoudrias/Inquirer.js/releases)
- [Commits](https://github.com/SBoudrias/Inquirer.js/compare/inquirer@13.4.3...inquirer@14.0.0)
- --

### Release Metrics

- Version bump: minor
- Files changed: 2
- Line changes: +107 / -117

## 8.7.0 (2026-05-28)

### Summary

- Change type: Repository update
- Main change: Merge (94574a7)
- Impact: Repository update with a medium change footprint across project dependencies.
- Bump reason: medium change footprint (2 files, 224 total line changes)

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump inquirer from 13.4.3 to 14.0.0

### Release Metrics

- Version bump: minor
- Files changed: 2
- Line changes: +107 / -117
## 8.4.0 (2026-05-26)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add updated subscription events and enhance item diff logic (48346be)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (9 files, 217 total line changes)

### Changed Areas

- API routes: 1 file: src/routes/events.js
- OpenAPI documentation: 1 file: src/docs/paths/events.stream.yaml
- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/eventNames.js
- Service layer: 1 file: src/services/subscriptionWatcher.js
- Shared utilities: 2 files: src/utils/eventPayload.js, src/utils/marketplaceSubscriptions.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 9
- Line changes: +195 / -22

## 8.5.0 (2026-05-26)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (81edded)
- Impact: Repository update with a medium change footprint across repository files, project dependencies.
- Bump reason: medium change footprint (3 files, 219 total line changes)

### Changed Areas

- Changelog: 1 file: CHANGELOG.md
- Dependencies: 2 files: package-lock.json, package.json

### Release Metrics

- Version bump: minor
- Files changed: 3
- Line changes: +196 / -23
## 8.3.9 (2026-05-25)

### Summary

- Change type: Repository update
- Main change: Bump qs from 6.15.1 to 6.15.2 (55dfcf7)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package-lock.json

### Notable Changes

- Bumps [qs](https://github.com/ljharb/qs) from 6.15.1 to 6.15.2.
- [Changelog](https://github.com/ljharb/qs/blob/main/CHANGELOG.md)
- [Commits](https://github.com/ljharb/qs/compare/v6.15.1...v6.15.2)
- --

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +3 / -3

## 8.3.10 (2026-05-25)

### Summary

- Change type: Repository update
- Main change: Merge (dea1774)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package-lock.json

### Notable Changes

- Bump qs from 6.15.1 to 6.15.2

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +3 / -3
## 8.3.7 (2026-05-25)

### Summary

- Change type: Repository update
- Main change: Bump lru-cache from 11.3.6 to 11.5.0 (0c83def)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [lru-cache](https://github.com/isaacs/node-lru-cache) from 11.3.6 to 11.5.0.
- [Changelog](https://github.com/isaacs/node-lru-cache/blob/main/CHANGELOG.md)
- [Commits](https://github.com/isaacs/node-lru-cache/compare/v11.3.6...v11.5.0)
- --

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 8.3.8 (2026-05-25)

### Summary

- Change type: Repository update
- Main change: Merge (edb4e9f)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump lru-cache from 11.3.6 to 11.5.0

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 8.3.5 (2026-05-23)

### Summary

- Change type: Repository update
- Main change: Bump express-rate-limit from 8.5.1 to 8.5.2 (8e66040)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) from 8.5.1 to 8.5.2.
- [Release notes](https://github.com/express-rate-limit/express-rate-limit/releases)
- [Commits](https://github.com/express-rate-limit/express-rate-limit/compare/v8.5.1...v8.5.2)
- --

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 8.3.6 (2026-05-23)

### Summary

- Change type: Repository update
- Main change: Merge (43b179a)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump express-rate-limit from 8.5.1 to 8.5.2

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 8.3.0 (2026-05-20)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add advanced search concurrency and fetch optimization (3a6c62f)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (8 files, 261 total line changes)

### Changed Areas

- Application source: 2 files: src/middleware/pagination.js, src/scripts/setup.js
- README: 1 file: readme.md
- Repository files: 1 file: .env
- Service layer: 2 files: src/services/advancedSearchService.js, src/services/marketplaceService.js
- Shared utilities: 1 file: src/utils/playfab.js
- Tests: 1 file: test/pagination.test.js

### Release Metrics

- Version bump: minor
- Files changed: 8
- Line changes: +194 / -67
## 8.2.1 (2026-05-20)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Track created notification state for item watcher (12db308)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/itemWatcher.js
- Tests: 1 file: test/itemWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +99 / -20
## 8.2.0 (2026-05-18)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add Catalog Bridge with proxy and secure routes (69db005)
- Impact: Test coverage with a medium change footprint across project dependencies, repository files, application logic.
- Bump reason: medium change footprint (8 files, 694 total line changes)

### Changed Areas

- API routes: 1 file: src/routes/catalogBridge.js
- Application source: 2 files: src/index.js, src/scripts/generate-bridge-token.js
- Dependencies: 1 file: package.json
- README: 1 file: readme.md
- Runtime configuration: 1 file: src/config/catalogBridge.js
- Service layer: 1 file: src/services/catalogBridgeService.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 8
- Line changes: +694 / -0
## 8.1.3 (2026-05-13)

### Summary

- Change type: Repository update
- Main change: Bump inquirer from 13.4.2 to 13.4.3 (5d66a86)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [inquirer](https://github.com/SBoudrias/Inquirer.js) from 13.4.2 to 13.4.3.
- [Release notes](https://github.com/SBoudrias/Inquirer.js/releases)
- [Commits](https://github.com/SBoudrias/Inquirer.js/compare/inquirer@13.4.2...inquirer@13.4.3)
- --

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +63 / -63

## 8.1.4 (2026-05-13)

### Summary

- Change type: Repository update
- Main change: Merge (242873f)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump inquirer from 13.4.2 to 13.4.3

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +63 / -63
## 8.1.0 (2026-05-12)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add date range splitting, deduplication, and streaming support (bc2d39e)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (5 files, 216 total line changes)

### Changed Areas

- Application source: 1 file: src/middleware/etag.js
- Repository files: 1 file: .env
- Service layer: 1 file: src/services/marketplaceService.js
- Tests: 2 files: test/etag.test.js, test/marketplaceFilters.test.js

### Release Metrics

- Version bump: minor
- Files changed: 5
- Line changes: +211 / -5
## 8.0.2 (2026-05-11)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add docs + Postman for Marketplace Pass/Realms Plus (dfdcced)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +155 / -2

## 8.0.3 (2026-05-11)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (f858f51)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +44 / -0
## 8.0.0 (2026-05-11)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add subscription watcher and Realms Plus/Marketplace Pass handling (c6f4848)
- Impact: Test coverage with a large change footprint across application logic, test coverage.
- Bump reason: large change footprint (10 files, 786 total line changes)

### Changed Areas

- API controllers: 1 file: src/controllers/marketplace/subscriptionsController.js
- API routes: 1 file: src/routes/marketplace/subscriptions.js
- Application source: 1 file: src/index.js
- OpenAPI documentation: 1 file: src/docs/paths/marketplace.subscriptions.yaml
- Runtime configuration: 1 file: src/config/eventNames.js
- Service layer: 2 files: src/services/marketplaceService.js, src/services/subscriptionWatcher.js
- Other areas: 2 additional groups.

### Release Metrics

- Version bump: major
- Files changed: 10
- Line changes: +785 / -1

## 8.0.1 (2026-05-11)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (eef806e)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +20 / -0
## 7.3.1 (2026-05-11)

### Summary

- Change type: Repository update
- Main change: PlayFab - Extend Creator/Partner Watcher and update related configurations (a0b2849)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +16 / -6
## 7.2.16 (2026-05-11)

### Summary

- Change type: Repository update
- Main change: Bump fast-uri from 3.1.0 to 3.1.2 (b02c6fb)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package-lock.json

### Notable Changes

- Bumps [fast-uri](https://github.com/fastify/fast-uri) from 3.1.0 to 3.1.2.
- [Release notes](https://github.com/fastify/fast-uri/releases)
- [Commits](https://github.com/fastify/fast-uri/compare/v3.1.0...v3.1.2)
- --

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +3 / -3

## 7.2.17 (2026-05-11)

### Summary

- Change type: Repository update
- Main change: Merge (21313eb)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 1 file: package-lock.json

### Notable Changes

- Bump fast-uri from 3.1.0 to 3.1.2

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +3 / -3
## 7.2.14 (2026-05-11)

### Summary

- Change type: CI and automation
- Main change: PlayFab - Add FUNDING.yml to define funding (381e77a)
- Impact: CI and automation with a small change footprint across CI and workflow automation.
- Bump reason: patch-level repository update

### Changed Areas

- GitHub configuration: 1 file: .github/FUNDING.yml

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +4 / -0

## 7.2.15 (2026-05-11)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (662a911)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +20 / -0
## 7.2.13 (2026-05-11)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add item watcher state persistence and improve change detection (698d642)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/itemWatcher.js
- Tests: 1 file: test/itemWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +145 / -3
## 7.2.12 (2026-05-08)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Update default marketplace ordering to `startDate desc` (756f774)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/marketplaceService.js
- Tests: 1 file: test/marketplaceFilters.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +8 / -2
## 7.2.10 (2026-05-07)

### Summary

- Change type: Repository update
- Main change: PlayFab - Disable `creatorName` by default, update search descriptions (da96a91)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +6 / -4

## 7.2.11 (2026-05-07)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (d486df4)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +23 / -0
## 7.2.9 (2026-05-07)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add basic keyword sanitization, update search validation and schema (23cb596)
- Impact: Test coverage with a small change footprint across repository files, application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- API routes: 1 file: src/routes/marketplace/search.js
- OpenAPI documentation: 1 file: src/docs/paths/marketplace.search.yaml
- README: 1 file: readme.md
- Service layer: 1 file: src/services/marketplaceService.js
- Tests: 1 file: test/marketplaceFilters.test.js

### Release Metrics

- Version bump: patch
- Files changed: 5
- Line changes: +34 / -8
## 7.2.7 (2026-05-06)

### Summary

- Change type: Repository update
- Main change: Bump undici from 8.1.0 to 8.2.0 (38c8dbb)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [undici](https://github.com/nodejs/undici) from 8.1.0 to 8.2.0.
- [Release notes](https://github.com/nodejs/undici/releases)
- [Commits](https://github.com/nodejs/undici/compare/v8.1.0...v8.2.0)
- --

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 7.2.8 (2026-05-06)

### Summary

- Change type: Repository update
- Main change: Merge (7189db6)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump undici from 8.1.0 to 8.2.0

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 7.2.6 (2026-05-06)

### Summary

- Change type: Repository update
- Main change: PlayFab - Patch transitive ip-address dependency advisory (b7e8b4d)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +13 / -8
## 7.2.4 (2026-05-06)

### Summary

- Change type: Repository update
- Main change: Bump axios from 1.15.2 to 1.16.0 (d036121)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [axios](https://github.com/axios/axios) from 1.15.2 to 1.16.0.
- [Release notes](https://github.com/axios/axios/releases)
- [Changelog](https://github.com/axios/axios/blob/v1.x/CHANGELOG.md)
- [Commits](https://github.com/axios/axios/compare/v1.15.2...v1.16.0)

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +6 / -6

## 7.2.5 (2026-05-06)

### Summary

- Change type: Repository update
- Main change: Merge (767c542)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump axios from 1.15.2 to 1.16.0

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +6 / -6
## 7.2.1 (2026-05-04)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Extend item watcher with `createdLookbackMs` to change detection logic (5c0fbfc)
- Impact: Test coverage with a small change footprint across repository files, application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/scripts/setup.js
- README: 1 file: readme.md
- Repository files: 1 file: .env
- Service layer: 1 file: src/services/itemWatcher.js
- Tests: 1 file: test/itemWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 5
- Line changes: +57 / -8
## 7.0.3 (2026-05-04)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Fix item watcher pagination (9bac780)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/itemWatcher.js
- Tests: 1 file: test/itemWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +51 / -22

## 7.0.4 (2026-05-04)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Limit item watcher fallback scans (9ea22dd)
- Impact: Test coverage with a small change footprint across application logic, test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/itemWatcher.js
- Tests: 1 file: test/itemWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +47 / -20

## 7.0.5 (2026-05-04)

### Summary

- Change type: Repository update
- Main change: PlayFab - Extend item watcher to track content and detect changes (64a0c38)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredContentWatcher.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +14 / -2

## 7.0.6 (2026-05-04)

### Summary

- Change type: Repository update
- Main change: PlayFab - Extend item watcher to track content signature changes (ed7b27a)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredContentWatcher.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +9 / -1

## 7.0.7 (2026-05-04)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add content signature generation and change detection (e91e8aa)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredContentWatcher.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +31 / -0

## 7.0.8 (2026-05-04)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add tests for content signature changes and change payload detection (7824fb5)
- Impact: Test coverage with a small change footprint across test coverage.
- Bump reason: patch-level repository update

### Changed Areas

- Tests: 1 file: test/featuredContentWatcher.test.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +41 / -0

## 7.0.9 (2026-05-04)

### Summary

- Change type: Repository update
- Main change: PlayFab - Update readme to include `changedItems` and content change detection details (3b7cef3)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- README: 1 file: readme.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +1 / -1

## 7.0.10 (2026-05-04)

### Summary

- Change type: Repository update
- Main change: PlayFab - Export `featuredContentSignature` from featuredContentWatcher (0f179ff)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Service layer: 1 file: src/services/featuredContentWatcher.js

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +1 / -0

## 7.1.0 (2026-05-04)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add support for `contentType` filters across search APIs, update validation, schema, and tests (69fb1ed)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (13 files, 146 total line changes)

### Changed Areas

- API routes: 3 files: src/routes/marketplace/player-search.js, src/routes/marketplace/search-advanced.js, plus 1 more
- OpenAPI documentation: 4 files: src/docs/openapi-base.yaml, src/docs/paths/marketplace.player-search.yaml, plus 2 more
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Service layer: 2 files: src/services/advancedSearchService.js, src/services/marketplaceService.js
- Shared utilities: 1 file: src/utils/filter.js
- Other areas: 1 additional group.

### Release Metrics

- Version bump: minor
- Files changed: 13
- Line changes: +129 / -17

## 7.2.0 (2026-05-04)

### Summary

- Change type: Test coverage
- Main change: Merge (9348a75)
- Impact: Test coverage with a medium change footprint across repository files, application logic, test coverage.
- Bump reason: medium change footprint (17 files, 381 total line changes)

### Changed Areas

- API routes: 3 files: src/routes/marketplace/player-search.js, src/routes/marketplace/search-advanced.js, plus 1 more
- OpenAPI documentation: 4 files: src/docs/openapi-base.yaml, src/docs/paths/marketplace.player-search.yaml, plus 2 more
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Service layer: 4 files: src/services/advancedSearchService.js, src/services/featuredContentWatcher.js, plus 2 more
- Shared utilities: 1 file: src/utils/filter.js
- Other areas: 1 additional group.

### Notable Changes

- Fix catalog watcher pagination and add search contentType filters

### Release Metrics

- Version bump: minor
- Files changed: 17
- Line changes: +321 / -60
## 7.0.1 (2026-04-29)

### Summary

- Change type: Repository update
- Main change: Bump express-rate-limit from 8.3.2 to 8.4.1 (b3ac03b)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bumps [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) from 8.3.2 to 8.4.1.
- [Release notes](https://github.com/express-rate-limit/express-rate-limit/releases)
- [Commits](https://github.com/express-rate-limit/express-rate-limit/compare/v8.3.2...v8.4.1)
- --

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5

## 7.0.2 (2026-04-29)

### Summary

- Change type: Repository update
- Main change: Merge (fc4c4b7)
- Impact: Repository update with a small change footprint across project dependencies.
- Bump reason: patch-level repository update

### Changed Areas

- Dependencies: 2 files: package-lock.json, package.json

### Notable Changes

- Bump express-rate-limit from 8.3.2 to 8.4.1

### Release Metrics

- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
## 7.0.0 (2026-04-29)

### Summary

- Change type: Test coverage
- Main change: PlayFab - Add date filters, update API endpoints (7537022)
- Impact: Test coverage with a large change footprint across repository files, application logic, test coverage.
- Bump reason: large change footprint (31 files, 1351 total line changes)

### Changed Areas

- API controllers: 3 files: src/controllers/marketplace/compareController.js, src/controllers/marketplace/recommendationsController.js, plus 1 more
- API routes: 12 files: src/routes/marketplace/all.js, src/routes/marketplace/compare.js, plus 10 more
- OpenAPI documentation: 11 files: src/docs/paths/marketplace.all.yaml, src/docs/paths/marketplace.compare.yaml, plus 9 more
- Postman collection: 1 file: PlayFab Service - VMC.postman_collection.json
- README: 1 file: readme.md
- Service layer: 1 file: src/services/marketplaceService.js
- Other areas: 2 additional groups.

### Release Metrics

- Version bump: major
- Files changed: 31
- Line changes: +1323 / -28
## 6.1.1 (2026-04-28)

### Summary

- Change type: Repository update
- Main change: PlayFab - Add new creators and remove inactive ones (auto update) (aa4ff29)
- Impact: Repository update with a small change footprint across application logic.
- Bump reason: patch-level repository update

### Changed Areas

- Application source: 1 file: src/data/creators.json

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +20 / -25

## 6.1.2 (2026-04-28)

### Summary

- Change type: Repository update
- Main change: Merge remote-tracking branch 'origin/main' (1dc96bf)
- Impact: Repository update with a small change footprint across repository files.
- Bump reason: patch-level repository update

### Changed Areas

- Changelog: 1 file: CHANGELOG.md

### Release Metrics

- Version bump: patch
- Files changed: 1
- Line changes: +19 / -0
## 6.1.0 (2026-04-27)

### Summary

- Change type: CI and automation
- Main change: PlayFab - Refactor release scripts for improved automation (096044d)
- Impact: CI and automation with a medium change footprint across CI and workflow automation.
- Bump reason: medium change footprint (1 files, 276 total line changes)

### Changed Areas

- GitHub automation scripts: 1 file: .github/scripts/create-version-release.js

### Release Metrics

- Version bump: minor
- Files changed: 1
- Line changes: +262 / -14
## 6.0.0 (2026-04-27)

### Summary

- PlayFab - Revise Postman collection structure and naming (43a4d53)
- Version bump: major
- Files changed: 1
- Line changes: +1780 / -1320
- Scope: This release mainly updates repository files.

## 6.0.1 (2026-04-27)

### Summary

- Merge remote-tracking branch 'origin/main' (4e71b22)
- Version bump: patch
- Files changed: 1
- Line changes: +10 / -0
- Scope: This release mainly updates repository files.
## 5.1.2 (2026-04-27)

### Summary

- PlayFab - Update .gitignore to exclude qodana.yaml (7172c67)
- Version bump: patch
- Files changed: 1
- Line changes: +1 / -0
- Scope: This release mainly updates repository files.
## 5.1.0 (2026-04-26)

### Summary

- PlayFab - Enhance GitHub Wiki generation script (c5d0aff)
- Version bump: minor
- Files changed: 1
- Line changes: +230 / -6
- Scope: This release mainly updates CI and workflow automation.

## 5.1.1 (2026-04-26)

### Summary

- Merge remote-tracking branch 'origin/main' (0c1685a)
- Version bump: patch
- Files changed: 1
- Line changes: +20 / -0
- Scope: This release mainly updates repository files.
## 5.0.1 (2026-04-26)

### Summary

- PlayFab - Simplify GitHub Wiki sync workflow (9347e85)
- Version bump: patch
- Files changed: 1
- Line changes: +9 / -9
- Scope: This release mainly updates CI and workflow automation.

## 5.0.2 (2026-04-26)

### Summary

- Merge remote-tracking branch 'origin/main' (930e555)
- Version bump: patch
- Files changed: 1
- Line changes: +20 / -0
- Scope: This release mainly updates repository files.
## 4.0.1 (2026-04-26)

### Summary

- PlayFab - Update GitHub Wiki sync and ignore files (b828bc9)
- Version bump: patch
- Files changed: 2
- Line changes: +9 / -6
- Scope: This release mainly updates CI and workflow automation, repository files.

## 5.0.0 (2026-04-26)

### Summary

- Merge remote-tracking branch 'origin/main' (f2e4089)
- Version bump: major
- Files changed: 12
- Line changes: +30 / -1085
- Scope: This release mainly updates repository files.
## 4.0.0 (2026-04-26)

### Summary

- Delete wiki-repo directory (43cfd0d)
- Version bump: major
- Files changed: 11
- Line changes: +0 / -1085
- Scope: This release mainly updates repository files.
## 2.2.1 (2026-04-26)

### Summary

- PlayFab - Handle non-fast-forward errors during changelog push (4e193c6)
- Version bump: patch
- Files changed: 2
- Line changes: +15 / -3
- Scope: This release mainly updates CI and workflow automation.

## 3.0.0 (2026-04-26)

### Summary

- Merge remote-tracking branch 'origin/main' (676d357)
- Version bump: major
- Files changed: 11
- Line changes: +1085 / -0
- Scope: This release mainly updates repository files.
## 2.1.2 (2026-04-24)

### Summary

- PlayFab - Add featured content watcher configuration (0e100a1)
- Version bump: patch
- Files changed: 1
- Line changes: +6 / -1
- Scope: This release mainly updates repository files.

## 2.1.3 (2026-04-24)

### Summary

- Merge remote-tracking branch 'origin/main' (2bbf109)
- Version bump: patch
- Files changed: 1
- Line changes: +30 / -0
- Scope: This release mainly updates repository files.
## 2.0.6 (2026-04-24)

### Summary

- PlayFab - Add creator parsing for featured content updates (d54761f)
- Version bump: patch
- Files changed: 2
- Line changes: +52 / -1
- Scope: This release mainly updates application logic, test coverage.

## 2.1.0 (2026-04-24)

### Summary

- PlayFab - Refactor featured content watcher and add tests (852dc25)
- Version bump: minor
- Files changed: 2
- Line changes: +340 / -20
- Scope: This release mainly updates application logic, test coverage.

## 2.1.1 (2026-04-24)

### Summary

- Merge remote-tracking branch 'origin/main' (d0e47a5)
- Version bump: patch
- Files changed: 3
- Line changes: +51 / -11
- Scope: This release mainly updates repository files, project dependencies.
## 2.0.4 (2026-04-23)

### Summary

- Bump axios from 1.15.1 to 1.15.2 (ca9f65f)
- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
- Scope: This release mainly updates project dependencies.

## 2.0.5 (2026-04-23)

### Summary

- Merge (a5aca7a)
- Version bump: patch
- Files changed: 2
- Line changes: +5 / -5
- Scope: This release mainly updates project dependencies.
## 2.0.0 (2026-04-23)

### Summary

- PlayFab - Add project disclaimers to all code files that were missing them (5d7c478)
- Version bump: major
- Files changed: 52
- Line changes: +683 / -0
- Scope: This release mainly updates application logic, test coverage.

## 2.0.1 (2026-04-23)

### Summary

- Merge remote-tracking branch 'origin/main' (87ddd01)
- Version bump: patch
- Files changed: 1
- Line changes: +10 / -0
- Scope: This release mainly updates repository files.
## 1.1.0 (2026-04-23)

### Summary

- PlayFab - Add tests for webhook validation and itemWatcher (8a3e7d3)
- Version bump: minor
- Files changed: 2
- Line changes: +237 / -0
- Scope: This release mainly updates test coverage.
## 1.0.3 (2026-04-21)

### Summary

- PlayFab - Add changelog generation and auto-update logic (7188f60)
- Version bump: patch
- Files changed: 2
- Line changes: +86 / -0
- Scope: This release mainly updates CI and workflow automation.
## 1.0.0 (2026-03-02)


### Bug Fixes

* harden item watcher created/updated SSE classification ([a54a42a](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/commit/a54a42a90e6da651fa8cee3ab2d4ab633de428af))
* harden item watcher created/updated SSE classification ([7482a82](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/commit/7482a82ed29a7866021d72cf1b7c63c24a69c7cb))


### Performance Improvements

* parallelize detail enrichment API calls ([1550f5c](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/commit/1550f5c94eb9dd62c5746ff09130239c1e5cdc16))
* parallelize detail enrichment API calls ([1550f5c](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/commit/1550f5c94eb9dd62c5746ff09130239c1e5cdc16))
* parallelize detail enrichment API calls ([ed2aeb8](https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock/commit/ed2aeb8dba2b1582d13bfb3c11b9d464a0b376e8))








































































































