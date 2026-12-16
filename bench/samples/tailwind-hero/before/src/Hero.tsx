export function Hero() {
  return (
    <section className="bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 py-24">
      <h1 className="bg-gradient-to-r from-amber-400 to-rose-500 bg-clip-text text-5xl text-transparent">Invoices, sent on time</h1>
      <span className="animate-pulse rounded-full bg-white/10 px-3 py-1 text-sm">New</span>
      <div className="mt-8 rounded-xl border-l-4 border-emerald-500 bg-white p-6 shadow-lg shadow-cyan-500/40 transition-all hover:-translate-y-1">
        Set a schedule once. The reminders go out by themselves.
      </div>
      <a href="/start" className="mt-6 inline-block rounded-md bg-indigo-600 px-4 py-2 text-white">Start a schedule</a>
    </section>
  );
}
