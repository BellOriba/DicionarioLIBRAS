"use client";

import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";

interface AutocompleteItem {
  variant_code: string;
  gloss: string;
  primary_lemma: string | null;
  grammatical_cat: string;
  definition_pt: string;
  dominant_cm_code: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function toTitleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map((word) =>
      word.length > 0
        ? word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1).toLocaleLowerCase("pt-BR")
        : "",
    )
    .join(" ");
}

interface DictionarySearchBarProps {
  initialQuery?: string;
}

/**
 * Primary search bar following DESIGN.md §6A:
 * 54px height, crisp 1px border, Lucide search icon, `/` keyboard shortcut,
 * and instant autocomplete dropdown positioned at `z-50 pointer-events-auto`
 * safely above <GlobalCanvas>.
 */
export function DictionarySearchBar({ initialQuery = "" }: DictionarySearchBarProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLElement>(null);

  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<AutocompleteItem[]>([]);
  const [open, setOpen] = useState(false);

  // Global `/` or `Ctrl+K` shortcut to focus search bar
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      } else if (!inInput && event.key === "/") {
        event.preventDefault();
        inputRef.current?.focus();
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, []);

  // Debounced live autocomplete against FastAPI `/api/v1/search`
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/v1/search?q=${encodeURIComponent(trimmed)}&limit=6`,
        );
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as { items: AutocompleteItem[] };
        if (!cancelled) {
          setSuggestions(data.items);
        }
      } catch {
        // Silent fallback: user can still submit form directly
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setOpen(false);
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/dicionario?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/dicionario");
    }
  };

  return (
    <search ref={wrapperRef} className="relative block w-full">
      <form
        onSubmit={handleSubmit}
        className="flex h-[54px] w-full items-center rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 shadow-[0_2px_8px_rgba(28,25,23,0.04)] transition focus-within:border-[var(--brand-primary)] focus-within:ring-2 focus-within:ring-[var(--brand-primary)]/15"
      >
        <Search
          className="mr-3 h-5 w-5 shrink-0 text-[var(--text-muted)]"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Buscar sinal por palavra, tema ou configuração de mão..."
          aria-label="Buscar sinal em Libras"
          className="h-full w-full bg-transparent text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <kbd className="mr-2.5 hidden rounded-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)] sm:inline-block">
          /
        </kbd>
        <button
          type="submit"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded bg-[var(--brand-primary)] px-4 text-sm font-medium text-white transition hover:bg-[var(--brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
        >
          <span>Pesquisar</span>
        </button>
      </form>

      {open && suggestions.length > 0 ? (
        <ul
          aria-label="Sugestões de sinais"
          className="pointer-events-auto absolute top-[58px] right-0 left-0 z-50 overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[0_4px_12px_rgba(28,25,23,0.08)]"
        >
          {suggestions.map((item) => (
            <li
              key={item.variant_code}
              className="border-b border-[var(--border-default)] last:border-b-0"
            >
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push(`/dicionario?sign=${encodeURIComponent(item.variant_code)}`);
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-[var(--bg-subtle)]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-semibold text-[var(--text-primary)]">
                      {toTitleCase(item.primary_lemma ?? item.gloss)}
                    </span>
                    <span className="rounded-sm bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
                      {toTitleCase(item.grammatical_cat)}
                    </span>
                  </div>
                  <p className="truncate text-xs text-[var(--text-secondary)]">
                    {item.definition_pt}
                  </p>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </search>
  );
}
