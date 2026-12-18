export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-6 px-6 py-16">
      <span className="w-fit rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
        Sprint 1 — Foundation
      </span>
      <h1 className="text-4xl font-semibold tracking-tight text-white">DicionarioLIBRAS</h1>
      <p className="max-w-2xl text-base leading-relaxed text-zinc-400">
        3D-first Brazilian Sign Language (LIBRAS) dictionary, 79-handshape atlas, hybrid
        fingerspelling trainer, and deterministic Anki exporter.
      </p>
    </main>
  );
}
