# Plan: Worker list pagination with infinite scroll

## Goal

Add true infinite scroll to the worker search page (`packages/ui/app/workers/page.tsx`) so additional pages load automatically as the user scrolls, while retaining manual "Load more" fallback and resetting pagination on filter changes.

## Current state

- Page fetches `/api/v1/workers/search` with `page=1` and increasing `limit`.
- `hasNextPage` from response meta controls "Load more pros" button.
- Filters reset `limit` to `PAGE_SIZE`.

## Changes

1. Add a sentinel element (`ref`) at the bottom of the worker results grid.
2. Use `IntersectionObserver` to trigger `setLimit((v) => v + PAGE_SIZE)` when sentinel enters viewport and `hasNextPage` is true and not fetching.
3. Guard against duplicate triggers with a `loadingMore`/`isFetching` check; disconnect on unmount.
4. Keep "Load more" button as fallback (hidden or retained) and loading indicator/spinner.
5. Ensure filter changes reset limit and cancel in-flight infinite loads.
6. Add smooth scroll anchoring? No; preserve scroll position.
7. Accessibility: `aria-live` region for "Loading more professionals".

## Files

- `packages/ui/app/workers/page.tsx`

## Validation

- `yarn workspace @mistripe/ui lint` and `tsc --noEmit`.
- Manual: scroll loads next page; filters reset; no duplicate fetches.
