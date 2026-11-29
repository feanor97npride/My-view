export default function Loading() {
  const block = "mva-shimmer rounded-2xl border border-line";
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-8" aria-busy="true">
      <p role="status" className="sr-only">Carregando…</p>
      <div className={`${block} h-20 w-2/3`} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className={`${block} h-44`} />
        <div className={`${block} h-44`} />
      </div>
    </main>
  );
}
