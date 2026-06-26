CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  google_id TEXT UNIQUE NOT NULL,
  email TEXT,
  name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name TEXT DEFAULT 'My Bot',
  code TEXT,
  interfaces JSONB,
  function_configs JSONB,
  next_interface_id INTEGER DEFAULT 1,
  updated_at TIMESTAMP DEFAULT now(),
  UNIQUE(user_id)
);
