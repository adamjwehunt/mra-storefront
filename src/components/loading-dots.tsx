export function LoadingDots({ label = "Loading" }: { label?: string }) {
  return (
    <div className="loading-dots" role="status" aria-label={label}>
      <i /><i /><i />
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Full-width centered loading state for route-level loading files. */
export function PageLoading({ label = "Loading" }: { label?: string }) {
  return <div className="page-loading" aria-busy="true"><LoadingDots label={label} /></div>;
}
