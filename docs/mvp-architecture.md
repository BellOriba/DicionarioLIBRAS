# Especificação Técnica do MVP — Plataforma 3D de LIBRAS (v2 — Revisada)

Este documento define a arquitetura de engenharia, modelagem de dados, contratos técnicos, política de licenciamento e plano de execução do **MVP (Fase 1)** da plataforma. O objetivo do MVP é entregar uma base sólida, performática, linguisticamente rigorosa e extensível — já preparada para acoplar o **Shazam de LIBRAS** e o **Espelho Inteligente** nas fases seguintes sem refatoração estrutural.

---

## 1. Escopo Fechado do MVP

### O que ENTRA no MVP
1. **Motor 3D Reutilizável (`@libras/avatar-engine`):** Avatar *clay* cinza detalhado em **glTF 2.0 (`.glb`) puro** (seguindo convenção de nomes de ossos VRM 1.0, sem dependência de `@pixiv/three-vrm`), adaptado de malha base aberta (ex.: MPFB2/MakeHuman ou SMPL-X), com submeshes separadas (`head`, `torso`, `leftHand`, `rightHand`), 15 ossos/mão, 52 blendshapes faciais ARKit, câmera em 1ª pessoa, controle de velocidade, *Motion Trail* determinístico, modo canhoto e suporte a múltiplos avatares num único contexto WebGL.
2. **Atlas Interativo das Configurações de Mão (CM):** Documentação completa (base 79 CMs de Faria-Nascimento com mapeamento cruzado para Ferreira-Brito 46, Pimenta 61, Tanya Felipe 64 e Libras SignBank UFSC), visualização 3D giratória, comparação lado a lado e biblioteca de poses reutilizável.
3. **Treinador de Datilologia 3D (Híbrido):** Geração procedural de qualquer palavra/frase soletrada combinando **21 poses estáticas + 6 micro-animações intrínsecas (`H`, `J`, `K`, `X`, `Z`, `Ç`) + regra de deslocamento/repetição para letras dobradas (`RR`, `SS`)**, velocidade ajustável e modo treino/quiz com feedback 100% visual.
4. **Dicionário Fonológico & Semântico + Busca Reversa:** Busca em português (com normalização sem acentos, stemmer + tabela oculta de verbos/formas irregulares, desambiguação por acepção, sinônimos e definições curtas via `ptwiktionary`/OpenWordnet-PT), filtro por região (`UF`/localidade), busca reversa por parâmetros fonológicos (CM, PA, Movimento, Orientação, ENM), cálculo exato de **Pares Mínimos** e exportação/visualização determinística em **HamNoSys** e **SiGML (XML validado contra `sigml.dtd`)**.
5. **Bootstrap de Sinais-Semente + Curadoria Mínima:** Pipeline CLI desacoplado (módulo GPL-3.0 separado) para retargeting de animações do VLibras, focado num lote inicial curado de **50 a 100 sinais-semente** de alta qualidade (com metadados fonológicos completos, revisão por sinalizadores surdos e admin/CLI mínimo de curadoria).
6. **Integração Anki Universal:** Exportação de listas/decks em `.apkg` via `genanki` determinístico com vídeos **MP4 (H.264, `yuv420p`, `+faststart`, sem áudio)** pré-renderizados e cacheados em R2/S3 (compatíveis com Anki Desktop, AnkiWeb, AnkiDroid e **AnkiMobile/iOS**) + envio via **AnkiConnect** com fluxo guiado de setup e fallback automático para `.apkg`.

### O que NÃO entra no MVP (fica para Fases 2–4)
* Captura *Video-to-3D MoCap* (SMPLer-X + WiLoR) e Wiki colaborativa pública aberta.
* Webcam (*Shazam de LIBRAS* e *Espelho Inteligente*) — porém o banco já nasce estruturado com tabela dedicada `sign_pose_embeddings` e `keypoints_url` para receber os embeddings e séries temporais DTW sem migração destrutiva.
* Co-articulação neural de frases longas e SignWriting (FSW).

---

## 2. Estrutura do Monorepo e Isolamento de Licenças

### 2.1. Política de Licenciamento por Camada
Para evitar contaminação *copyleft* entre o código da plataforma, os dados lexicais e o bootstrap do VLibras, as licenças são **isoladas por camada**:

| Camada / Módulo | Licença | Observação Jurídica e Atribuição |
| :--- | :---: | :--- |
| **Core da Plataforma** (`apps/web`, `apps/api`, `packages/*`) | **MIT / Apache-2.0** | Código 100% open-source desacoplado de dependências GPL. |
| **Módulo/Repo VLibras Importer & Assets Derivados** (`vlibras-importer` separado) | **GPL-3.0** | `vlibras-dictionary-sources` (LAViD/UFPB) e `bpy` (Blender) são **GPL-3.0**. Mantidos em repositório/pacote CLI separado; assets retargetados e vídeos derivados mantêm créditos ao LAViD/UFPB e aviso GPL-3.0. |
| **Definições e Lemas (`ptwiktionary` via Kaikki.org)** | **CC-BY-SA 4.0** | Atribuição visível no rodapé, na API e nos metadados de decks exportados. |
| **Sinônimos / Synsets (OpenWordnet-PT)** | **CC-BY 4.0** | Compatível com atribuição simples; armazenado com `lexical_license = 'CC-BY-4.0'`. |
| **Pacotes `.apkg` Exportados** | **Por camada / Atribuição explícita** | Notas CC-BY-SA 4.0 e vídeos derivados de VLibras (GPL-3.0) carregam aviso de licença por arquivo/camada no template do deck (ou bundle distribuído sob `GPL-3.0-only` preservando créditos CC-BY-SA 4.0, compatibilidade unilateral permitida pela Creative Commons). |

