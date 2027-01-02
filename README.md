# Pallavi School Learning Platform

A school platform (admin, teacher, student and parent portals) with two built-in learning games:
**Cipher City** (Class 10 Maths) and **Cipher Science Lab** (Class 10 Science).

---

## 1. Open it in VS Code

1. Unzip `pallavi-platform.zip` somewhere easy, for example `Documents\pallavi-platform`.
2. Open VS Code → **File → Open Folder…** → choose the `pallavi-platform` folder.
3. If VS Code asks "Do you trust the authors?", click **Yes**.
4. VS Code will suggest a few extensions (Python, Live Server, Prettier). Click **Install** — they're optional but helpful.

You also need **Python 3** to build: download it from python.org. On Windows, tick **"Add Python to PATH"** during installation.

---

## 2. Folder layout

```
pallavi-platform/
├── build_all.py          ← run this after any change; it builds everything into dist/
├── config.json           ← Supabase project URL + publishable key for the online version
├── README.md
├── games/
│   ├── Cipher City Prime Agents.html   ← Maths game (master copy — edit game code here)
│   ├── Cipher Science Lab.html         ← Science game (master copy)
│   ├── mw_core.js        ← Chapter 1 stage system (Discover/Practice/Challenge/Master/Board/Boss)
│   ├── mw_ch1.js         ← Chapter 1 3D "Prime Forge" world
│   ├── mw_ch1_levels.js  ← Chapter 1 levels and questions
│   ├── gfx.js            ← 3D graphics toolkit: instancing, normal/alpha maps, shadows, GPU particles, glow
│   ├── hub.html          ← "Cipher Academy" Maths/Science hub (coins, medals, rank)
│   └── catalog.json      ← list of worlds/levels used for homework assignments
├── platform/
│   ├── app.html          ← page shell and all CSS styles
│   ├── core.js           ← data store, login, menus, setup wizard, demo data
│   ├── site.js           ← public home page (#/home, linked from the login page) + admin "Home Page" editor
│   ├── control.js        ← admin Control Centre (what each portal shows, notices, "view as")
│   ├── student.js        ← student portal: Play & Learn, Coding Arena, projects, ranking, profile
│   ├── staff.js          ← teacher/admin pages: students, teachers, sections, homework, settings, backup
│   ├── parent.js         ← parent portal
│   ├── school.js         ← attendance, exams & report cards, calendar/PTM, messages, doubt box, pop-ups
│   ├── updates.js        ← CBSE updates slider and its admin editor
│   ├── library.js        ← formula sheets, science notes, code cheat sheets
│   ├── code_content.js   ← Coding Arena levels (Python, JavaScript, C++) and projects
│   ├── robo.js           ← the robot puzzle engine used by the Coding Arena
│   ├── online.js         ← online mode: connects the platform to Supabase (only in the online build)
│   └── supabase_setup.sql← database setup — paste into Supabase SQL Editor once per school
└── dist/                 ← BUILT FILES (don't edit — they are overwritten by every build)
    ├── Pallavi School Online.html          ← online version (shared data in Supabase)
    ├── index.html                          ← same as above, named for Netlify
    ├── Pallavi School Learning Platform.html ← offline demo (data stays in one browser)
    ├── Cipher Academy.html                 ← just the games + hub
    └── Cipher City Prime Agents.html / Cipher Science Lab.html ← each game on its own
```

---

## 3. Build after making changes

Open the terminal in VS Code (**Ctrl + `**) and run:

```
python build_all.py
```

On Windows, if that says Python isn't found, try `py build_all.py`.

It prints the files it built in `dist/`. Always edit files in `games/` and `platform/`, never in `dist/`.

---

## 4. Run / preview

- **Easiest:** open `dist/Pallavi School Learning Platform.html` (offline demo) or `dist/Pallavi School Online.html` in **Google Chrome** (right-click → Open with → Chrome).
- **With Live Server:** right-click a file in `dist/` → **Open with Live Server**. The page reloads when you rebuild.

The offline demo keeps its data in that browser only. To start fresh, use admin → **Data & Backup**.

---

## 5. Where to change what

| I want to change… | Edit this file |
|---|---|
| Colours, fonts, spacing, layout | `platform/app.html` (the `<style>` section) |
| Public home page (slides, facilities, footer) | `platform/site.js` — or simply use admin → **Home Page** in the app |
| Login, menus, setup wizard, demo data | `platform/core.js` |
| Attendance, marks, report cards, PTM, messages, doubt box | `platform/school.js` |
| Parent portal | `platform/parent.js` |
| Student portal, Coding Arena screens | `platform/student.js` |
| Coding levels and projects | `platform/code_content.js` |
| Admin Control Centre | `platform/control.js` |
| CBSE updates slider defaults | `platform/updates.js` |
| Maths game (chapters 2–14, lighthouse, galaxy home) | `games/Cipher City Prime Agents.html` |
| Maths Chapter 1 stages and the Prime Forge | `games/mw_core.js`, `games/mw_ch1.js`, `games/mw_ch1_levels.js` |
| Science game (chapters, Reaction Lab) | `games/Cipher Science Lab.html` |
| 3D graphics effects in both games | `games/gfx.js` |
| Supabase project for the online version | `config.json` |
| Database tables and security rules | `platform/supabase_setup.sql` |

School name, logo, contact numbers, CBSE slides, notices and so on can be changed **inside the app by the admin** — no code needed.

---

## 6. Online version (Supabase)

`config.json` holds the Supabase **Project URL** and **publishable key**. The publishable key is designed to be inside the app; the database's security rules protect the data.

**Never** put the `service_role` / secret key or the database password in any file here.

### Setting up a new school
1. Create a new Supabase project (region: South Asia – Mumbai).
2. Supabase → **SQL Editor** → **New query** → paste all of `platform/supabase_setup.sql` → **Run**.
3. Supabase → **Authentication → Sign In / Providers** → turn **off** "Allow new users to sign up".
4. Put the new project's URL and publishable key into `config.json`.
5. Run `python build_all.py`.
6. Open `dist/Pallavi School Online.html` and complete the **First-time setup** straight away.

Keep one Supabase project for demos and a separate one for each real school.

### Publishing a link (Netlify)
1. Sign up at netlify.com (free) — sites dropped without an account are deleted within an hour.
2. Go to app.netlify.com/drop and drag in `dist/index.html`.
3. To update later: open the site in your Netlify dashboard → **Deploys** → drag in the new `dist/index.html`.

---

## 7. Keep a backup of your code

Optional but recommended: create a free **private** GitHub repository and push this folder (VS Code → Source Control → "Publish to GitHub"). Keep it **private** — it contains your project's configuration.
