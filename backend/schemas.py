from pydantic import BaseModel, Field, model_validator
from typing import List, Optional
from datetime import date


class LoginRequest(BaseModel):
    email: str
    password: str


class PlayerStatInput(BaseModel):
    player_id: str
    goals: int = Field(default=0, ge=0)
    assists: int = Field(default=0, ge=0)
    saves: int = Field(default=0, ge=0)
    rating: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    highlight_note: Optional[str] = None


class MatchUpsertRequest(BaseModel):
    round_label: str
    opponent: str
    goals_for: int = Field(ge=0)
    goals_against: int = Field(ge=0)
    own_goals_for: int = Field(default=0, ge=0)
    mvp_names: List[str] = []
    headline: str
    tactical_first_half: str
    tactical_second_half: str
    feedback_points: List[str] = []
    played_at: Optional[date] = None
    stats: List[PlayerStatInput]

    @model_validator(mode="after")
    def validate_match_math(self):
        total_player_goals = sum(s.goals for s in self.stats)
        total_assists = sum(s.assists for s in self.stats)

        # 1. A soma dos gols dos jogadores + gols contra tem que bater com o placar do Panelas
        if total_player_goals + self.own_goals_for != self.goals_for:
            raise ValueError(
                f"Conta não fecha: Gols dos jogadores ({total_player_goals}) + Gols contra ({self.own_goals_for}) "
                f"é diferente do placar do Panelas ({self.goals_for})."
            )

        # 2. Não pode haver mais assistências do que gols marcados por jogadores do time
        if total_assists > total_player_goals:
            raise ValueError(
                f"Conta não fecha: Total de assistências ({total_assists}) não pode ser maior que "
                f"os gols marcados pelos jogadores ({total_player_goals})."
            )

        return self
