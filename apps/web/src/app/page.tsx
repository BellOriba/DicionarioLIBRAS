import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-6 px-6 py-16">
      <span className="w-fit rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700">
        Sprint 1 — Base Técnica
      </span>
      <h1 className="text-4xl font-semibold tracking-tight text-slate-900">DicionarioLIBRAS</h1>
      <p className="max-w-2xl text-base leading-relaxed text-slate-600">
        Plataforma aberta e 3D de referência para Língua Brasileira de Sinais (LIBRAS): dicionário
        fonológico, atlas das 79 configurações de mão, treinador de datilologia e exportador Anki.
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link
          href="/dicionario"
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Dicionário Fonológico →
        </Link>
        <Link
          href="/atlas-cm"
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Atlas das 79 CMs (3D) →
        </Link>
        <Link
          href="/datilologia"
          className="rounded-lg border border-blue-700 bg-blue-50 px-5 py-2.5 text-sm font-medium text-blue-900 transition hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Datilologia 3D (Treinador) →
        </Link>
        <Link
          href="/player"
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Player 3D (Teste Local) →
        </Link>
      </div>
    </main>
  );
}
