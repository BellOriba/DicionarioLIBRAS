# Arquitetura e Pesquisa: Plataforma de Aprendizado e Dicionário 3D de LIBRAS (v3 — Decisões Fechadas Pós-Auditoria)

Este documento consolida a pesquisa técnica, o roadmap e as **decisões arquiteturais fechadas** para o desenvolvimento da plataforma de estudo e consulta de **LIBRAS** com avatar 3D em Three.js, dicionário fonológico e semântico acadêmico e integração com Anki.

> [!NOTE]
> A especificação técnica detalhada de implementação da primeira entrega (banco de dados PostgreSQL, Schema JSON Fonológico v1.1 ↔ SiGML, estrutura do monorepo, rig `.glb`, pipeline Anki em MP4 H.264 e sprints) está no documento dedicado: [mvp-architecture.md](./mvp-architecture.md).

---

## 1. Estratégia de Automação das Animações 3D (MVP vs. Longo Prazo)

A maior vantagem do avatar 3D *clay* (cinza, sem textura, alta definição anatômica, adaptado de malha base pronta como **MPFB2/MakeHuman** ou **SMPL-X** e exportado em **glTF 2.0 `.glb` puro** seguindo convenção de nomes de ossos VRM 1.0 + 52 blendshapes ARKit, sem `@pixiv/three-vrm`) é permitir **automação e escala** sem depender de estúdios para cada variação regional. A estratégia evolui em duas etapas:

### Fase Protótipo / MVP (Velocidade + Qualidade do Motor 3D)
Em vez de implementar MoCap agora, combinamos duas técnicas rápidas e determinísticas:
1. **Poses Paramétricas + Micro-Animações (Atlas das 79 CMs e Datilologia Híbrida):**
   * **Atlas de CMs:** 79 poses canônicas estáticas (15 ossos por mão definidos uma única vez em JSON/pose library).
   * **Datilologia 3D Híbrida:** em LIBRAS o alfabeto manual não é 100% estático — combinamos **21 poses estáticas + 6 micro-animações obrigatórias (`H, J, K, X, Z, Ç`) + regra de deslocamento espacial para letras dobradas (`RR`, `SS`)**, permitindo soletrar qualquer palavra do português com fidelidade linguística e transições suaves.
2. **Bootstrap Curado via VLibras (Lote Inicial de 50–100 Sinais-Semente):** Um pipeline offline (isolado em módulo/repositório separado sob **`GPL-3.0`**) converte e retargeta sinais do `vlibras-dictionary-sources` para o nosso rig `.glb`. Em vez de importar centenas de sinais sem curadoria, o MVP foca em **50–100 sinais-semente** bem curados (com apoio de um admin/CLI mínimo validado por schema), garantindo qualidade fonológica, semântica e visual desde o dia 1.

### Longo Prazo: Acompanhando a LIBRAS como Língua Viva
LIBRAS cria sinais novos continuamente (gírias, tecnologia, cultura, regionalismos). Uma base estática envelhece e síntese puramente procedural perde naturalidade. A solução definitiva é um **Pipeline Híbrido Comunitário ("Wiki + Video-to-3D MoCap + Fusão Simbólica")**:
1. **Captura acessível:** Um surdo ou colaborador grava um vídeo curto de 3–5 segundos do sinal novo ou variação regional (até mesmo pelo celular).
2. **Automação via Visão Computacional (Video-to-3D):** Um worker offline em Python (com GPU) roda **SMPLer-X / OSX** (corpo, ombros, cabeça e face) + **WiLoR / HaMeR** (precisão fina dos 21 pontos de cada mão) e converte o vídeo em animação 3D no nosso rig `.glb`.
3. **Fusão Simbólico + Neural:** Em casos de oclusão (uma mão escondida atrás da outra), o pipeline consulta a **Configuração de Mão (CM) cadastrada no HamNoSys/JSON** para travar/corrigir automaticamente a pose dos dedos.
4. **Curadoria comunitária:** Revisão de 1–2 minutos em editor web por sinalizadores surdos e linguistas, com metadados regionais (`UF`/localidade), registro de contexto e selo de validação comunitária (`verified_deaf`).
5. **Fallback Procedural:** Sinais recém-documentados em HamNoSys/SiGML que ainda não receberam vídeo podem exibir um rascunho animado proceduralmente até serem capturados.

