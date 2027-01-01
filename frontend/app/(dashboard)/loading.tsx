export default function DashboardLoading() {
  return (
    <div
      className="space-y-6 animate-pulse"
      role="status"
      aria-label="Loading dashboard view"
    >
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-slate-200/80 dark:bg-slate-800" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200/60 dark:bg-slate-800/70" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-24 rounded-2xl border border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900"
          />
        ))}
      </div>
      <div className="h-72 rounded-2xl border border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900" />
    </div>
  );
}