### 2.2. Estrutura do Monorepo (Core MIT/Apache-2.0)

```text
libras-platform/
├── apps/
│   ├── web/                          # Next.js (App Router) + TypeScript + Tailwind
│   │   ├── src/app/                  # Rotas: /dicionario, /atlas-cm, /datilologia, /anki, /admin
│   │   ├── src/components/avatar/    # Wrapper R3F, <GlobalCanvas>, <View>, CameraPresets, Line2 Trail
│   │   └── src/lib/anki-connect.ts   # Cliente AnkiConnect + wizard de CORS + fallback .apkg
│   └── api/                          # FastAPI (Python 3.12+)
│       ├── app/routers/              # /signs, /handshapes, /search, /anki, /sigml, /admin
│       ├── app/services/
│       │   ├── phonology_converter.py # Conversor determinístico JSON v1.1 <-> HamNoSys <-> SiGML (DTD)
│       │   ├── minimal_pairs.py      # Cálculo exato de distância fonológica discreta
│       │   ├── anki_exporter.py      # Gerador .apkg determinístico via genanki
│       │   └── auth.py               # RBAC mínimo para curadores/linguistas
│       ├── app/workers/              # Workers assíncronos ARQ (Redis): exportação .apkg e render MP4
│       └── app/db/                   # SQLAlchemy 2.0 + Alembic migrations
├── packages/
│   ├── avatar-engine/                # Lógica pura Three.js/R3F + loader .glb + 2-Bone Analytical IK
│   └── phonology-schema/             # JSON Schema v1.1 / Zod + tipos TS compartilhados
├── pipelines/
│   ├── lexical-enrichment/           # Ingestão/filtragem de ptwiktionary (Kaikki.org) + OpenWordnet-PT
│   ├── media-renderer/               # Pré-renderização offline determinística (thumbnails WebP + MP4 H.264)
│   └── handshape-poses/              # Biblioteca versionada em JSON das 79 CMs + 6 micro-animações
├── assets/
│   └── avatar/                       # Modelo base avatar_clay_v1.glb (glTF 2.0 puro) + poses padrão
└── docker-compose.yml                # PostgreSQL (pgvector) + Redis + MinIO (S3 local)

# Repositório separado (GPL-3.0):
# libras-vlibras-importer/            # CLI Python/Blender headless (bpy) para retargeting do VLibras
```

### 2.3. Infraestrutura, Redis, Auth/RBAC, Acessibilidade e LGPD
* **Papel do Redis:** Broker de fila assíncrona (**ARQ** ou **Celery**) para geração de pacotes `.apkg` grandes e renderização sob demanda de clipes MP4 (retornando `202 Accepted` + polling/SSE sem bloquear o FastAPI), além de cache de resultados de busca frequentes e rate limiting.
* **Auth / RBAC Mínimo:**
  * **Estudantes (MVP):** Acesso 100% anônimo sem cadastro obrigatório; progresso de treino, listas para Anki e preferência de mão dominante (canhoto/destro) ficam em `localStorage`.
  * **Curadores / Linguistas / Revisores Surdos (`/admin`):** Autenticação simples (JWT/session cookie) com papéis `editor` (cria/edita `draft`/`reviewed`) e `deaf_reviewer` (único papel autorizado a promover `review_status = 'verified_deaf'`), garantindo governança editorial com a comunidade surda desde o lote inicial.
* **Acessibilidade (WCAG AA + L1 LIBRAS):** Interface planejada para usuários surdos como língua primária (L1): **todo feedback (quiz de datilologia, validação de formulários, erros de exportação) é 100% visual** (sem dependência de alertas sonoros), com suporte a contraste alto, navegação por teclado nos controles do player 3D e textos curtos/diretos em português.
* **Privacidade e LGPD:** No MVP não há coleta de PII de estudantes; na Fase 2 (Shazam/Espelho), o **MediaPipe rodará 100% client-side no browser** — apenas sequências numéricas anônimas de landmarks/embeddings são enviadas à API, nunca frames de vídeo ou imagens biométricas do rosto.

---

## 3. Modelagem do Banco de Dados (PostgreSQL + `pgvector`)

O banco combina **dados relacionais rigorosos** (com integridade referencial, `CHECK` constraints e índices individuais para `BitmapAnd`), **JSONB** (para a árvore completa da notação fonológica v1.1) e **`pgvector`** (preparado em tabela dedicada para a Fase 2).

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;  -- Busca fuzzy/parcial em português
CREATE EXTENSION IF NOT EXISTS unaccent; -- Normalização de acentos na busca

-- Wrapper IMMUTABLE obrigatório para índices funcionais com unaccent() no PostgreSQL
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
RETURNS text
LANGUAGE sql
IMMUTABLE PARALLEL SAFE STRICT
SET search_path = ''
AS $$
    SELECT public.unaccent('public.unaccent', $1);
$$;

-- Configuração de Full-Text Search em Português com remoção de acentos
CREATE TEXT SEARCH CONFIGURATION portuguese_unaccent (COPY = portuguese);
ALTER TEXT SEARCH CONFIGURATION portuguese_unaccent
    ALTER MAPPING FOR hword, hword_part, word
    WITH unaccent, portuguese_stem;