---

## 2. Notação Linguística, Camada Semântica e Licenciamento

### Decisão Fechada: Fonologia Determinística + Semântica por Acepção
* **SignWriting (FSW) descartado por enquanto:** Mantém o foco em precisão científica, interoperabilidade acadêmica e performance.
* **Fonte Única da Verdade (Fonologia):** **Schema JSON Fonológico v1.1** no PostgreSQL (com suporte a sinais bimanuais assimétricos, mudanças de CM/orientação no meio do sinal, movimentos simultâneos/sequenciais e ENMs completas), traduzido de forma **100% determinística e bidirecional** para **HamNoSys** e **SiGML (XML)** validado contra o `sigml.dtd` oficial.
* **Camada Semântica de Acepções (Português ↔ LIBRAS N:N):** Desambiguação de polissemia (ex.: `"banco"` → `BANCO_ASSENTO` vs. `BANCO_FINANCEIRO`) e agrupamento de sinônimos (ex.: `"ajudar/auxiliar/apoiar"` → `AJUDAR`) via entidades `concepts` e `concept_lemmas`. Definições curtas (1–2 linhas), sinônimos por acepção e formas verbais irregulares são enriquecidos de forma 100% legal a partir de **Wikcionário PT (`kaikki.org/ptwiktionary/`)** e **OpenWordnet-PT** (descartando etimologia PT, IPA e divisão silábica; substituindo etimologia por notas de iconicidade e cultura surda).
* **Representações no Frontend:** Glosas padronizadas, tags visuais dos 5 parâmetros fonológicos (CM, PA, Movimento, Orientação, ENM) e Pares Mínimos calculados de forma discreta exata.

### Inventário de Configurações de Mão (CM)
Modelagem canônica fechada nas **79 CMs (Faria-Nascimento, 2009)** alinhadas à taxonomia do **Libras SignBank (UFSC)**, com tabela de mapeamento cruzado para **Ferreira-Brito (46 CMs)**, **Pimenta (61 CMs)** e **Tanya Felipe (64 CMs)**.

### Licenciamento por Camada e Governança Comunitária
* **Core da Plataforma (Open-Source no GitHub):** Código da aplicação web, API, engine 3D e schemas publicados sob licença permissiva (**`MIT` / `Apache-2.0`**).
* **Isolamento Copyleft do Bootstrap VLibras:** Como o `vlibras-dictionary-sources` é licenciado sob **`GPL-3.0`** (copyleft forte), o pipeline de importação/retargeting e os assets derivados do VLibras ficam em **módulo/repositório separado sob `GPL-3.0`**, sem contaminar o Core da plataforma.
* **Atribuição Lexical Explícita:** Definições extraídas do Wikcionário PT (`ptwiktionary` via Kaikki.org) mantêm atribuição **`CC-BY-SA 4.0`**; *synsets* do OpenWordnet-PT mantêm atribuição **`CC-BY 4.0`** — com licenciamento rastreado por registro no banco e respeitado na exportação de decks Anki.
* **Governança com a Comunidade Surda:** Validação editorial contínua com sinalizadores surdos e linguistas desde o lote inicial do MVP (`review_status`: `draft` → `reviewed` → `verified_deaf`), evitando propagar vícios de naturalidade ou regionalismos não documentados.

---

## 3. Frontend, Performance 3D, Acessibilidade e Anki

