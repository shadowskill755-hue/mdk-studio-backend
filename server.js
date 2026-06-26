require("dotenv").config();
const express = require("express");
const session = require("express-session");
const pgSessionFactory = require("connect-pg-simple");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const cors = require("cors");
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const PgSession = pgSessionFactory(session);
const app = express();

app.use(express.json({ limit: "2mb" }));
app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })
);

app.use(
  session({
    store: new PgSession({ pool, createTableIfMissing: true }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: true,
      sameSite: "none",
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const { rows } = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    done(null, rows[0] || false);
  } catch (err) {
    done(err);
  }
});

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${process.env.BACKEND_URL}/auth/google/callback`,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const googleId = profile.id;
        const email = profile.emails?.[0]?.value || null;
        const name = profile.displayName || "Creator";
        const avatar = profile.photos?.[0]?.value || null;

        const existing = await pool.query("SELECT * FROM users WHERE google_id = $1", [googleId]);
        let user;
        if (existing.rows.length) {
          const upd = await pool.query(
            "UPDATE users SET email=$1, name=$2, avatar_url=$3 WHERE google_id=$4 RETURNING *",
            [email, name, avatar, googleId]
          );
          user = upd.rows[0];
        } else {
          const ins = await pool.query(
            "INSERT INTO users (google_id, email, name, avatar_url) VALUES ($1,$2,$3,$4) RETURNING *",
            [googleId, email, name, avatar]
          );
          user = ins.rows[0];
        }
        done(null, user);
      } catch (err) {
        done(err);
      }
    }
  )
);

// ---------- auth routes ----------
app.get("/auth/google", passport.authenticate("google", { scope: ["profile", "email"] }));

app.get(
  "/auth/google/callback",
  passport.authenticate("google", { failureRedirect: `${process.env.FRONTEND_URL}?login=failed` }),
  (req, res) => res.redirect(`${process.env.FRONTEND_URL}?login=success`)
);

app.post("/auth/logout", (req, res) => {
  req.logout(() => res.json({ ok: true }));
});

function requireAuth(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ error: "Not logged in" });
}

// ---------- user + project API ----------
app.get("/api/me", (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: "Not logged in" });
  const { id, name, email, avatar_url } = req.user;
  res.json({ id, name, email, avatarUrl: avatar_url });
});

app.get("/api/project", requireAuth, async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM projects WHERE user_id = $1", [req.user.id]);
  if (!rows.length) return res.json(null);
  const p = rows[0];
  res.json({
    name: p.name,
    code: p.code,
    interfaces: p.interfaces,
    functionConfigs: p.function_configs,
    nextInterfaceId: p.next_interface_id,
    updatedAt: p.updated_at,
  });
});

app.put("/api/project", requireAuth, async (req, res) => {
  const { name, code, interfaces, functionConfigs, nextInterfaceId } = req.body;
  try {
    await pool.query(
      `INSERT INTO projects (user_id, name, code, interfaces, function_configs, next_interface_id)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (user_id) DO UPDATE SET
         name = EXCLUDED.name,
         code = EXCLUDED.code,
         interfaces = EXCLUDED.interfaces,
         function_configs = EXCLUDED.function_configs,
         next_interface_id = EXCLUDED.next_interface_id,
         updated_at = now()`,
      [
        req.user.id,
        name || "My Bot",
        code || "",
        JSON.stringify(interfaces || []),
        JSON.stringify(functionConfigs || {}),
        nextInterfaceId || 1,
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Save failed" });
  }
});

app.get("/", (req, res) => res.send("MDK Studio backend is running."));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`MDK Studio backend listening on port ${PORT}`));
