-- Analaitivu news items are English papers: show their own headline and opening lines once (no "In English" repeat).
UPDATE village_news SET title = title_orig, body = body_orig, title_orig = '', body_orig = ''
WHERE title_orig <> '' AND url IN (
  'https://www.lankanewspapers.com/2026/12/12/indian-firm-set-to-hand-over-analaitivu-hybrid-power-plant-within-two-months-after-trial-success',
  'https://www.dailymirror.lk/breaking-news/Delft-Nainativu-and-Analaitivu-set-for-round-the-clock-power/108-343592');
