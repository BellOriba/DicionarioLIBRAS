# Auditoria Técnica Consolidada — Documentação da Plataforma 3D de LIBRAS

Este documento consolida a revisão independente realizada por 4 especialistas sobre [strategy-report.md](./strategy-report.md) e [mvp-architecture.md](./mvp-architecture.md). Achados redundantes entre áreas foram mesclados e priorizados por impacto.

---

## 1. Erros Críticos (Quebram a Implementação se Não Corrigidos)

### A. Linguística, Notação SiGML e Licenciamento
1. **Tags SiGML/HamNoSys inválidas no exemplo de `OBRIGADO` (`arquitetura` §4):**
   * `<hamflat/>` não existe no DTD oficial do SiGML/JASigning (correto: `<hamflathand/>`).
   * `<hampalmi/>` não existe no HamNoSys 4.0 (orientação da palma tem apenas 8 direções no plano perpendicular ao eixo dos dedos: `u/ur/r/dr/d/dl/l/ul`; para dedos para cima e palma ao corpo, o correto é `<hampalmd/>`).
   * `<hnm_mouthpicture picture="obrigado"/>` usa ortografia crua em vez de transcrição fonética **SAMPA** exigida pelo SiGML.
   * Falta tabela canônica de omissão/mapeamento de modificadores (`size`, `speed`, `repeat`, `thumb_out`), quebrando o *round-trip* bidirecional anunciado (`SiGML → JSON`).
2. **Schema JSON Fonológico e SQL não representam fenômenos essenciais de LIBRAS (`arquitetura` §3 e §4):**
   * **Bimanuais assimétricos (`two_asym`):** JSON só modela `dominant_hand` (faltam `non_dominant_hand`, contato entre mãos e tipo de simetria espelhada vs. alternada).
   * **Mudança de CM/orientação no meio do sinal:** JSON só tem `handshape_start` (sem `handshape_end`/`orientation_end`) e SQL omite `non_dom_cm_end`.
   * **Contatos múltiplos e compostos:** JSON só permite 1 `location` (não representa sinais como `SURDO` [orelha → boca] ou compostos como `ESCOLA` [`CASA` + `ESTUDAR`]).
   * **Movimentos simultâneos vs. sequenciais:** array `movement` não distingue trajetória + movimento interno simultâneos (`CHOVER`, `ESCREVER`).
3. **Datilologia modelada como "27 poses estáticas" (`relatorio` §1; `arquitetura` §1):**
   * Em LIBRAS, **6 letras têm movimento intrínseco obrigatório** (`H`, `J`, `K`, `X`, `Z`, `Ç`), além de deslocamento em letras dobradas (`RR`, `SS`). Interpolar só poses estáticas gera datilologia incorreta.
4. **Licenças incorretas e risco copyleft (`relatorio` §1; `arquitetura` §3, §3.1, §6.1):**
   * `vlibras-dictionary-sources` é **GPL-3.0** (copyleft forte), não LGPL-3.0.
   * **OpenWordnet-PT** é **CC-BY 4.0**, não CC-BY-SA 4.0.
   * Compatibilidade `CC-BY-SA 4.0 ↔ GPL-3.0` é **unilateral** (CC-BY-SA → GPL-3.0-only ok; o inverso é proibido). Empacotar definições do Wikcionário + vídeos derivados do VLibras no mesmo `.apkg` exige isolamento jurídico/licenciamento explícito por camada.

### B. 3D, Rigging e Frontend (Three.js / R3F)
5. **Incompatibilidades do Rig com a especificação VRM 1.0 (`arquitetura` §5.1):**
   * `lowerArmTwist` não existe no schema Humanoid VRM 1.0 (precisa ser osso auxiliar via constraint/script no `useFrame`).
   * Ossos do polegar estão com nomes errados: VRM 1.0 usa `ThumbMetacarpal / ThumbProximal / ThumbDistal` (não existe `ThumbIntermediate`).
   * `corpo superior + quadris` **viola** o VRM 1.0, que exige `UpperLeg/LowerLeg/Foot` obrigatórios.
   * **Solução recomendada:** usar **glTF 2.0 (`.glb`) puro** seguindo a convenção de nomes VRM + 52 morph targets ARKit (elimina conflitos com `@pixiv/three-vrm`).
6. **`SkeletonUtils.clone` destrói instâncias `VRM` e compartilha materiais (`relatorio` §3; `arquitetura` §5.2):**
   * Clonar `vrm.scene` perde `VRMHumanoid`/`VRMExpressionManager`/`VRMConstraintManager`.
   * Mesmo em `.glb` puro, clones compartilham a referência de `Material`: alterar `opacity: 0.25` na cabeça em 1ª pessoa ou colorir a mão dominante altera **todos** os avatares simultâneos. É obrigatório clonar o material por instância (`material.clone()` + `dispose()` no unmount).
