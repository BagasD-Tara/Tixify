-- Jalankan script ini di SQL Editor pada Supabase Dashboard Anda.
-- Script ini membuat tabel tickets dengan Row Level Security (RLS) agar
-- setiap pengguna hanya dapat membaca, menambah, dan menghapus E-Tiket miliknya sendiri.

CREATE TABLE IF NOT EXISTS public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL,
  booking_code TEXT NOT NULL,
  movie_title TEXT NOT NULL,
  movie_genre TEXT NOT NULL DEFAULT '',
  movie_price TEXT NOT NULL,
  unit_price TEXT,
  poster_url TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT 'IMAX 2D',
  cinema_name TEXT NOT NULL,
  cinema_address TEXT NOT NULL DEFAULT '',
  studio_name TEXT NOT NULL DEFAULT 'Studio 1',
  show_date TEXT NOT NULL,
  show_time TEXT NOT NULL,
  seats TEXT NOT NULL,
  ticket_count TEXT NOT NULL DEFAULT '1',
  distance_km TEXT,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tickets_user_order_unique UNIQUE (user_id, order_id)
);

CREATE INDEX IF NOT EXISTS idx_tickets_user_id_purchased_at
  ON public.tickets (user_id, purchased_at DESC);

ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own tickets" ON public.tickets;
CREATE POLICY "Users can read their own tickets"
  ON public.tickets
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own tickets" ON public.tickets;
CREATE POLICY "Users can insert their own tickets"
  ON public.tickets
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own tickets" ON public.tickets;
CREATE POLICY "Users can update their own tickets"
  ON public.tickets
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own tickets" ON public.tickets;
CREATE POLICY "Users can delete their own tickets"
  ON public.tickets
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

