import os
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import create_client, Client

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY")

security = HTTPBearer()


def get_public_supabase() -> Client:
    """Cliente anônimo para leitura pública (elenco e dashboard)."""
    return create_client(SUPABASE_URL, SUPABASE_ANON_KEY)


def get_admin_supabase(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> Client:
    """Valida o JWT do Admin e retorna o cliente autenticado para escrita no RLS."""
    token = credentials.credentials
    client = create_client(SUPABASE_URL, SUPABASE_ANON_KEY)

    try:
        user_response = client.auth.get_user(token)
        if not user_response or not user_response.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token inválido ou expirado.",
            )
        # Injeta o token nas requisições PostgREST para o RLS reconhecer auth.role() = 'authenticated'
        client.postgrest.auth(token)
        return client
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Não autorizado. Faça login novamente.",
        )
