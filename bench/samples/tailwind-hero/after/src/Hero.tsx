export function Hero() {
  return (
    <section className="bg-stone-950 py-24">
      <h1 className="text-5xl text-amber-300">Invoices, sent on time</h1>
      <span className="rounded-full bg-white/10 px-3 py-1 text-sm">New</span>
      <div className="mt-8 border-t border-stone-700 bg-white p-6 shadow-sm transition-colors hover:bg-stone-50">
        Set a schedule once. The reminders go out by themselves.
      </div>
      <a href="/start" className="mt-6 inline-block rounded-md bg-amber-700 px-4 py-2 text-white">Start a schedule</a>
    </section>
  );
}
