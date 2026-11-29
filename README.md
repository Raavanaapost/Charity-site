# PractySync

A simple practice app: the teacher sets up a class and sends each student a link, the student (or parent) registers, taps Start to practise, and the teacher sees who practised.

- Plain HTML, CSS and JavaScript. No build step.
- Pages: `index.html` (front), `signin.html` (sign in / create teacher), `home.html` (after sign-in).
- Logins and data: Supabase project "practysync" (see `config.js`; database steps in `supabase/`).
- Hosting: Netlify site "practysync", this branch only (`netlify.toml`).
- Three looks while the logo is being chosen: add `?look=1`, `?look=2` or `?look=3` to any address.

Built one screen at a time. Done: screen 1 (front page and sign in). Next: screen 2 (teacher names the class and adds students).
