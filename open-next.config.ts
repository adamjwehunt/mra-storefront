import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import { MemoryQueue } from "@opennextjs/cloudflare/overrides/queue/memory-queue";

// Incremental cache: Cloudflare KV, bound as NEXT_INC_CACHE_KV (one namespace
// per environment — see wrangler.jsonc). It stores two things:
//   1. rendered ISR pages (`/products/[handle]`, `/sitemap.xml`)
//   2. the Next data cache behind `unstable_cache(...)` around the Shopify reads
//
// KV over R2: entries are many small JSON blobs read on the hot request path,
// which is exactly KV's read-optimised, globally-replicated profile. R2 suits
// large objects and costs more latency per read. `static-assets-incremental-cache`
// was rejected because it is populated at build time and cannot store on-demand
// ISR renders.
//
// Keys are `<prefix>/<buildId>/<sha256(key)>.<cacheType>`, so every deploy gets a
// fresh key space and no release can serve the previous release's renders.
//
// No tagCache is configured: nothing in the app calls `revalidateTag`, and the
// only `revalidatePath` target (`/cart`) is dynamic, so it has no cache entry.
// Adding tag-driven invalidation would require a tag-cache override first.
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  // Serves a stale page instantly, then re-renders it in the background via the
  // WORKER_SELF_REFERENCE service binding. Without a queue the adapter never
  // refreshes an expired entry, so the catalog would freeze until the next deploy.
  queue: () => new MemoryQueue(),
});
