export default function Loading() {
  const block = "mva-shimmer rounded-2xl border border-line";
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8" aria-busy="true">
      <p role="status" className="sr-only">Carregando…</p>
      <div className={`${block} h-56 w-full rounded-[26px]`} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className={`${block} h-64`} />
        <div className={`${block} h-64`} />
      </div>
    </main>
  );
}
