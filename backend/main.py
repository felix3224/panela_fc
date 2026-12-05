from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from supabase import Client
from schemas import LoginRequest, MatchUpsertRequest
from auth import get_public_supabase, get_admin_supabase

app = FastAPI(title="Panela FC Hub API", version="1.0.0")

# Libera o acesso do Frontend (Vite local e Vercel em produção)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://panela-fc-ten.vercel.app",
        "https://panelafc.me",
        "https://www.panelafc.me",
        "http://localhost:5173",
    ],  # Na produção, você pode restringir para a URL da Vercel
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================================
# ROTAS PÚBLICAS (Elenco acessa sem precisar de login)
# ============================================================================


@app.get("/api/dashboard")
def get_dashboard(db: Client = Depends(get_public_supabase)):
    """Retorna tudo que o site precisa de uma vez: rankings, partidas e scouting."""
    rankings = (
        db.table("v_player_rankings")
        .select("*")
        .order("goal_contributions", desc=True)
        .order("avg_rating", desc=True)
        .execute()
    )

    matches = (
        db.table("matches")
        .select("*, match_stats(*, players(name, role, is_youth))")
        .order("id", desc=False)
        .execute()
    )

    scouting = (
        db.table("scouting_reports")
        .select("*, scouting_targets(*)")
        .eq("is_active", True)
        .limit(1)
        .execute()
    )

    return {
        "rankings": rankings.data,
        "matches": matches.data,
        "scouting": scouting.data[0] if scouting.data else None,
    }


# ============================================================================
# AUTENTICAÇÃO ADMIN
# ============================================================================


@app.post("/api/auth/login")
def admin_login(payload: LoginRequest, db: Client = Depends(get_public_supabase)):
    """Autentica o e-mail/senha criados no Supabase e devolve o access_token."""
    try:
        res = db.auth.sign_in_with_password(
            {
                "email": payload.email,
                "password": payload.password,
            }
        )
        return {
            "access_token": res.session.access_token,
            "user_email": res.user.email,
        }
    except Exception:
        raise HTTPException(status_code=401, detail="Email ou senha inválidos")


# ============================================================================
# ROTAS PROTEGIDAS (Apenas Admin logado)
# ============================================================================


@app.post("/api/admin/matches")
def create_match(payload: MatchUpsertRequest, db: Client = Depends(get_admin_supabase)):
    """Cadastra uma nova partida (ex: Semifinal vs Imparáveis) e suas estatísticas."""
    match_data = payload.model_dump(exclude={"stats", "played_at"})
    if payload.played_at:
        match_data["played_at"] = payload.played_at.isoformat()

    created_match = db.table("matches").insert(match_data).execute()
    if not created_match.data:
        raise HTTPException(status_code=400, detail="Erro ao salvar partida.")

    match_id = created_match.data[0]["id"]

    stats_rows = [{"match_id": match_id, **stat.model_dump()} for stat in payload.stats]
    if stats_rows:
        db.table("match_stats").insert(stats_rows).execute()

    return {"message": "Partida registrada com sucesso!", "match_id": match_id}


@app.put("/api/admin/matches/{match_id}")
def update_match(
    match_id: int, payload: MatchUpsertRequest, db: Client = Depends(get_admin_supabase)
):
    """Edita uma partida existente (ex: preencher as notas da Rodada 1)."""
    match_data = payload.model_dump(exclude={"stats", "played_at"})
    if payload.played_at:
        match_data["played_at"] = payload.played_at.isoformat()

    updated = db.table("matches").update(match_data).eq("id", match_id).execute()
    if not updated.data:
        raise HTTPException(status_code=404, detail="Partida não encontrada.")

    # Atualiza estatísticas (remove as antigas da partida e insere as atualizadas)
    db.table("match_stats").delete().eq("match_id", match_id).execute()
    stats_rows = [{"match_id": match_id, **stat.model_dump()} for stat in payload.stats]
    if stats_rows:
        db.table("match_stats").insert(stats_rows).execute()

    return {"message": f"Partida #{match_id} atualizada e rankings recalculados!"}
