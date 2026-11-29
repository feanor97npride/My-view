export default function Loading() {
  const block = "mva-shimmer rounded-2xl border border-line";
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8" aria-busy="true">
      <p role="status" className="sr-only">Carregando…</p>
      <div className={`${block} h-20 w-2/3`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={`${block} h-20`} />
        <div className={`${block} h-20`} />
        <div className={`${block} h-20`} />
        <div className={`${block} h-20`} />
      </div>
      <div className={`${block} h-80 w-full`} />
    </main>
  );
}
