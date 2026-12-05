# ⚽ Panela FC Hub — Central Tática & Estatísticas

Plataforma web *mobile-first* desenvolvida para gerenciar as estatísticas, relatórios táticos, rankings e análises pré-jogo (scouting) do **Panela FC**.

## 🚀 Funcionalidades
* **Dashboard & Rankings Dinâmicos:** Artilharia, líderes de assistências, participações em gol (G+A) e média de notas recalculadas automaticamente via PostgreSQL View (`v_player_rankings`).
* **Relatórios Pós-Jogo & Exportação WhatsApp:** Histórico de partidas com panorama tático por tempo, notas individuais e geração de resumo formatado com 1 clique.
* **Dossiê Pré-Jogo (Scouting):** Mapeamento tático dos adversários e pontos de atenção.
* **Painel Admin & Integridade Matemática:** Autenticação via JWT (Supabase Auth) e validação no backend (`Pydantic`) que bloqueia inconsistências entre placar, gols e assistências.

## 🛠️ Stack Tecnológica
* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
* **Backend:** Python, FastAPI, Pydantic
* **Banco de Dados & Auth:** PostgreSQL (Supabase) com Row Level Security (RLS)