7. **Espelhamento de quatérnios para modo canhoto quebra em `SkinnedMesh` (`arquitetura` §5.2):**
   * Espelhar só braços/mãos no eixo X falha com *bone rolls* assimétricos e deixa tronco, cabeça, olhar e blendshapes faciais invertidos em relação às mãos.
   * **Correção:** para visualização no player, `scale.x = -1` no grupo raiz espelha tudo na GPU a custo zero; para dados espelhados (IK/Fase 3), exigir rig normalizado + troca completa Left↔Right incluindo face/tronco/âncoras.
8. **Draco não comprime `AnimationClip` (`arquitetura` §6.1):**
   * `KHR_draco_mesh_compression` comprime apenas geometria de malhas. Para animações leves, usar decimation + quantização `INT16` (`gltf-transform`) + Brotli/Gzip, ou `.anim.bin` com *smallest-three* quaternion packing.

### C. Backend, Banco de Dados e Integração Anki
9. **`unaccent` ausente dos índices e armadilha `IMMUTABLE` no PostgreSQL (`arquitetura` §3, §3.1):**
   * `unaccent()` é `STABLE` (não `IMMUTABLE`): criar índice direto falha, e aplicar `unaccent()` na query sem índice funcional força `Seq Scan`.
   * **Correção:** criar função wrapper `IMMUTABLE` para `pg_trgm` (ou coluna `GENERATED STORED`) e uma `TEXT SEARCH CONFIGURATION portuguese_unaccent` para FTS.
10. **Dump errado do Kaikki.org (definições em INGLÊS!) (`arquitetura` §3.1):**
    * `kaikki.org-dictionary-Portuguese.jsonl` vem do *English Wiktionary* (traz `glosses` em **inglês**). Para definições em português, é obrigatório usar **`kaikki.org/ptwiktionary/`**, filtrando `tags` (`form-of`/`alt-of`) e parseando `synonyms` como objetos `{word, sense, tags}`.
11. **`WebM/VP9` quebra no Safari e no AnkiMobile (iOS) + `captureStream` quebra com `<GlobalCanvas>` (`arquitetura` §5.2, §6.2):**
    * Safari não grava `video/webm;codecs=vp9` e o AnkiMobile (iOS WKWebView) não reproduz WebM/VP9 de forma confiável. **Formato universal obrigatório:** **MP4 (H.264, `yuv420p`, `+faststart`, sem áudio)**.
    * `canvas.captureStream()` no `<GlobalCanvas />` global gravaria a tela inteira (incluindo outros `<View>`).
    * Renderizar WebGL sob demanda via Playwright no FastAPI sem GPU cai em **SwiftShader** (~2–5 FPS, risco de `504 Timeout` e DoS). Os MP4s devem ser pré-renderizados offline no pipeline ou gerados em fila assíncrona via **Redis**.
12. **AnkiConnect via HTTPS bloqueado por CORS, PNA e Mixed Content (`arquitetura` §6.2):**
    * Chamar `http://127.0.0.1:8765` de um site HTTPS falha por CORS (`webCorsOriginList` manual), Chrome Private Network Access (PNA) e bloqueio de Mixed Content no Safari. Exige fluxo guiado de configuração + fallback automático para download `.apkg`.

### D. Sprints e Coerência entre Documentos
13. **Inversão de dependência nas Sprints (`arquitetura` §7):** Sprint 2 exige persistir CMs no PostgreSQL, mas a API + Schema PostgreSQL só são entregues na Sprint 3.
14. **Sprints 1 e 4 severamente subestimadas (`arquitetura` §7):**
    * Sprint 1 (2–3 semanas) para modelar/riggar avatar com 52 blendshapes do zero + engine R3F só fecha se for explicitado uso/adaptação de malha base pronta (ex.: MPFB2/MakeHuman, SMPL-X).
    * Sprint 4 (2–3 semanas) para retargetar + anotar fonologicamente 300–500 sinais **sem ferramenta de backoffice/admin** é irrealista. Reduzir lote inicial do MVP para **50–100 sinais-semente** + admin/CLI validado por schema.
15. **Pipeline de Longo Prazo (Video-to-3D MoCap / Wiki) omitido do Roadmap (`relatorio` §1 vs. §4):** definido como solução definitiva na §1, mas ausente do diagrama Mermaid e da tabela de fases na §4.
16. **Falta de governança com a comunidade surda e licença própria da plataforma:** o campo `verified_deaf` existe no SQL, mas sem processo editorial nem licença definida para o código/dados da plataforma.

---

## 2. Pontos de Atenção (Bugs Sutis e Lacunas Arquiteturais)