-- 1. Inventário Canônico de Configurações de Mão (79 CMs)
CREATE TABLE handshapes (
    id               SERIAL PRIMARY KEY,
    code             VARCHAR(32) UNIQUE NOT NULL,   -- ex: "CM_01_A", "CM_42_B_CURV"
    family           VARCHAR(64) NOT NULL,          -- ex: "punho_fechado", "dedos_estendidos"
    label_pt         VARCHAR(128) NOT NULL,
    ref_brito_46     VARCHAR(32),                   -- Equivalência Ferreira-Brito (1995)
    ref_pimenta_61   VARCHAR(32),                   -- Equivalência Pimenta (61)
    ref_felipe_64    VARCHAR(32),                   -- Equivalência Tanya Felipe (2005)
    ref_faria_79     VARCHAR(32),                   -- Equivalência Faria-Nascimento (2009)
    ref_signbank_ufsc VARCHAR(64),                  -- Equivalência Libras SignBank / Corpus UFSC
    hamnosys_symbol  TEXT NOT NULL,                 -- Tags SiGML/HamNoSys (base + modificadores)
    pose_json        JSONB NOT NULL,                -- 15 quatérnios dos ossos dos dedos (VRM 1.0)
    thumbnail_url    TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Conceitos / Acepções Semânticas (Unidade central que desambigua PT <-> LIBRAS)
CREATE TABLE concepts (
    id              SERIAL PRIMARY KEY,
    gloss           VARCHAR(128) UNIQUE NOT NULL,   -- ex: "BANCO_ASSENTO", "BANCO_FINANCEIRO", "OBRIGADO"
    grammatical_cat VARCHAR(64) NOT NULL CHECK (
        grammatical_cat IN (
            'substantivo', 'verbo_simples', 'verbo_direcional', 'verbo_espacial',
            'adjetivo', 'adverbio', 'pronome', 'numeral', 'classificador',
            'sinal_composto', 'expressao', 'interjeicao', 'conjuncao'
        )
    ),
    semantic_domain VARCHAR(64),                    -- cumprimentos, familia, financas, tecnologia...
    definition_pt   TEXT NOT NULL,                  -- Definição curta e direta da acepção (1–2 linhas)
    usage_examples  JSONB NOT NULL DEFAULT '[]',    -- [{"pt": "Sentei no banco.", "gloss": "EU SENTAR BANCO"}]
    iconicity_note  TEXT,                           -- Motivação visual/mnemônico do sinal em LIBRAS
    cultural_note   TEXT,                           -- Notas pragmáticas e de cultura surda
    lexical_source  VARCHAR(64) NOT NULL DEFAULT 'manual', -- "ptwiktionary_kaikki", "openwordnet_pt", "manual"
    lexical_license VARCHAR(64) NOT NULL DEFAULT 'CC-BY-SA-4.0',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2b. Relação N:N entre Palavras/Sinônimos em Português e Acepções (Conceitos)
CREATE TABLE concept_lemmas (
    id              SERIAL PRIMARY KEY,
    concept_id      INT NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    lemma_pt        VARCHAR(128) NOT NULL,          -- Forma canônica (singular / infinitivo)
    is_primary      BOOLEAN NOT NULL DEFAULT FALSE, -- Palavra principal exibida no título do card
    sense_rank      SMALLINT NOT NULL DEFAULT 1 CHECK (sense_rank >= 1)
);

-- 2c. Tabela Oculta de Formas Irregulares em Português (resolve "fui" -> "ir", "fiz" -> "fazer")
-- Populada na ingestão apenas quando stem(form) != stem(lemma)
CREATE TABLE pt_irregular_forms (
    id              SERIAL PRIMARY KEY,
    lemma_pt        VARCHAR(128) NOT NULL,
    inflected_form  VARCHAR(128) NOT NULL,
    UNIQUE (lemma_pt, inflected_form)
);

-- 3. Variantes de Sinais (Permite múltiplas variações regionais/locais por conceito)
CREATE TABLE sign_variants (
    id                  SERIAL PRIMARY KEY,
    concept_id          INT NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    variant_code        VARCHAR(64) UNIQUE NOT NULL, -- ex: "OBRIGADO_BR_STD", "LARANJA_SP"
    regions             VARCHAR(8)[] NOT NULL CHECK (cardinality(regions) > 0), -- ex: {"BR"} ou {"SP", "MG"}
    locality            VARCHAR(128),                -- Município/comunidade opcional (ex: "Curitiba", "INES-RJ")
    register            VARCHAR(32) NOT NULL DEFAULT 'padrao' CHECK (
        register IN ('padrao', 'informal', 'giria', 'formal', 'tecnico', 'historico')
    ),
    is_primary          BOOLEAN NOT NULL DEFAULT FALSE,

    -- Parâmetros Fonológicos Indexáveis (para Busca Reversa instantânea e Pares Mínimos exatos)
    dominant_cm_start   INT NOT NULL REFERENCES handshapes(id),
    dominant_cm_end     INT REFERENCES handshapes(id),
    non_dom_cm_start    INT REFERENCES handshapes(id),
    non_dom_cm_end      INT REFERENCES handshapes(id),
    handedness          VARCHAR(16) NOT NULL CHECK (handedness IN ('one_hand', 'two_sym', 'two_asym')),
    location_primary    VARCHAR(64) NOT NULL,        -- ex: "testa", "queixo", "espaco_neutro"
    movement_type       VARCHAR(64) NOT NULL,        -- ex: "retilineo", "circular", "interno"
    palm_orientation    VARCHAR(32) NOT NULL,        -- ex: "para_corpo", "para_baixo", ...
    nmf_tags            TEXT[] NOT NULL DEFAULT '{}', -- ex: {"sobrancelha_franzida", "aceno_cabeca"}

    -- Notação Completa Determinística (Single Source of Truth — Schema v1.1)
    phonology_json      JSONB NOT NULL,
    hamnosys_str        TEXT NOT NULL,               -- Gerado automaticamente do phonology_json
    sigml_xml           TEXT NOT NULL,               -- Gerado e validado via sigml.dtd

    -- Assets 3D e Mídia
    animation_url       TEXT NOT NULL,               -- URL no R2/S3 (.glb quantizado INT16 ou .anim.bin)
    duration_ms         INT NOT NULL CHECK (duration_ms > 0),
    thumbnail_url       TEXT,                        -- Thumbnail WebP pré-renderizada
    mp4_preview_url     TEXT,                        -- MP4 H.264 (yuv420p, +faststart) para Anki/Preview
    keypoints_url       TEXT,                        -- Fase 2: série temporal T x D (MediaPipe) para DTW
    source_origin       VARCHAR(64) NOT NULL,        -- "vlibras_gpl", "procedural", "mocap_v1"
    source_license      VARCHAR(64) NOT NULL,        -- "GPL-3.0", "CC-BY-4.0", "MIT"
    review_status       VARCHAR(32) NOT NULL DEFAULT 'draft' CHECK (
        review_status IN ('draft', 'reviewed', 'verified_deaf')
    ),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Embeddings de Pose (Tabela separada para Fase 2 — suporta versionamento e espelhamento)
-- Índice HNSW será criado na migração da Fase 2 após carga dos embeddings
CREATE TABLE sign_pose_embeddings (
    id              SERIAL PRIMARY KEY,
    sign_variant_id INT NOT NULL REFERENCES sign_variants(id) ON DELETE CASCADE,
    model_version   VARCHAR(32) NOT NULL,            -- ex: "mediapipe_pose_enc_v1"
    mirrored        BOOLEAN NOT NULL DEFAULT FALSE,  -- FALSE = destro, TRUE = canhoto espelhado
    embedding       vector(256) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (sign_variant_id, model_version, mirrored)
);

-- Unicidade normalizada e garantia de apenas 1 primário por conceito
CREATE UNIQUE INDEX uq_concept_lemmas_norm
    ON concept_lemmas (concept_id, lower(trim(lemma_pt)));
CREATE UNIQUE INDEX uq_concept_lemmas_primary
    ON concept_lemmas (concept_id) WHERE is_primary = TRUE;
CREATE UNIQUE INDEX uq_sign_variants_primary
    ON sign_variants (concept_id) WHERE is_primary = TRUE;

-- Índices de Busca em Português (sem acentos via immutable_unaccent + portuguese_unaccent)
CREATE INDEX idx_lemmas_trgm
    ON concept_lemmas USING GIN (immutable_unaccent(lower(lemma_pt)) gin_trgm_ops);
CREATE INDEX idx_lemmas_fts
    ON concept_lemmas USING GIN (to_tsvector('portuguese_unaccent', lemma_pt));
CREATE INDEX idx_concepts_def_fts
    ON concepts USING GIN (to_tsvector('portuguese_unaccent', definition_pt));
CREATE INDEX idx_irregular_forms_lookup
    ON pt_irregular_forms (immutable_unaccent(lower(inflected_form)));

-- Índices de FKs e Busca Reversa Fonológica (individuais para BitmapAnd no Postgres)
CREATE INDEX idx_variants_concept_id       ON sign_variants (concept_id);
CREATE INDEX idx_variants_review_status    ON sign_variants (review_status);
CREATE INDEX idx_variants_dom_cm_start     ON sign_variants (dominant_cm_start);
CREATE INDEX idx_variants_dom_cm_end       ON sign_variants (dominant_cm_end);
CREATE INDEX idx_variants_nondom_cm_start  ON sign_variants (non_dom_cm_start);
CREATE INDEX idx_variants_nondom_cm_end    ON sign_variants (non_dom_cm_end);
CREATE INDEX idx_variants_location         ON sign_variants (location_primary);
CREATE INDEX idx_variants_movement         ON sign_variants (movement_type);
CREATE INDEX idx_variants_palm_orientation ON sign_variants (palm_orientation);
CREATE INDEX idx_variants_handedness       ON sign_variants (handedness);
CREATE INDEX idx_variants_regions          ON sign_variants USING GIN (regions);
CREATE INDEX idx_variants_nmf_tags         ON sign_variants USING GIN (nmf_tags);
```

> [!NOTE]
> **Por que Pares Mínimos usam cálculo discreto exato em vez de HNSW cosseno:** Um par mínimo em LIBRAS é definido por **exatamente 1 parâmetro fonológico distinto** (ex.: mesma CM, mesmo Movimento e Orientação, mas PA diferente). Busca aproximada por cosseno (ANN/HNSW) pode perder pares mínimos reais e sofre com *post-filtering* ao filtrar por `review_status`. Para o volume de sinais de uma língua natural (50 a 15.000 sinais), o cálculo exato em SQL sobre as colunas discretas indexadas (ou `bit(N)` + distância de Hamming no `minimal_pairs.py`) é determinístico, linguisticamente fiel e roda em < 5 ms.

### 3.1. Modelagem Semântica e Pipeline de Enriquecimento Lexical (`pipelines/lexical-enrichment/`)

A relação entre **Português** e **LIBRAS** é **N:N mediada por Acepção (`concepts`)**:
* **Polissemia (1 palavra PT ➔ N sinais LIBRAS):** `"banco"` retorna `BANCO_ASSENTO` e `BANCO_FINANCEIRO`, cada um com definição curta e sinal distinto.
* **Sinonímia (N palavras PT ➔ 1 sinal LIBRAS):** `"ajudar"`, `"auxiliar"` e `"apoiar"` apontam para o mesmo conceito `AJUDAR`.
* **Uso bilíngue (LIBRAS ➔ Português):** estudantes surdos que consultam um sinal veem uma definição curta e direta em português sem sair da plataforma.

#### O que entra vs. O que é descartado do Verbete

| Campo / Dado | Status | Uso na Plataforma |
| :--- | :---: | :--- |
| **Definição curta (`definition_pt`)** | **Necessário** | Desambiguar polissemia na busca, exibir no verbete e no verso do card Anki (1–2 linhas). |
| **Lemas e sinônimos (`concept_lemmas`)** | **Necessário** | Busca em PT com `is_primary` e `sense_rank`. |
| **Formas irregulares (`pt_irregular_forms`)** | **Necessário (oculto)** | Indexa apenas flexões onde `stem(form) != stem(lemma)` (ex.: *"fui"* → `ir`, *"fiz"* → `fazer`, *"trouxe"* → `trazer`), sem exibir tabelas de conjugação na UI. |
| **Classe gramatical (`grammatical_cat`)** | **Necessário** | Distinção linguística de LIBRAS (*verbo simples*, *verbo direcional*, *verbo espacial*, *classificador*). |
| **Exemplos (`usage_examples`) e Notas (`iconicity_note`, `cultural_note`)** | **Necessário** | Contexto de uso (PT + glosa) e motivação visual/cultural de LIBRAS. |
| **Divisão silábica, IPA/pronúncia PT, etimologia grega/latina, tabelas completas de conjugação, fotos enciclopédicas** | **Não-necessário** | Descartados na ingestão para evitar ruído e foco indevido na ortografia/fonética do português. |

#### Fontes Abertas e Regras de Ingestão
> [!IMPORTANT]
> **Proibição legal:** Nunca fazer *scraping* de dicionários proprietários (Priberam, Michaelis, Houaiss, Dicio).

1. **Wikcionário em Português via Kaikki.org (`kaikki.org/ptwiktionary/` — CC-BY-SA 4.0):**
   * **Atenção ao dump correto:** Usar o dump do **`ptwiktionary`** (`raw-wiktextract-data` em português) — **nunca** `kaikki.org-dictionary-Portuguese.jsonl`, pois esse arquivo vem do *English Wiktionary* e traz definições (`glosses`) em inglês.
   * **Extração e filtros obrigatórios:**
     * Extrair `word`, `pos`, `senses[].glosses[0]` e `senses[].synonyms` (parseando cada item como objeto `{ "word": "...", "sense": "...", "tags": [...] }`, além de `entry.synonyms` na raiz quando presente).
     * **Filtrar `tags`:** descartar sentidos marcados como `form-of`, `alt-of`, `obsolete`, `archaic` e priorizar `pt-BR` sobre `Portugal`.
     * **Flexões irregulares:** em vez de descartar 100% de `forms`, rodar o stemmer `portuguese` e salvar em `pt_irregular_forms` apenas as formas onde `stem(form) != stem(lemma)`.
     * **Curadoria de `grammatical_cat`:** o `pos` do Wikcionário (`verb`, `noun`) é importado como rascunho; a distinção `verbo_simples` / `verbo_direcional` / `verbo_espacial` é refinada pela curadoria linguística no `/admin`.
2. **OpenWordnet-PT (`CC-BY 4.0`):**
   * Camada complementar de *synsets* para sugerir sinônimos por acepção. Como não existe ID compartilhado entre `ptwiktionary` e OpenWordnet-PT, o pipeline gera candidatos ranqueados por similaridade de glosa para **validação humana na curadoria**, evitando misturar acepções distintas.

---

## 4. Especificação do Schema JSON Fonológico v1.1 ↔ HamNoSys / SiGML

O backend armazena o **JSON Fonológico v1.1** (segmental, bimanual e com composição simultânea/sequencial). O módulo `phonology_converter.py` traduz deterministicamente JSON → HamNoSys/SiGML usando uma **tabela canônica de mapeamento/omissão de modificadores** (garantindo *round-trip* fiel) e valida todo XML gerado contra o **`sigml.dtd` oficial (JASigning)** na suíte de CI.

### Principais recursos do Schema v1.1
* **Estrutura segmental (`segments: [...]`):** suporta sinais com múltiplos contatos/locações (ex.: `SURDO` — orelha → boca) e sinais compostos (ex.: `ESCOLA` — `CASA` + `ESTUDAR`).
* **Bimanual completo:** modela `dominant_hand` e `non_dominant_hand` (ambas com `handshape_start`/`handshape_end` e `orientation_start`/`orientation_end`), além de `symmetry` (`none`, `mirror`, `alternating`, `asymmetric`) e contato entre mãos.
* **Movimento `sequential` vs. `simultaneous`:** permite combinar trajetória espacial + movimento interno simultâneos (ex.: `CHOVER`, `ESCREVER`).
* **ENMs completas:** inclui `eyebrows`, `eyes`, `eye_gaze`, `head_movement`, `shoulders`, `cheeks`, `mouth_gesture` (gesto bucal lexical/gramatical, ex.: `GORDO`/`MAGRO`) separado de `mouthing` (articulação labial do português convertida para **SAMPA** via módulo G2P PT-BR → SAMPA).

### Exemplo Concreto (Sinal: `OBRIGADO` — variante padrão)

**1. JSON Fonológico v1.1 (`phonology_json`):**
```json
{
  "schema_version": "1.1",
  "gloss": "OBRIGADO",
  "symmetry": "none",
  "segments": [
    {
      "dominant_hand": {
        "handshape_start": { "cm_code": "CM_B_FLAT", "hamnosys_tags": ["hamflathand"] },
        "handshape_end": null,
        "orientation_start": { "extended_finger_dir": "hamextfingeru", "palm_dir": "hampalmd" },
        "orientation_end": null
      },
      "non_dominant_hand": null,
      "location": {
        "body_anchor": "hamforehead",
        "contact": "hamtouch",
        "side": "center"
      },
      "movement": {
        "mode": "sequential",
        "items": [
          { "type": "straight", "direction": "hammoveo", "size": "normal", "repeat": 1, "speed": "normal" }
        ]
      }
    }
  ],
  "non_manual": {
    "eyebrows": "neutral",
    "eyes": "neutral",
    "eye_gaze": "forward",
    "head_movement": "NO",
    "shoulders": "neutral",
    "cheeks": "neutral",
    "mouth_gesture": null,
    "mouthing_pt": "obrigado",
    "mouthing_sampa": "o.b4i.ga.du"
  }
}
```

**2. Saída Gerada Automaticamente em SiGML (validada contra `sigml.dtd`):**
```xml
<sigml>
  <hns_sign gloss="OBRIGADO">
    <hamnosys_nonmanual>
      <hnm_head tag="NO"/>
      <hnm_mouthpicture picture="o.b4i.ga.du"/>
    </hamnosys_nonmanual>
    <hamnosys_manual>
      <hamflathand/>
      <hamextfingeru/>
      <hampalmd/>
      <hamforehead/>
      <hamtouch/>
      <hammoveo/>
    </hamnosys_manual>
  </hns_sign>
</sigml>
```

> [!NOTE]
> **Rigor do DTD SiGML/JASigning:** Usa `<hamflathand/>` (não `<hamflat/>`), `<hampalmd/>` (no HamNoSys 4.0 a orientação da palma usa apenas as 8 direções no plano perpendicular ao eixo dos dedos: `u/ur/r/dr/d/dl/l/ul`), `<hnm_head tag="NO"/>` conforme tabela do DTD (`NO` = nod, `SH` = shake) e transcrição fonética **SAMPA** em `<hnm_mouthpicture>`.

---

## 5. Contrato Técnico do Rig 3D e Engine (Three.js / R3F)

### 5.1. Requisitos do Modelo Base (`avatar_clay_v1.glb` — glTF 2.0 puro)
Decisão fechada: o runtime usa **glTF 2.0 (`.glb`) puro** seguindo a convenção de nomes de ossos VRM 1.0 (sem `.vrm` estrito nem `@pixiv/three-vrm`), evitando violações do schema VRM (como ausência de pernas ou `lowerArmTwist`) e eliminando conflitos com clonagem de esqueletos.
* **Malha Base Adaptada:** Construída a partir de malha aberta anatomicamente limpa (ex.: **MPFB2/MakeHuman** ou **SMPL-X**), otimizada para 18k–25k triângulos (densidade concentrada em mãos e rosto), corpo superior + quadris, dividida em **submeshes separadas (`head`, `torso`, `leftHand`, `rightHand`)** para permitir ocultar a cabeça em 1ª pessoa e destacar mãos/PA independentemente.
* **Material *Clay*:** `MeshStandardMaterial` leve em cinza médio (`#b8bcc4`), rugosidade ~0.65 e **Fresnel rim light** suave para destacar a silhueta dos dedos em frente ao tronco.
* **Hierarquia de Ossos (convenção VRM 1.0 + auxiliares):**
  * `hips` → `spine` → `chest` → `upperChest` → `neck` → `head` (com `leftEye` e `rightEye` móveis).
  * `leftShoulder` / `rightShoulder` (clavículas) → `upperArm` → `lowerArm` + **`lowerArmTwist`** (osso auxiliar dirigido por script no `useFrame` após animação e IK para pronação/supinação sem *candy-wrapper*) → `hand`.
  * **30 ossos de dedos (15 por mão):**
    * Polegar (nomenclatura VRM 1.0 correta): **`ThumbMetacarpal` / `ThumbProximal` / `ThumbDistal`** (não existe `ThumbIntermediate`).
    * Demais dedos (`Index/Middle/Ring/Little`): `Proximal` / `Intermediate` / `Distal`.
* **Expressões Faciais (52 Blendshapes ARKit):** Todos os morph targets bilaterais seguem estritamente os nomes `Left`/`Right` do padrão ARKit (ex.: `browInnerUp`, `browDownLeft/Right`, `cheekPuff`, `cheekSquintLeft/Right`, `eyeSquintLeft/Right`, `jawOpen`, `mouthFunnel`, `mouthPucker`, `mouthSmileLeft/Right`, `mouthFrownLeft/Right`), essenciais para ENMs assimétricas.
* **IK de Braço e Âncoras Anatômicas (Empty Sockets):**
  * Realinhamento fino de contatos usa **2-Bone Analytical IK** com *pole target* no cotovelo (evitando `CCDIKSolver` genérico que gira cotovelos de forma antinatural), seguido da atualização de `lowerArmTwist` no `useFrame`.
  * Conjunto simétrico de âncoras: `anchor_forehead`, `anchor_chin`, `anchor_nose`, `anchor_mouth`, `anchor_cheek_l/r`, `anchor_ear_l/r`, `anchor_neck`, `anchor_chest`, `anchor_shoulder_l/r`, `anchor_waist`, `anchor_non_dom_hand`, `anchor_non_dom_forearm`.

### 5.2. Arquitetura de Performance no Next.js + R3F
* **Canvas Único Global (`<GlobalCanvas />`):** Montado no layout raiz do Next.js com `style={{ pointerEvents: 'none' }}` e **`eventSource={containerRef}` explícito** (necessário para que `OrbitControls` e eventos de ponteiro funcionem dentro de cada `<View track={trackRef}>`).
* **Singleton do Avatar + Clonagem Segura de Materiais:** O hook `useClayAvatar()` mantém o `GLTF` em cache (`useGLTF.preload`) e clona a hierarquia com `SkeletonUtils.clone`, **clonando obrigatoriamente os materiais por instância (`material.clone()`)** e criando um `AnimationMixer` dedicado por clone — com `material.dispose()` e `mixer.uncacheRoot(clone)` no `useEffect` cleanup. Isso evita que transparência/destaques em um avatar afetem outros avatares na tela e previne vazamentos de memória na GPU.
* **Frameloop e Throttle Adaptativo:** Avatares fora da viewport pausam via `IntersectionObserver`. Em previews secundários (24–30 FPS), o throttle é aplicado **apenas no `mixer.update(delta)`** — nunca pulando o `gl.render` do `<View>` (o que faria cards piscarem/sumirem).
* **Câmera em 1ª Pessoa (*Over-the-Shoulder*):** Para evitar artefatos de *depth sorting* causados por `opacity: 0.25` tradicional, a submesh `head` é **ocultada (`visible = false`)** ou renderizada com **`alphaHash: true`**.
* **Motion Trail 3D Determinístico:** Em vez de `<Trail>` do Drei (que amostra em tempo real no `useFrame` e quebra em *pause*, `0.25x–1.5x` e loop A–B), a trilha usa **`Line2` / `TubeGeometry`** amostrada deterministicamente a partir das posições do `AnimationClip` na janela temporal `[t - w, t]`.
* **Modo Espelho (Canhoto / Destro):** Para visualização no player 3D, aplicar **`scale.x = -1`** no grupo raiz do avatar espelha mãos, tronco, cabeça, olhar, ENMs e trilha na GPU a custo zero (sem quebrar *bone rolls*). Para dados espelhados usados em comparação/IK na Fase 3, o pipeline offline gerará a variante com rig normalizado e troca completa Left↔Right.

---

## 6. Pipeline de Bootstrap (VLibras) e Exportador Anki

### 6.1. Pipeline de Importação VLibras (Repositório Separado — GPL-3.0)
1. **Extração:** CLI em Python no repositório separado `libras-vlibras-importer` (GPL-3.0) lê os arquivos `.blend` do `vlibras-dictionary-sources` (atribuindo créditos ao LAViD/UFPB). Como os `.blend` originais são de Blender antigo (2.79/2.8x), o pipeline inclui uma etapa de normalização/bake de pose (em Blender compatível ou conversão intermediária) e mapeamento explícito de shapekeys faciais para os 52 blendshapes ARKit.
2. **Retargeting e Compressão Real de Animações:** O script Blender headless (`bpy`) retargeta o rig de origem para o esqueleto VRM 1.0 de `avatar_clay_v1.glb` e exporta apenas o `AnimationClip` enxuto. **Não usa Draco** (Draco comprime apenas geometria de malhas, não animações): a compressão real é feita com **resampling/decimation de keyframes + quantização `INT16` (`gltf-transform`) + Brotli/Gzip no CDN** (ou formato binário `.anim.bin` com *smallest-three* quaternion packing), atingindo ~10–40 KB por sinal.
3. **Pré-renderização Offline de Mídia (`pipelines/media-renderer/`):** Para cada sinal curado, um job offline renderiza deterministicamente frame-a-frame (via Blender ou Playwright headless com `seek(t)` + FFmpeg) a **thumbnail WebP** e o vídeo **MP4 H.264 (`yuv420p`, `+faststart`, sem áudio, ~480×480)** e publica no R2/S3.
4. **Lote Inicial Curado (MVP):** Focar em **50 a 100 sinais-semente essenciais** (cumprimentos, verbos frequentes, família, tempo, lugares) com `phonology_json` v1.1 completo, acepções PT revisadas e validação por sinalizadores surdos, operados via `/admin` ou CLI validada por JSON Schema.

### 6.2. Exportador Anki (Dupla Via Universal)
1. **Via 1 — AnkiConnect (Desktop):**
   * **Mídia do CDN (sem `MediaRecorder`):** Em vez de usar `canvas.captureStream()` no `<GlobalCanvas>` (que capturaria a tela inteira e falha com WebM no Safari), o cliente baixa o **MP4 H.264** já pré-renderizado no R2/S3 e envia ao AnkiConnect via `storeMediaFile` + `addNote`. (Para datilologia customizada gerada na hora, oferece renderização offscreen opcional ou fallback `.apkg`).
   * **Segurança HTTPS / CORS / PNA:** Como o site em produção roda em HTTPS e chama `http://127.0.0.1:8765`, a UI inclui um **assistente guiado de 1º uso** que testa a conexão, orienta o usuário a adicionar o domínio em `webCorsOriginList` do AnkiConnect (contornando bloqueios de CORS/PNA) e oferece **fallback automático em 1 clique para download de `.apkg`** (essencial para usuários de Safari, onde `http://127.0.0.1` em HTTPS é bloqueado como Mixed Content).
2. **Via 2 — Download de Deck `.apkg` (Desktop, AnkiDroid e AnkiMobile/iOS):**
   * O backend FastAPI usa **`genanki`** com:
     * `model_id` e `deck_id` **fixos e determinísticos** e `guid = genanki.guid_for(variant_code, card_type)`, garantindo que re-exportações atualizem cards existentes **sem duplicar notas nem destruir o histórico SRS**.
     * Nomes de mídia **globalmente únicos prefixados** (ex.: `libras_OBRIGADO_BR_STD_v1.mp4`) para evitar colisões na pasta plana `collection.media/` do Anki.
     * Vídeos **MP4 H.264 (`yuv420p`, `+faststart`, sem áudio)** já cacheados no R2/S3 (100% compatíveis com AnkiMobile/iOS WKWebView).
     * Execução isolada em `tempfile.TemporaryDirectory()` fora do event loop `async`; decks maiores que um limite configurável são enfileirados no **Redis (ARQ)** (`202 Accepted` + download pronto), evitando bloqueio de workers e timeouts HTTP (`504`).

---

## 7. Plano de Execução do MVP (Sprints Reordenadas e Realistas)

| Sprint | Duração Estimada | Entregável Concreto |
| :--- | :---: | :--- |
| **Sprint 1 — Rig Adaptado, Engine 3D & Setup Base** | 2–3 semanas | Adaptação da malha base aberta (MPFB2/SMPL-X) para `avatar_clay_v1.glb` (glTF 2.0 puro, submeshes separadas, `ThumbMetacarpal/Proximal/Distal`, `lowerArmTwist` no `useFrame`, 52 blendshapes ARKit); setup Next.js + R3F + `<GlobalCanvas eventSource>` + `<View>` + `material.clone()` + `Line2` Trail + modo canhoto (`scale.x = -1`); **setup mínimo do PostgreSQL + Alembic + FastAPI** (tabelas `handshapes` e healthcheck). |
| **Sprint 2 — Atlas de CMs & Datilologia Híbrida** | 2–3 semanas | Carga das 79 CMs no PostgreSQL (com mapeamento 46/61/64/79/SignBank UFSC); biblioteca JSON das poses de mão + **6 micro-animações (`H, J, K, X, Z, Ç`) + letras dobradas**; páginas do **Atlas 3D** (comparação lado a lado) e **Treinador de Datilologia 3D** (feedback 100% visual). |
| **Sprint 3 — Dicionário, Lexical & Notação SiGML** | 3 semanas | Schema PostgreSQL completo (`unaccent` IMMUTABLE, `portuguese_unaccent`, `pt_irregular_forms`, índices individuais, tabela Fase 2); pipeline `pipelines/lexical-enrichment/` (`ptwiktionary` + OpenWordnet-PT); conversor determinístico **JSON v1.1 ↔ HamNoSys ↔ SiGML** validado contra `sigml.dtd` + G2P SAMPA; Busca Reversa Fonológica, Pares Mínimos discretos exatos e **admin/CLI mínimo de curadoria** com Auth/RBAC. |
| **Sprint 4 — Bootstrap VLibras, Mídia & 50–100 Sinais-Semente** | 2–3 semanas | Repositório separado `libras-vlibras-importer` (GPL-3.0) com retargeting + quantização `INT16`; pipeline `media-renderer` gerando **thumbnails WebP e MP4 H.264** no R2/S3; curadoria e revisão (com participação de sinalizadores surdos) dos primeiros **50–100 sinais-semente** completos. |
| **Sprint 5 — Integração Anki, Redis & Auditoria Final** | 2 semanas | Exportador `.apkg` determinístico (`genanki` + fila **Redis/ARQ** + atribuição de licenças por camada); cliente **AnkiConnect** usando MP4 do CDN + wizard de CORS/PNA + fallback `.apkg`; auditoria de performance WebGL (desktop/mobile) e acessibilidade WCAG/L1 LIBRAS. |

> [!TIP]
> **Por que essa ordem funciona:** Ao colocar o setup mínimo de PostgreSQL + FastAPI na Sprint 1 e usar malha base adaptada, a **Sprint 2** já entrega uma ferramenta real de estudo diário (Atlas das 79 CMs + Datilologia híbrida) apoiada em banco real, e a **Sprint 4** entrega um catálogo enxuto (**50–100 sinais-semente** impecáveis com revisão surda e mídia pré-renderizada) em vez de centenas de sinais mal anotados.
