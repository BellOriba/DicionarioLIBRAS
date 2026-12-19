import { ArrowRight, BookMarked, GitCompareArrows, Hand, Keyboard, Search } from "lucide-react";
import Link from "next/link";
import { FeaturedSignCard } from "../components/home/FeaturedSignCard";
import { DictionarySearchBar } from "../components/layout/SearchBar";

const MOST_SEARCHED = [
  { label: "Obrigado", query: "obrigado" },
  { label: "Sábado", query: "sabado" },
  { label: "Aprender", query: "aprender" },
  { label: "Banco", query: "banco" },
  { label: "Ajudar", query: "ajudar" },
  { label: "Ir", query: "ir" },
  { label: "Fui", query: "fui" },
] as const;

const CAPABILITIES = [
  {
    href: "/dicionario",
    title: "Busca Semântica e Fonológica",
    description:
      "Pesquise por palavras em português (inclusive formas verbais irregulares), desambigue acepções e filtre sinais por Configuração de Mão, Ponto de Articulação e Movimento.",
    icon: Search,
  },
  {
    href: "/atlas-cm",
    title: "Atlas das 79 Configurações de Mão",
    description:
      "Consulte o inventário canônico de configurações de mão da Libras com inspeção interativa em 3D, agrupamento taxonômico e códigos padronizados.",
    icon: Hand,
  },
  {
    href: "/datilologia",
    title: "Treino de Datilologia 3D",
    description:
      "Soletre qualquer palavra ou frase com o alfabeto manual completo (letras estáticas e dinâmicas como H, J, K, X, Y, Z) e pratique leitura visual no quiz.",
    icon: Keyboard,
  },
  {
    href: "/dicionario?q=sabado",
    title: "Pares Mínimos e Transcrição",
    description:
      "Compare sinais que diferem em exatamente um parâmetro fonológico (como Sábado e Aprender) e consulte a transcrição fonológica em HamNoSys e SiGML.",
    icon: GitCompareArrows,
  },
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-8 sm:px-8 sm:py-10">
      {/* Search-first band above the fold (Priberam-inspired) */}
      <section aria-label="Pesquisa no dicionário" className="flex flex-col gap-4">
        <DictionarySearchBar />

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Mais pesquisados:
          </span>
          {MOST_SEARCHED.map((item) => (
            <Link
              key={item.query}
              href={`/dicionario?q=${encodeURIComponent(item.query)}`}
              className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--brand-primary)] transition hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Two-column editorial introduction + Featured Sign card with live 3D viewer */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Sinalário Livre
            </h1>
            <p className="mt-1 text-sm font-medium text-[var(--text-secondary)]">
              Dicionário Fonológico e Semântico de Libras em 3D
            </p>
          </div>

          <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--text-primary)]">
            <div className="flex items-start gap-2.5">
              <BookMarked
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div>
                <p className="font-medium text-[var(--text-primary)]">Consulta online gratuita</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Catálogo linguístico com 79 Configurações de Mão canônicas, visualização em 3D,
                  busca reversa por parâmetros fonológicos e transcrição em HamNoSys e SiGML.
                </p>
              </div>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            O <strong className="font-semibold text-[var(--text-primary)]">Sinalário Livre</strong>{" "}
            é um dicionário de referência dedicado à Língua Brasileira de Sinais (Libras). Cada
            verbete reúne definição, acepções desambiguadas, variantes regionais, notas de
            iconicidade e visualização tridimensional com controle de velocidade, ângulos de câmera
            e modo canhoto.
          </p>

          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            A pesquisa foi desenhada para consulta rápida por estudantes, intérpretes, pesquisadores
            e usuários surdos: digite um termo em português ou explore o léxico diretamente pelos
            seus parâmetros fonológicos.
          </p>
        </div>

        {/* Featured Sign Card ("Sinal em Destaque") with live 3D animation */}
        <aside className="lg:col-span-5" aria-label="Sinal em destaque">
          <FeaturedSignCard />
        </aside>
      </section>

      {/* Capabilities overview ("O que se encontra no Sinalário Livre") */}
      <section aria-labelledby="capabilities-heading" className="flex flex-col gap-4">
        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-2.5">
          <h2
            id="capabilities-heading"
            className="text-sm font-semibold text-[var(--text-primary)]"
          >
            O que se encontra no Sinalário Livre
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <Link
                key={cap.href}
                href={cap.href}
                className="group flex flex-col gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 transition hover:border-[var(--brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className="h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                      {cap.title}
                    </h3>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--brand-primary)]"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {cap.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