* **Nomes de blendshapes ARKit incorretos (`arquitetura` §5.1):** `eyeSquint`, `mouthSmile`, `mouthFrown` e `cheekSquint` são sempre bilaterais (`Left`/`Right`) no ARKit 52 (essenciais para ENMs assimétricas).
* **`<Trail>` do Drei quebra em Pause, `0.25x–1.5x` e Loop A–B (`arquitetura` §5.2):** amostrar em `useFrame` (tempo real) faz a trilha sumir ao pausar e riscar a tela no loop. Substituir por trilha determinística (`Line2`/`TubeGeometry`) amostrada diretamente do `AnimationClip` na janela `[t - w, t]`.
* **`frameloop="demand"` + FPS adaptativo (60 vs 24 FPS) com `<View>` (`relatorio` §3):** pular `gl.render` de um `<View>` secundário faz o card piscar/sumir; o throttle deve ser aplicado apenas no `mixer.update(delta)`. Além disso, `<GlobalCanvas style={{ pointerEvents: 'none' }}>` exige `eventSource` explícito para `OrbitControls` funcionar.
* **Transparência da cabeça em 1ª pessoa (`opacity: 0.25`):** alpha blending padrão gera artefatos de *depth sorting* (olhos/interior aparecendo); preferir `alphaHash: true` ou ocultar a submesh `head` (`visible = false`).
* **IK de braço:** evitar `CCDIKSolver` genérico (cotovelo gira errado); usar **2-Bone Analytical IK** com *pole target* no cotovelo, e completar a lista de âncoras simétricas (`cheek_l`, `shoulder_r`, `nose`, `mouth`, `ear_l/r`, `neck`, `waist`, `non_dom_hand/forearm`).
* **Índices SQL e Pares Mínimos (`arquitetura` §3):**
  * Índice composto `(dominant_cm_start, location_primary, movement_type)` não acelera buscas que omitam a CM; faltam índices individuais, `GIN` em `nmf_tags`, índice na FK `sign_variants(concept_id)` e constraints (`NOT NULL`, `UNIQUE` parcial para `is_primary`, `CHECK`).
  * **Pares Mínimos** são relação discreta exata (1 parâmetro diferente) — cálculo exato em colunas discretas (ou `bit(N)` + Hamming) é melhor que HNSW cosseno em `phonology_vec`.
* **Preparação Fase 2 (Shazam + DTW):** mover `pose_embedding` para tabela separada `sign_pose_embeddings (sign_variant_id, model_version, mirrored, embedding)` e adicionar `keypoints_url` para as séries temporais `T × D` usadas no re-ranking DTW.
* **Verbos irregulares no PostgreSQL (`arquitetura` §3.1):** descartar 100% de `forms` do Wikcionário faz falhar buscas por *"fui"*, *"fiz"*, *"trouxe"*; indexar apenas flexões irregulares onde `stem(form) != stem(lemma)`.
* **Taxonomia UFSC e ENMs (`arquitetura` §3 e §4):** adicionar coluna `ref_signbank_ufsc` em `handshapes`, trocar `hamnosys_symbol VARCHAR(32)` por `TEXT`, e incluir `eye_gaze`, `eyes`, `shoulders/body_lean` e *mouth gesture* (separado de *mouthing*) no JSON fonológico.
* **Dessincronizações e lacunas de produto:** `Redis` no `docker-compose.yml` sem papel documentado (deve ser fila ARQ/Celery + cache); camada lexical ausente do `relatorio` e das sprints; falta de geração de `thumbnail_url`; falta de definição de Auth/RBAC (anônimo/`localStorage` vs. curadores), acessibilidade WCAG/L1 LIBRAS (feedback 100% visual) e privacidade LGPD (MediaPipe 100% client-side).

---

## 3. Principais Melhorias Recomendadas (Alto Retorno)

1. **Runtime em glTF 2.0 (`.glb`) puro** com nomes de ossos VRM 1.0 + 52 blendshapes ARKit + submeshes separadas (`head`, `torso`, `leftHand`, `rightHand`).
2. **Schema JSON Fonológico v1.1** (segmental + bimanual + simultâneo/sequencial) com validação automatizada contra o `sigml.dtd` oficial no CI e conversor G2P PT-BR → SAMPA.
3. **MP4 H.264 pré-renderizado no CDN** usado tanto no `.apkg` (`genanki` com `model_id`/`deck_id`/`guid` determinísticos para não duplicar cards nem perder SRS) quanto no AnkiConnect (sem `MediaRecorder` instável no browser).
4. **Datilologia híbrida:** 21 poses estáticas + 6 micro-animações (`H, J, K, X, Z, Ç`) + regra de deslocamento para letras dobradas.
5. **Reordenar as Sprints com premissas realistas:** antecipar DB/API mínimo para Sprint 1/2, adotar malha base adaptada (ex.: MPFB2/SMPL-X), reduzir lote inicial curado para 50–100 sinais com admin mínimo e alocar `pipelines/lexical-enrichment/` e geração de thumbnails/MP4s explicitamente no cronograma.
