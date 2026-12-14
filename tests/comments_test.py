"""Page comments (stage 31) tests on a local copy (tests/edit_schema.sql + stage30 + stage31). Made-up people only.
Runs in one transaction and rolls back. Never point it at the live database."""
import psycopg2, uuid
conn = psycopg2.connect(host="/var/run/postgresql", port=5499, dbname="rt", user="postgres"); conn.autocommit = True
cur = conn.cursor(); R = []
def U(n): return str(uuid.uuid5(uuid.NAMESPACE_DNS, n))
def act(who):
    cur.execute("reset role")
    cur.execute("select set_config('request.jwt.claim.sub',%s,false)", ("" if who is None else U(who),))
    cur.execute("set role " + ("anon" if who is None else "authenticated"))
def q(sql, a=()):
    cur.execute(sql, a)
    try: return cur.fetchall()
    except psycopg2.ProgrammingError: return None
def tryq(sql, a=()):
    cur.execute("savepoint s")
    try: r = q(sql, a); cur.execute("release savepoint s"); return True, r
    except psycopg2.Error as e: cur.execute("rollback to savepoint s"); return False, (e.pgerror or str(e)).split("\n")[0].replace("ERROR:  ", "")
def check(n, ok, d=""): R.append((n, bool(ok), d))
def sysq(sql, a=()): cur.execute("reset role"); return q(sql, a)

cur.execute("begin")
for n in ["admin1", "admin2", "owner", "parent"]:
    sysq("insert into auth.users(id,email) values (%s,%s)", (U(n), n + "@test.example"))
sysq("insert into private.admins values (%s,1),(%s,2)", (U("admin1"), U("admin2")))

act(None); check("Visitor sees the 6 WhatsApp comments", q("select count(*) from page_comments where page='meipadam-5'")[0][0] == 6)
check("No phone numbers in the seeded comments", sysq("select count(*) from page_comments where body ~ '[0-9]{3}[) -]*[0-9]{3}-[0-9]{4}' or name ~ '[0-9]'")[0][0] == 0)
act(None); ok, r = tryq("select add_page_comment('meipadam-5','Kavitha','Lovely morning, thank you!')"); check("Visitor can leave a comment without signing in", ok, r)
act(None); check("New comment is hidden from visitors until approved", q("select count(*) from page_comments")[0][0] == 6)
act("parent"); check("Signed-in parent can't see waiting comments", q("select count(*) from page_comments where status='pending'")[0][0] == 0)
act("admin2"); check("Tier 2 admin can't see waiting comments", q("select count(*) from page_comments where status='pending'")[0][0] == 0)
act("admin1"); pend = q("select id, status from page_comments where status='pending'"); check("Lead admin sees the waiting comment", len(pend) == 1)
cid = pend[0][0]
act("admin2"); ok, r = tryq("select decide_page_comment(%s,'approved','pending')", (cid,)); check("Tier 2 admin can't approve", not ok, r)
act("parent"); ok, r = tryq("select decide_page_comment(%s,'approved','pending')", (cid,)); check("Parent can't approve", not ok, r)
act(None); ok, r = tryq("select decide_page_comment(%s,'approved','pending')", (cid,)); check("Visitor can't approve", not ok, r)
act("admin1"); ok, r = tryq("select decide_page_comment(%s,'approved','pending')", (cid,)); check("Lead admin approves", ok, r)
act(None); check("Approved comment now shows to visitors", q("select count(*) from page_comments")[0][0] == 7)
act("admin1"); ok, r = tryq("select decide_page_comment(%s,'hidden','pending')", (cid,)); check("Old open screen can't undo a newer decision", not ok and "Someone else" in str(r), r)
ok, r = tryq("select decide_page_comment(%s,'hidden','approved')", (cid,)); check("Lead admin can hide an approved comment", ok, r)
act(None); check("Hidden comment disappears for visitors", q("select count(*) from page_comments")[0][0] == 6)
check("Every decision is logged", sysq("select count(*) from admin_log where action like 'comment %%'")[0][0] == 2)
act(None)
for nm, body, want in [("", "Nice", "name"), ("K", "Nice", "name"), ("Kavi", "", "comment"), ("Kavi", " ", "comment")]:
    ok, r = tryq("select add_page_comment('meipadam-5',%s,%s)", (nm, body)); check(f"Refused: name={nm!r} comment={body!r}", not ok, r)
ok, r = tryq("select add_page_comment('another-page','Kavi','Hi there')"); check("Refused on a page not open for comments", not ok, r)
ok, r = tryq("select add_page_comment('meipadam-5',%s,%s)", ("N" * 200, "x" * 5000))
check("Very long name and comment are cut (60 / 1000)", ok and sysq("select max(char_length(name)), max(char_length(body)) from page_comments where status='pending'")[0] == (60, 1000), r)
act(None)
ok, r = tryq("insert into page_comments(page,name,body,status) values ('meipadam-5','Spam','Approved by me','approved') returning id"); check("Visitor can't write an approved comment directly", not ok, r)
ok, r = tryq("update page_comments set body='changed' returning id"); check("Visitor can't change comments", (not ok) or r == [], r)
ok, r = tryq("delete from page_comments returning id"); check("Visitor can't delete comments", (not ok) or r == [], r)
act("admin1"); ok, r = tryq("delete from page_comments returning id"); check("Even the lead admin can't delete (hide instead)", (not ok) or r == [], r)
act(None)
sysq("delete from page_comments where status='pending'"); act(None)
for i in range(200): q("select add_page_comment('meipadam-5','Bot','spam spam')")
ok, r = tryq("select add_page_comment('meipadam-5','Bot','one too many')"); check("Stops at 200 waiting comments (spam flood)", not ok, r)

cur.execute("rollback")
w = max(len(n) for n, _, _ in R)
for n, ok, d in R: print(("PASS " if ok else "FAIL ") + n.ljust(w) + ("" if ok else "  " + str(d)))
print(f"\n{sum(o for _, o, _ in R)}/{len(R)} passed")