**Stack definida:** **Next.js (App Router) + React + TypeScript + Tailwind CSS + Three.js (`@react-three/fiber` + `@react-three/drei`)** consumindo assets **glTF 2.0 (`.glb`) puros** (com submeshes separadas: `head`, `torso`, `leftHand`, `rightHand`).

Como a plataforma exibe **múltiplos avatares 3D simultâneos** (comparação de pares mínimos, atlas de CMs, grades de busca), a arquitetura de frontend aplica obrigatoriamente estas **6 estratégias de performance**:

1. **Contexto WebGL Único (`<GlobalCanvas />` + `<View>`):** Um único `<canvas>` global (com `eventSource` explícito para preservar `OrbitControls`) recorta e renderiza múltiplas janelas 3D via `<View>` do Drei, evitando queda de contexto WebGL.
2. **Malha Singleton + Clonagem Segura de Esqueleto e Materiais:** O `.glb` base fica em cache permanente (`useGLTF.preload`). Cada instância usa `SkeletonUtils.clone` combinado obrigatoriamente com **`material.clone()`** (e `dispose()` no unmount) + `AnimationMixer` próprio, evitando que destaques visuais ou ocultação de cabeça em um avatar afetem os demais na tela.
3. **Animações Desacopladas e Ultra-Leves:** Cada sinal baixa apenas suas trilhas de animação em `.glb` enxuto (com *decimation* + quantização `INT16` + Brotli) ou `.anim.bin`, ocupando ~10–50 KB por sinal (sem Draco, que comprime apenas malhas).
4. **Render-on-Demand + `IntersectionObserver`:** Avatares fora da viewport pausam imediatamente a atualização (`0%` de uso de GPU/CPU).
5. **Hidratação Progressiva em Grades de Busca:** Listas exibem inicialmente **thumbnails estáticas (WebP/PNG)** pré-geradas no pipeline offline; o player 3D só é montado no *hover*, foco ou comparação lado a lado.
6. **Frameloop Adaptativo sem Flickering e Material Otimizado:** 60 FPS no player principal em foco e 24–30 FPS em previews secundários aplicados via **throttle no `mixer.update(delta)`** (nunca pulando `gl.render`, o que causaria piscadas nos `<View>`). Material *clay* leve (*MeshStandardMaterial* simples com *Fresnel rim light*, sem sombras dinâmicas pesadas).

### Recursos do Player 3D, Acessibilidade e Privacidade
* **Câmera Orbital 360° + Presets:** *Frontal*, *Perfil 45°*, *Zoom Mãos*, *Zoom Rosto* e **Visão em 1ª Pessoa (*over-the-shoulder*)** com ocultação limpa da submesh `head` (ou `alphaHash: true`, sem artefatos de transparência).
* **Controle de Tempo:** Velocidade contínua (`0.25x` a `1.5x`) + **loop A–B**.
* **Trilha de Movimento 3D Determinística (`Line2`):** Amostrada diretamente do `AnimationClip` na janela `[t - w, t]`, mantendo fidelidade total em *pause*, *slow-motion* e *loop A–B* (substituindo `<Trail>` do Drei).
* **Modo Canhoto / Espelho:** Aplicado via **`scale.x = -1`** no grupo raiz do avatar, espelhando mãos, tronco, cabeça, ENMs e trilha na GPU a custo zero.
* **Destaques Visuais:** Realce opcional para mão dominante, não-dominante e ponto de articulação (aproveitando as submeshes separadas).
* **Acessibilidade (WCAG / L1 LIBRAS) e LGPD:** Contraste acessível do avatar *clay* para baixa visão, feedback **100% visual** nos treinos/quizzes (sem dependência de áudio), navegação por teclado no player, respeito a `prefers-reduced-motion` e garantia arquitetural de que o processamento de webcam nas Fases 2–3 (MediaPipe) ocorrerá **100% client-side** (sem envio ou armazenamento de vídeo/biometria facial).
* **Exportação Anki Universal:** Clipes pré-renderizados em **MP4 (H.264, `yuv420p`, `+faststart`, sem áudio)** via pipeline offline / fila assíncrona Redis — compatíveis com Anki Desktop, AnkiDroid e **AnkiMobile (iOS)** — distribuídos via `.apkg` determinístico (`genanki`) e AnkiConnect (com fallback automático para `.apkg`).

