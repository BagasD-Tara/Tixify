-- Jalankan script ini di SQL Editor pada Supabase Dashboard Anda.
-- Script ini membuat tabel upcoming_films dengan RLS dan mengisi 3 data upcoming film
-- khusus untuk akun ayundarisu@gmail.com (user_id: fa6008d1-8161-4ea3-ac8a-fd7767a10f82).

CREATE TABLE IF NOT EXISTS public.upcoming_films (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  genre TEXT NOT NULL,
  price INTEGER NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.upcoming_films ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own upcoming films" ON public.upcoming_films;
CREATE POLICY "Users can read their own upcoming films"
  ON public.upcoming_films
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

INSERT INTO public.upcoming_films (user_id, title, genre, price, description)
SELECT
  v.user_id,
  v.title,
  v.genre,
  v.price,
  v.description
FROM (
  VALUES
    (
      'fa6008d1-8161-4ea3-ac8a-fd7767a10f82'::uuid,
      'Dune: Messiah',
      'Sci-Fi / Adventure (Upcoming 2026)',
      60000,
      'Melanjutkan kisah Paul Atreides sebagai Kaisar Arrakis yang menghadapi konsekuensi politik dan ramalan masa depan di seluruh galaksi.'
    ),
    (
      'fa6008d1-8161-4ea3-ac8a-fd7767a10f82'::uuid,
      'Spider-Man: Brand New Day',
      'Action / Superhero (Upcoming 2026)',
      55000,
      'Babak baru kehidupan Peter Parker di New York setelah dunia melupakan identitas aslinya, menghadapi ancaman baru yang menguji tekadnya.'
    ),
    (
      'fa6008d1-8161-4ea3-ac8a-fd7767a10f82'::uuid,
      'The Odyssey',
      'Historical / Epic Drama (Upcoming 2026)',
      65000,
      'Adaptasi epik perjalanan panjang Odysseus mengarungi lautan penuh rintangan demi kembali ke tanah airnya di Ithaca.'
    )
) AS v(user_id, title, genre, price, description)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.upcoming_films f
  WHERE f.user_id = 'fa6008d1-8161-4ea3-ac8a-fd7767a10f82'::uuid
);

