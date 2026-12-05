import React, { useState, useEffect, useMemo } from "react";
import {
  Trophy, Users, Shield, Target, Footprints, Star, Lock, Unlock,
  Plus, Edit3, X, Check, Copy, Moon, Sun, AlertTriangle, Loader2, LogOut
} from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

interface PlayerRanking {
  id: string;
  name: string;
  role: string;
  is_youth: boolean;
  matches_played: number;
  total_goals: number;
  total_assists: number;
  goal_contributions: number;
  total_saves: number;
  avg_rating: number | null;
  rated_matches: number;
}

interface MatchStat {
  id?: number;
  player_id: string;
  goals: number;
  assists: number;
  saves: number;
  rating: number | null;
  highlight_note: string | null;
  players?: { name: string; role: string; is_youth: boolean };
}

interface MatchItem {
  id: number;
  round_label: string;
  opponent: string;
  goals_for: number;
  goals_against: number;
  own_goals_for: number;
  mvp_names: string[];
  headline: string;
  tactical_first_half: string;
  tactical_second_half: string;
  feedback_points: string[];
  match_stats: MatchStat[];
}

interface ScoutingTarget {
  id: number;
  player_name: string;
  threat_level: string;
  tag_label: string;
  description: string;
  sort_order: number;
}

interface ScoutingReport {
  id: number;
  stage: string;
  opponent: string;
  mindset_note: string;
  key_play: string;
  scouting_targets: ScoutingTarget[];
}

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState<"dashboard" | "rankings" | "matches" | "scouting">("dashboard");
  const [rankingFilter, setRankingFilter] = useState<"ga" | "goals" | "assists" | "rating">("ga");

  // Dados vindos da API FastAPI
  const [rankings, setRankings] = useState<PlayerRanking[]>([]);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [scouting, setScouting] = useState<ScoutingReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Autenticação Admin
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("panela_admin_token"));
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Modal de Edição / Criação de Partida
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [editingMatchId, setEditingMatchId] = useState<number | null>(null);
  const [formError, setFormError] = useState("");
  const [savingMatch, setSavingMatch] = useState(false);

  // Campos do Formulário de Partida
  const [roundLabel, setRoundLabel] = useState("");
  const [opponent, setOpponent] = useState("");
  const [goalsFor, setGoalsFor] = useState(0);
  const [goalsAgainst, setGoalsAgainst] = useState(0);
  const [ownGoalsFor, setOwnGoalsFor] = useState(0);
  const [mvpText, setMvpText] = useState("");
  const [headline, setHeadline] = useState("");
  const [tactical1H, setTactical1H] = useState("");
  const [tactical2H, setTactical2H] = useState("");
  const [feedbackText, setFeedbackText] = useState("");
  const [playerStatsForm, setPlayerStatsForm] = useState<
    Array<{
      player_id: string;
      name: string;
      goals: number;
      assists: number;
      saves: number;
      rating: string;
      highlight_note: string;
    }>
  >([]);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/dashboard`);
      if (!res.ok) throw new Error("Falha ao carregar dados da API");
      const data = await res.json();
      setRankings(data.rankings || []);
      setMatches(data.matches || []);
      setScouting(data.scouting || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  // Estatísticas Gerais da Campanha
  const summary = useMemo(() => {
    const wins = matches.filter((m) => m.goals_for > m.goals_against).length;
    const draws = matches.filter((m) => m.goals_for === m.goals_against).length;
    const losses = matches.filter((m) => m.goals_for < m.goals_against).length;
    const gf = matches.reduce((acc, m) => acc + m.goals_for, 0);
    const ga = matches.reduce((acc, m) => acc + m.goals_against, 0);
    return { total: matches.length, wins, draws, losses, gf, ga };
  }, [matches]);

  // Ordenação dinâmica dos Rankings
  const sortedRankings = useMemo(() => {
    const list = [...rankings];
    if (rankingFilter === "goals") {
      return list.sort((a, b) => b.total_goals - a.total_goals || b.goal_contributions - a.goal_contributions);
    }
    if (rankingFilter === "assists") {
      return list.sort((a, b) => b.total_assists - a.total_assists || b.goal_contributions - a.goal_contributions);
    }
    if (rankingFilter === "rating") {
      return list.sort((a, b) => (b.avg_rating ?? -1) - (a.avg_rating ?? -1));
    }
    return list.sort((a, b) => b.goal_contributions - a.goal_contributions || (b.avg_rating ?? 0) - (a.avg_rating ?? 0));
  }, [rankings, rankingFilter]);

  // Login Admin
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Erro ao autenticar");
      localStorage.setItem("panela_admin_token", data.access_token);
      setToken(data.access_token);
      setShowLoginModal(false);
      setPassword("");
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("panela_admin_token");
    setToken(null);
  };

  // Abrir Modal para Nova Partida ou Edição (ex: Rodada 1)
  const openMatchForm = (match?: MatchItem) => {
    setFormError("");
    if (match) {
      setEditingMatchId(match.id);
      setRoundLabel(match.round_label);
      setOpponent(match.opponent);
      setGoalsFor(match.goals_for);
      setGoalsAgainst(match.goals_against);
      setOwnGoalsFor(match.own_goals_for);
      setMvpText(match.mvp_names.join(", "));
      setHeadline(match.headline);
      setTactical1H(match.tactical_first_half);
      setTactical2H(match.tactical_second_half);
      setFeedbackText(match.feedback_points.join("\n"));

      const statsMapped = rankings.map((p) => {
        const existing = match.match_stats.find((s) => s.player_id === p.id);
        return {
          player_id: p.id,
          name: p.name,
          goals: existing?.goals ?? 0,
          assists: existing?.assists ?? 0,
          saves: existing?.saves ?? 0,
          rating: existing?.rating !== null && existing?.rating !== undefined ? String(existing.rating) : "",
          highlight_note: existing?.highlight_note ?? "",
        };
      });
      setPlayerStatsForm(statsMapped);
    } else {
      setEditingMatchId(null);
      setRoundLabel("Semifinal");
      setOpponent("Imparáveis");
      setGoalsFor(0);
      setGoalsAgainst(0);
      setOwnGoalsFor(0);
      setMvpText("");
      setHeadline("");
      setTactical1H("");
      setTactical2H("");
      setFeedbackText("");
      setPlayerStatsForm(
        rankings.map((p) => ({
          player_id: p.id,
          name: p.name,
          goals: 0,
          assists: 0,
          saves: 0,
          rating: "",
          highlight_note: "",
        }))
      );
    }
    setShowMatchModal(true);
  };

  // Salvar Partida (POST ou PUT)
  const handleSaveMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSavingMatch(true);

    // Filtra apenas jogadores que participaram (têm gol, ass, defesa, nota ou destaque)
    const activeStats = playerStatsForm
      .filter((s) => s.goals > 0 || s.assists > 0 || s.saves > 0 || s.rating.trim() !== "" || s.highlight_note.trim() !== "")
      .map((s) => ({
        player_id: s.player_id,
        goals: Number(s.goals) || 0,
        assists: Number(s.assists) || 0,
        saves: Number(s.saves) || 0,
        rating: s.rating.trim() === "" ? null : parseFloat(s.rating.replace(",", ".")),
        highlight_note: s.highlight_note.trim() || null,
      }));

    const payload = {
      round_label: roundLabel,
      opponent,
      goals_for: Number(goalsFor),
      goals_against: Number(goalsAgainst),
      own_goals_for: Number(ownGoalsFor),
      mvp_names: mvpText.split(",").map((s) => s.trim()).filter(Boolean),
      headline,
      tactical_first_half: tactical1H,
      tactical_second_half: tactical2H,
      feedback_points: feedbackText.split("\n").map((s) => s.trim()).filter(Boolean),
      stats: activeStats,
    };

    try {
      const url = editingMatchId
        ? `${API_URL}/api/admin/matches/${editingMatchId}`
        : `${API_URL}/api/admin/matches`;
      const method = editingMatchId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          handleLogout();
          throw new Error("Sessão expirada. Faça login novamente.");
        }
        const detailMsg = Array.isArray(data.detail)
          ? data.detail.map((d: any) => d.msg).join(" | ")
          : data.detail;
        throw new Error(detailMsg || "Erro ao salvar partida.");
      }

      setShowMatchModal(false);
      await fetchDashboard();
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSavingMatch(false);
    }
  };

  // Gerador de Texto Pronto para WhatsApp
  const copyWhatsAppReport = (match: MatchItem) => {
    const goalsList = match.match_stats
      .filter((s) => s.goals > 0)
      .map((s) => `${s.players?.name || s.player_id} (${s.goals})`)
      .join(", ");
    const assistsList = match.match_stats
      .filter((s) => s.assists > 0)
      .map((s) => `${s.players?.name || s.player_id} (${s.assists})`)
      .join(", ");
    const highlights = [...match.match_stats]
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .map((s) => `• ${s.rating ? `${s.rating.toFixed(1)} ` : ""}${s.players?.name || s.player_id}: ${s.highlight_note || ""}`)
      .join("\n");

    const text = `📋 *Resumo da Partida — ${match.round_label}*\n*Panela FC ${match.goals_for} x ${match.goals_against} ${match.opponent}*\n\n${match.headline} 🔥\n\n🏆 *Craque(s):* ${match.mvp_names.join(" & ")}\n\n⏱️ *Panorama Tático*\n• *1º Tempo:* ${match.tactical_first_half}\n• *2º Tempo:* ${match.tactical_second_half}\n\n📊 *Números*\n⚽ *Gols:* ${goalsList || "Nenhum"}${match.own_goals_for > 0 ? ` + ${match.own_goals_for} contra` : ""}\n👟 *Assistências:* ${assistsList || "Nenhuma"}\n\n🌟 *Notas & Destaques*\n${highlights}\n\n💡 *Pontos de Atenção*\n${match.feedback_points.map((f, i) => `${i + 1}. ${f}`).join("\n")}`;

    navigator.clipboard.writeText(text);
    setCopiedId(match.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const bgMain = darkMode ? "bg-[#1C222D] text-white" : "bg-slate-100 text-slate-900";
  const cardBg = darkMode ? "bg-[#232B3A] border-slate-700/70" : "bg-white border-slate-200 shadow-sm";
  const mutedText = darkMode ? "text-[#A8B2C1]" : "text-slate-500";

  return (
    <div className={`min-h-screen pb-24 transition-colors ${bgMain}`}>
      {/* HEADER OFICIAL PANELA FC */}
      <header className="bg-gradient-to-r from-[#0B2256] via-[#133273] to-[#1F4788] text-white shadow-lg sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white text-[#0B2256] font-black flex items-center justify-center shadow border-2 border-[#A8B2C1]">
              PFC
            </div>
            <div>
              <h1 className="font-extrabold text-lg tracking-tight leading-none">PANELA FC HUB</h1>
              <p className="text-xs text-[#A8B2C1] mt-0.5">Central Tática & Estatísticas</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition"
              title="Alternar tema"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {token ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => openMatchForm()}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Novo Jogo
                </button>
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-200 transition"
                  title="Sair do modo Admin"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowLoginModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition"
              >
                <Lock className="w-3.5 h-3.5" /> Admin
              </button>
            )}
          </div>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#1F4788]" />
            <p className={`text-sm ${mutedText}`}>Sincronizando dados com o vestiário...</p>
          </div>
        ) : (
          <>
            {/* ABA 1: DASHBOARD */}
            {activeTab === "dashboard" && (
              <div className="space-y-5">
                <div className="grid grid-cols-4 gap-2.5">
                  <div className={`p-3 rounded-xl border text-center ${cardBg}`}>
                    <p className={`text-[11px] uppercase font-semibold ${mutedText}`}>Jogos</p>
                    <p className="text-2xl font-black mt-0.5">{summary.total}</p>
                  </div>
                  <div className={`p-3 rounded-xl border text-center ${cardBg}`}>
                    <p className={`text-[11px] uppercase font-semibold ${mutedText}`}>Vitórias</p>
                    <p className="text-2xl font-black text-emerald-400 mt-0.5">{summary.wins}</p>
                  </div>
                  <div className={`p-3 rounded-xl border text-center ${cardBg}`}>
                    <p className={`text-[11px] uppercase font-semibold ${mutedText}`}>Gols Pró</p>
                    <p className="text-2xl font-black text-sky-400 mt-0.5">{summary.gf}</p>
                  </div>
                  <div className={`p-3 rounded-xl border text-center ${cardBg}`}>
                    <p className={`text-[11px] uppercase font-semibold ${mutedText}`}>Saldo</p>
                    <p className="text-2xl font-black mt-0.5">
                      {summary.gf - summary.ga > 0 ? `+${summary.gf - summary.ga}` : summary.gf - summary.ga}
                    </p>
                  </div>
                </div>

                {/* Líderes Rápidos */}
                <div className={`p-4 rounded-2xl border ${cardBg}`}>
                  <h2 className="font-bold text-sm uppercase tracking-wider text-[#A8B2C1] mb-3 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" /> Líderes da Competição
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {["goals", "assists", "rating"].map((metric) => {
                      const top = [...rankings].sort((a, b) => {
                        if (metric === "goals") return b.total_goals - a.total_goals;
                        if (metric === "assists") return b.total_assists - a.total_assists;
                        return (b.avg_rating ?? -1) - (a.avg_rating ?? -1);
                      })[0];
                      if (!top) return null;
                      return (
                        <div
                          key={metric}
                          className={`p-3 rounded-xl border ${darkMode ? "bg-[#1C222D]/80 border-slate-700" : "bg-slate-50 border-slate-200"}`}
                        >
                          <p className={`text-xs ${mutedText}`}>
                            {metric === "goals" ? "⚽ Artilheiro" : metric === "assists" ? "👟 Garçom" : "⭐ Maior Média"}
                          </p>
                          <p className="font-extrabold text-base mt-0.5">{top.name}</p>
                          <p className="text-xs font-bold text-sky-400 mt-0.5">
                            {metric === "goals"
                              ? `${top.total_goals} gols`
                              : metric === "assists"
                              ? `${top.total_assists} assistências`
                              : top.avg_rating
                              ? `Nota ${Number(top.avg_rating).toFixed(2)}`
                              : "Sem notas"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Última Partida */}
                {matches.length > 0 && (
                  <div className={`p-4 rounded-2xl border ${cardBg}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#1F4788] text-white">
                        Último Jogo • {matches[matches.length - 1].round_label}
                      </span>
                      <button
                        onClick={() => setActiveTab("matches")}
                        className="text-xs font-semibold text-sky-400 hover:underline"
                      >
                        Ver todos →
                      </button>
                    </div>
                    <div className="text-center py-3">
                      <p className="text-xl font-black">
                        Panela FC <span className="text-emerald-400">{matches[matches.length - 1].goals_for}</span> x{" "}
                        <span className="text-rose-400">{matches[matches.length - 1].goals_against}</span>{" "}
                        {matches[matches.length - 1].opponent}
                      </p>
                      <p className={`text-xs mt-1 ${mutedText}`}>{matches[matches.length - 1].headline}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ABA 2: RANKINGS */}
            {activeTab === "rankings" && (
              <div className="space-y-4">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {[
                    { id: "ga", label: "🔥 G+A (Geral)" },
                    { id: "goals", label: "⚽ Artilharia" },
                    { id: "assists", label: "👟 Garçons" },
                    { id: "rating", label: "⭐ Média Notas" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setRankingFilter(tab.id as any)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                        rankingFilter === tab.id
                          ? "bg-[#1F4788] text-white shadow"
                          : darkMode
                          ? "bg-[#232B3A] text-[#A8B2C1]"
                          : "bg-white text-slate-600 border"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
                  <div className="divide-y divide-slate-700/40">
                    {sortedRankings.map((player, index) => (
                      <div key={player.id} className="p-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center ${
                              index === 0
                                ? "bg-amber-400 text-slate-950"
                                : index === 1
                                ? "bg-slate-300 text-slate-900"
                                : index === 2
                                ? "bg-amber-700 text-white"
                                : "bg-slate-700/50 text-slate-400"
                            }`}
                          >
                            {index + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-sm">{player.name}</p>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#0B2256] text-[#A8B2C1] font-bold">
                                {player.role}
                              </span>
                              {player.is_youth && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">
                                  BASE
                                </span>
                              )}
                            </div>
                            <p className={`text-xs mt-0.5 ${mutedText}`}>
                              {player.total_goals}G • {player.total_assists}A • {player.matches_played} jogos
                              {player.total_saves > 0 ? ` • ${player.total_saves} defesas` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="text-base font-black text-sky-400">
                            {rankingFilter === "goals"
                              ? `${player.total_goals} G`
                              : rankingFilter === "assists"
                              ? `${player.total_assists} A`
                              : rankingFilter === "rating"
                              ? player.avg_rating
                                ? Number(player.avg_rating).toFixed(2)
                                : "—"
                              : `${player.goal_contributions} G+A`}
                          </p>
                          <p className={`text-[11px] ${mutedText}`}>
                            Média: {player.avg_rating ? Number(player.avg_rating).toFixed(2) : "N/A"} ({player.rated_matches}j)
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ABA 3: PARTIDAS & RELATÓRIOS */}
            {activeTab === "matches" && (
              <div className="space-y-4">
                {matches.map((match) => (
                  <div key={match.id} className={`p-4 rounded-2xl border space-y-3 ${cardBg}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-md bg-[#0B2256] text-white">
                        {match.round_label}
                      </span>
                      <div className="flex items-center gap-2">
                        {token && (
                          <button
                            onClick={() => openMatchForm(match)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 text-xs font-bold transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Editar Notas
                          </button>
                        )}
                        <button
                          onClick={() => copyWhatsAppReport(match)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 text-xs font-bold transition"
                        >
                          {copiedId === match.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedId === match.id ? "Copiado!" : "WhatsApp"}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-y border-slate-700/40 py-3">
                      <span className="font-extrabold text-base">Panela FC</span>
                      <span className="text-2xl font-black px-4 py-1 rounded-xl bg-[#0B2256] text-white">
                        {match.goals_for} x {match.goals_against}
                      </span>
                      <span className="font-extrabold text-base">{match.opponent}</span>
                    </div>

                    <p className="text-sm font-medium">{match.headline}</p>

                    <div className="space-y-2 text-xs">
                      <p>
                        <strong className="text-sky-400">1º Tempo:</strong> {match.tactical_first_half}
                      </p>
                      <p>
                        <strong className="text-sky-400">2º Tempo:</strong> {match.tactical_second_half}
                      </p>
                    </div>

                    {/* Notas da Partida */}
                    <div className="pt-2">
                      <p className={`text-xs font-bold uppercase mb-2 ${mutedText}`}>Notas & Destaques Individuais</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[...match.match_stats]
                          .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
                          .map((st) => (
                            <div
                              key={st.player_id}
                              className={`p-2.5 rounded-xl border text-xs ${
                                darkMode ? "bg-[#1C222D]/70 border-slate-700/70" : "bg-slate-50 border-slate-200"
                              }`}
                            >
                              <div className="flex items-center justify-between font-bold">
                                <span>{st.players?.name || st.player_id}</span>
                                <span
                                  className={`px-2 py-0.5 rounded font-black ${
                                    st.rating === null
                                      ? "bg-slate-600/40 text-slate-400"
                                      : st.rating >= 9
                                      ? "bg-emerald-500/20 text-emerald-400"
                                      : "bg-sky-500/20 text-sky-400"
                                  }`}
                                >
                                  {st.rating !== null ? Number(st.rating).toFixed(1) : "Sem nota"}
                                </span>
                              </div>
                              <p className={`mt-1 ${mutedText}`}>{st.highlight_note}</p>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ABA 4: DOSSIÊ PRÉ-JOGO (SCOUTING) */}
            {activeTab === "scouting" && scouting && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0B2256] to-[#1F4788] text-white shadow">
                  <span className="text-[11px] uppercase font-bold tracking-wider bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full">
                    {scouting.stage}
                  </span>
                  <h2 className="text-xl font-black mt-2">Panela FC 🆚 {scouting.opponent}</h2>
                  <p className="text-xs text-slate-200 mt-2 leading-relaxed">{scouting.mindset_note}</p>
                  <div className="mt-3 p-3 rounded-xl bg-black/25 text-xs">
                    <strong className="text-amber-300">⚠️ Jogada Principal Deles:</strong> {scouting.key_play}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[...scouting.scouting_targets]
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .map((target) => (
                      <div key={target.id} className={`p-3.5 rounded-xl border ${cardBg}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-sm">{target.player_name}</span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              target.threat_level === "CRÍTICO"
                                ? "bg-rose-500/20 text-rose-400"
                                : target.threat_level === "ALVO"
                                ? "bg-emerald-500/20 text-emerald-400"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {target.threat_level} • {target.tag_label}
                          </span>
                        </div>
                        <p className={`text-xs mt-1.5 ${mutedText}`}>{target.description}</p>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* NAVEGAÇÃO INFERIOR MOBILE-FIRST */}
      <nav
        className={`fixed bottom-0 inset-x-0 border-t z-30 ${
          darkMode ? "bg-[#1C222D]/95 border-slate-800" : "bg-white/95 border-slate-200"
        } backdrop-blur`}
      >
        <div className="max-w-3xl mx-auto grid grid-cols-4 py-2">
          {[
            { id: "dashboard", label: "Visão Geral", icon: Shield },
            { id: "rankings", label: "Rankings", icon: Trophy },
            { id: "matches", label: "Partidas", icon: Users },
            { id: "scouting", label: "Próximo Jogo", icon: Target },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as any)}
                className={`flex flex-col items-center gap-1 py-1 text-[11px] font-bold transition ${
                  active ? "text-sky-400" : mutedText
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* MODAL DE LOGIN ADMIN */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-2xl border p-5 space-y-4 ${cardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <Unlock className="w-4 h-4 text-sky-400" /> Acesso Comissão / Analista
              </h3>
              <button onClick={() => setShowLoginModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="text-xs font-bold block mb-1">E-mail Admin</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/50 border border-slate-700 text-sm"
                  placeholder="seu-email@exemplo.com"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Senha</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/50 border border-slate-700 text-sm"
                />
              </div>
              {authError && <p className="text-xs text-rose-400 font-semibold">{authError}</p>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 rounded-xl bg-[#1F4788] hover:bg-[#0B2256] text-white font-bold text-sm transition"
              >
                {authLoading ? "Entrando..." : "Entrar no Painel"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CRIAR / EDITAR PARTIDA (ADMIN) */}
      {showMatchModal && (
        <div className="fixed inset-0 bg-black/75 z-50 overflow-y-auto p-4">
          <div className={`max-w-2xl mx-auto rounded-2xl border p-5 space-y-4 my-6 ${cardBg}`}>
            <div className="flex items-center justify-between border-b border-slate-700/50 pb-3">
              <h3 className="font-extrabold text-base">
                {editingMatchId ? `Editar Partida #${editingMatchId}` : "Registrar Nova Partida"}
              </h3>
              <button onClick={() => setShowMatchModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveMatch} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold block mb-1">Fase / Rodada</label>
                  <input
                    required
                    value={roundLabel}
                    onChange={(e) => setRoundLabel(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Adversário</label>
                  <input
                    required
                    value={opponent}
                    onChange={(e) => setOpponent(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Gols Panela</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={goalsFor}
                    onChange={(e) => setGoalsFor(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Gols Adversário</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={goalsAgainst}
                    onChange={(e) => setGoalsAgainst(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Craque(s) do Jogo (separados por vírgula)</label>
                  <input
                    value={mvpText}
                    onChange={(e) => setMvpText(e.target.value)}
                    placeholder="Ex: Wesley, Madson"
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Gols Contra a Favor do Panela</label>
                  <input
                    type="number"
                    min={0}
                    value={ownGoalsFor}
                    onChange={(e) => setOwnGoalsFor(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">Frase de Impacto (Resumo)</label>
                <input
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Panorama 1º Tempo</label>
                  <textarea
                    required
                    rows={2}
                    value={tactical1H}
                    onChange={(e) => setTactical1H(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Panorama 2º Tempo</label>
                  <textarea
                    required
                    rows={2}
                    value={tactical2H}
                    onChange={(e) => setTactical2H(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">Pontos de Atenção (1 por linha)</label>
                <textarea
                  rows={2}
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-900/50 border border-slate-700"
                />
              </div>

              {/* Tabela de Notas e Estatísticas por Jogador */}
              <div>
                <p className="font-bold uppercase text-[11px] text-sky-400 mb-2">
                  Estatísticas & Notas Individuais (0 a 10)
                </p>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {playerStatsForm.map((st, idx) => (
                    <div
                      key={st.player_id}
                      className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-700/70 grid grid-cols-12 gap-2 items-center"
                    >
                      <span className="col-span-3 font-bold truncate">{st.name}</span>
                      <div className="col-span-2">
                        <span className="text-[10px] text-slate-400 block">Gols</span>
                        <input
                          type="number"
                          min={0}
                          value={st.goals}
                          onChange={(e) => {
                            const copy = [...playerStatsForm];
                            copy[idx].goals = Number(e.target.value);
                            setPlayerStatsForm(copy);
                          }}
                          className="w-full px-1.5 py-1 rounded bg-slate-800 border border-slate-700"
                        />
                      </div>
                      <div className="col-span-2">
                        <span className="text-[10px] text-slate-400 block">Ass</span>
                        <input
                          type="number"
                          min={0}
                          value={st.assists}
                          onChange={(e) => {
                            const copy = [...playerStatsForm];
                            copy[idx].assists = Number(e.target.value);
                            setPlayerStatsForm(copy);
                          }}
                          className="w-full px-1.5 py-1 rounded bg-slate-800 border border-slate-700"
                        />
                      </div>
                      <div className="col-span-2">
                        <span className="text-[10px] text-slate-400 block">Nota</span>
                        <input
                          type="text"
                          placeholder="8.5"
                          value={st.rating}
                          onChange={(e) => {
                            const copy = [...playerStatsForm];
                            copy[idx].rating = e.target.value;
                            setPlayerStatsForm(copy);
                          }}
                          className="w-full px-1.5 py-1 rounded bg-slate-800 border border-slate-700"
                        />
                      </div>
                      <div className="col-span-3">
                        <span className="text-[10px] text-slate-400 block">Destaque</span>
                        <input
                          type="text"
                          placeholder="Resumo..."
                          value={st.highlight_note}
                          onChange={(e) => {
                            const copy = [...playerStatsForm];
                            copy[idx].highlight_note = e.target.value;
                            setPlayerStatsForm(copy);
                          }}
                          className="w-full px-1.5 py-1 rounded bg-slate-800 border border-slate-700"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMatchModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-700 text-white font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingMatch}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold"
                >
                  {savingMatch ? "Salvando..." : "Salvar e Recalcular Rankings"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}