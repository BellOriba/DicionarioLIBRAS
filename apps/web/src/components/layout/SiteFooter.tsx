import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[var(--border-default)] bg-[#1c1917] text-[#e7e5e4]">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-12 sm:px-8">
        <div className="sm:col-span-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-[var(--bg-page)] p-1">
              <img
                src="/logo-sinalario.svg"
                alt=""
                aria-hidden="true"
                width={22}
                height={24}
                className="h-full w-auto"
              />
            </span>
            <p className="font-display text-lg font-bold text-white">Sinalário Livre</p>
          </div>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#a8a29e]">
            Dicionário de referência em Língua Brasileira de Sinais (Libras) com visualização
            tridimensional, consulta em português, busca por parâmetros fonológicos e transcrição em
            HamNoSys e SiGML.
          </p>
        </div>

        <div className="sm:col-span-3">
          <h2 className="font-display text-sm font-semibold text-white">Consulta</h2>
          <ul className="mt-2.5 space-y-1.5 text-xs text-[#a8a29e]">
            <li>
              <Link href="/" className="hover:text-white">
                Início
              </Link>
            </li>
            <li>
              <Link href="/dicionario" className="hover:text-white">
                Dicionário de Libras
              </Link>
            </li>
            <li>
              <Link href="/atlas-cm" className="hover:text-white">
                Atlas das Configurações de Mão
              </Link>
            </li>
          </ul>
        </div>

        <div className="sm:col-span-3">
          <h2 className="font-display text-sm font-semibold text-white">Recursos de Estudo</h2>
          <ul className="mt-2.5 space-y-1.5 text-xs text-[#a8a29e]">
            <li>
              <Link href="/player" className="hover:text-white">
                Visualizador 3D (Temporário/DEV)
              </Link>
            </li>
            <li>
              <Link href="/datilologia" className="hover:text-white">
                Treinador de Datilologia
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#292524] py-4 text-center text-xs text-[#78716c]">
        Sinalário Livre — Dicionário de Referência em Língua Brasileira de Sinais
      </div>
    </footer>
  );
}