---

## 4. Roadmap Revisado (Core + Projeto Principal + Pós-Plataforma)

```mermaid
flowchart LR
    M1["Fase 1: MVP Core\nAvatar .glb + Atlas 79 CMs\nDatilologia Híbrida + Dicionário\nJSON/SiGML + 50–100 Sinais + Anki MP4"]
    M2["Fase 2: Shazam de LIBRAS\nBusca Reversa por Webcam\n(MediaPipe Client-Side + pgvector + DTW)"]
    M3["Fase 3: Espelho Inteligente\nFeedback 3D em Tempo Real\n(Reuso da Engine DTW)"]
    M4["Fase 4: Escala & Fluidez\nPipeline Híbrido Comunitário\n(Video-to-3D MoCap + Wiki/Curadoria)\n+ Co-articulação Neural"]
    P1["Pós-Plataforma 1\nYomitan de Vídeo\n(Extensão YouTube / TV INES)"]
    P2["Pós-Plataforma 2\nMotor de Flexão Gramatical\ne Espaço Dinâmico"]

    M1 --> M2 --> M3 --> M4 --> P1 --> P2
```

| Etapa | Escopo | Status no Plano |
| :--- | :--- | :--- |
| **Projeto Principal — Fase 1 (MVP)** | Avatar 3D *clay* (`.glb` puro com convenção VRM 1.0 + 52 ARKit), Atlas das **79 CMs**, Treinador de Datilologia Híbrida (21 poses + 6 micro-animações), Dicionário Fonológico & Semântico (JSON v1.1 ↔ HamNoSys/SiGML + `ptwiktionary`/OpenWordnet-PT), Busca Reversa, lote inicial de **50–100 sinais-semente** (bootstrap VLibras em módulo `GPL-3.0` + admin/CLI mínimo), Exportador Anki (**MP4 H.264** + `.apkg` + AnkiConnect). | **Prioridade Imediata** |
| **Projeto Principal — Fase 2** | **Shazam de LIBRAS:** busca reversa fazendo o sinal na webcam (MediaPipe **100% client-side** conforme LGPD + `pgvector` + re-ranking DTW no backend). | **Projeto Principal** |
| **Projeto Principal — Fase 3** | **Espelho Inteligente:** feedback visual 3D comparando ângulos das mãos, locação e ENMs contra o sinal de referência (reaproveitando o motor DTW da Fase 2). | **Projeto Principal** |
| **Projeto Principal — Fase 4** | **Pipeline Híbrido Comunitário (Video-to-3D MoCap + Wiki/Curadoria):** captura por celular via SMPLer-X/OSX + WiLoR/HaMeR + fusão simbólica com HamNoSys + editor web de curadoria com a comunidade surda; **+ Co-articulação Neural (Avaliação):** testar modelos prontos de *motion in-betweening* para transições fluidas entre sinais. | **Projeto Principal** |
| **Pós-Plataforma — Projeto 1** | **Yomitan de Vídeo:** extensão de navegador para YouTube / TV INES que recorta trechos de vídeos reais de surdos, consulta a API do Shazam e envia cards para o Anki. | **Pós-Plataforma** |
| **Pós-Plataforma — Projeto 2** | **Motor de Flexão Gramatical e Espaço Dinâmico:** verbos direcionais procedurais e modulação de aspecto/intensidade. | **Futuro Longo Prazo** |
| **Fora de Escopo** | Realidade Mista / WebXR (reavaliar apenas caso haja app mobile/XR no futuro). | **Descartado por enquanto** |
