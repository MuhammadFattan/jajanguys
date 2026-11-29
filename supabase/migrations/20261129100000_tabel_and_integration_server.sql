CREATE TABLE IF NOT EXISTS public.device_push_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    token TEXT NOT NULL UNIQUE,

    platform TEXT NOT NULL DEFAULT 'android'
        CHECK (platform IN ('android', 'ios')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS
    idx_device_push_tokens_user_id
ON public.device_push_tokens(user_id);

ALTER TABLE public.device_push_tokens
ENABLE ROW LEVEL SECURITY;