"""Editing posts (stage 30) tests, run on a local Postgres copy of the live tables and access rules
(tests/edit_schema.sql), made-up people only. Never point it at the live database.
How to run: create a local database "rt" (port 5499), load tests/edit_schema.sql then supabase/stage30.sql, then
    python3 tests/edit_test.py
Runs inside one transaction and rolls back."""
import psycopg2, uuid
conn = psycopg2.connect(host="/var/run/postgresql", port=5499, dbname="rt", user="postgres"); conn.autocommit = True
cur = conn.cursor(); R = []
def U(n): return str(uuid.uuid5(uuid.NAMESPACE_DNS, n))
def act(who):
    cur.execute("reset role")
    if who is None:
        cur.execute("select set_config('request.jwt.claim.sub','',false)"); cur.execute("set role anon")
    else:
        cur.execute("select set_config('request.jwt.claim.sub',%s,false)", (U(who),)); cur.execute("set role authenticated")
def sys(): cur.execute("reset role")
def q(sql, a=()):
    cur.execute(sql, a)
    try: return cur.fetchall()
    except psycopg2.ProgrammingError: return None
def tryq(sql, a=()):
    cur.execute("savepoint s")
    try: r = q(sql, a); cur.execute("release savepoint s"); return True, r
    except psycopg2.Error as e: cur.execute("rollback to savepoint s"); return False, (e.pgerror or str(e)).split("\n")[0].replace("ERROR:  ", "")
def check(name, ok, d=""): R.append((name, bool(ok), d))
def one(sql, a=()): sys(); return q(sql, a)[0][0]
def seen(m): return one("select coalesce(edited_at, created_at) from chat_messages where id=%s", (m,))
def edit(who, m, body, s=None):
    act(who); return tryq("select public.edit_post(%s,%s,%s)", (m, body, s if s is not None else seen_cached[m]))

cur.execute("begin")
for n in ["ownerA", "ownerB", "teachT", "parentP", "admin1", "admin2", "stranger"]:
    cur.execute("insert into auth.users(id,email) values (%s,%s)", (U(n), n + "@test.example"))
q("insert into private.admins values (%s,1),(%s,2)", (U("admin1"), U("admin2")))
gA = one("insert into groups(owner_id,name) values (%s,'School A') returning id", (U("ownerA"),))
gB = one("insert into groups(owner_id,name) values (%s,'School B') returning id", (U("ownerB"),))
kA = one("insert into classes(group_id,name,teacher_id) values (%s,'Beginners',%s) returning id", (gA, U("teachT")))
kB = one("insert into classes(group_id,name) values (%s,'Other') returning id", (gB,))
stT = one("insert into staff(group_id,role,user_id,confirmed) values (%s,'teacher',%s,true) returning id", (gA, U("teachT")))
sP = one("insert into students(class_id,guardian_id,first_name,status) values (%s,%s,'Kid','active') returning id", (kA, U("parentP")))
def post(who, k, g, body):
    return one("insert into chat_messages(group_id,class_id,kind,from_teacher,sender_id,body) values (%s,%s,'homework',true,%s,%s) returning id", (g, k, U(who), body))
def chat(who, teacher, body, ago="0"):
    return one(f"insert into chat_messages(group_id,student_id,kind,from_teacher,sender_id,body,created_at) values (%s,%s,'chat',%s,%s,%s,now()-interval '{ago} minutes') returning id", (gA, sP, teacher, U(who), body))
pO = post("ownerA", kA, gA, "Practise adavu 1-4"); pT = post("teachT", kA, gA, "Teacher T homework"); pB = post("ownerB", kB, gB, "School B post")
cT = chat("teachT", True, "Hello from T"); cTold = chat("teachT", True, "Old message", "16"); cO = chat("ownerA", True, "Hello from owner"); cP = chat("parentP", False, "Hi teacher")
seen_cached = {m: seen(m) for m in [pO, pT, pB, cT, cTold, cO, cP]}

# Class posts
ok, r = edit("ownerA", pO, "Practise adavu 1-5")
check("Owner edits own class post", ok and one("select body from chat_messages where id=%s", (pO,)) == "Practise adavu 1-5", r)
check("Edit is marked Edited (edited_at set)", one("select edited_at is not null from chat_messages where id=%s", (pO,)))
check("Earlier wording kept", one("select count(*) from message_edits where message_id=%s and old_body='Practise adavu 1-4'", (pO,)) == 1)
ok, r = edit("ownerA", pO, "Practise adavu 1-6")   # stale version from the screen
check("Old screen (second device) save refused", not ok and "Someone else changed" in str(r), r)
check("Refused save wrote nothing", one("select body from chat_messages where id=%s", (pO,)) == "Practise adavu 1-5" and one("select count(*) from message_edits where message_id=%s", (pO,)) == 1)
ok, r = edit("ownerA", pO, "Practise adavu 1-6", seen(pO))
check("Save from the latest version works", ok, r)
ok, r = edit("ownerA", pT, "Owner fixed T's homework"); check("School owner can edit a teacher's class post", ok, r)
seen_cached[pT] = seen(pT)
ok, r = edit("teachT", pT, "T edits own homework"); check("Teacher edits own class post", ok, r); seen_cached[pT] = seen(pT)
ok, r = edit("teachT", pO, "T edits owner's post"); check("Teacher cannot edit the owner's class post", not ok, r)
ok, r = edit("ownerB", pO, "Hijack", seen(pO)); check("Owner of another school cannot edit", not ok, r)
ok, r = edit("parentP", pO, "Parent edit", seen(pO)); check("Parent cannot edit a class post", not ok, r)
ok, r = edit("stranger", pO, "x", seen(pO)); check("Signed-in stranger cannot edit", not ok, r)
ok, r = edit("admin1", pO, "x", seen(pO)); check("Lead admin cannot edit (view only)", not ok, r)
act(None); ok, r = tryq("select public.edit_post(%s,'x',%s)", (pO, seen(pO))); check("Visitor (not signed in) cannot edit", not ok, r)
ok, r = edit("ownerA", pO, "   ", seen(pO)); check("Empty text refused", not ok, r)
n0 = one("select count(*) from message_edits where message_id=%s", (pO,))
ok, r = edit("ownerA", pO, one("select body from chat_messages where id=%s", (pO,)), seen(pO))
check("Saving unchanged text adds no history", ok and one("select count(*) from message_edits where message_id=%s", (pO,)) == n0, r)
ok, r = edit("ownerA", pO, "y" * 2500, seen(pO)); check("Very long text is cut at 2000 like new posts", ok and one("select char_length(body) from chat_messages where id=%s", (pO,)) == 2000, r)
sys(); q("update staff set confirmed=false where id=%s", (stT,))
ok, r = edit("teachT", pT, "after removal", seen(pT)); check("Teacher removed from the school cannot edit", not ok, r)
sys(); q("update staff set confirmed=true where id=%s", (stT,))

# Chat messages
ok, r = edit("teachT", cT, "Hello from T (fixed)"); check("Teacher edits own chat message within 15 min", ok, r)
ok, r = edit("teachT", cTold, "too late"); check("Teacher cannot edit after 15 minutes", not ok and "15 minutes" in str(r), r)
ok, r = edit("ownerA", cT, "owner rewrites T", seen(cT)); check("Owner cannot rewrite another teacher's chat message", not ok, r)
ok, r = edit("teachT", cO, "T rewrites owner"); check("Teacher cannot rewrite the owner's chat message", not ok, r)
ok, r = edit("parentP", cP, "parent edit"); check("Parent cannot edit chat (teachers only for now)", not ok, r)
ok, r = edit("teachT", cP, "T rewrites parent"); check("Teacher cannot edit a parent's message", not ok, r)

# Who sees the earlier wording
act("ownerA"); check("School owner sees earlier wording", q("select count(*) from message_edits")[0][0] >= 3)
act("admin1"); check("Lead admin sees earlier wording", q("select count(*) from message_edits")[0][0] >= 3)
act("admin2"); check("Tier 2 admin cannot see earlier wording", q("select count(*) from message_edits")[0][0] == 0)
act("teachT"); check("Teacher cannot see earlier wording", q("select count(*) from message_edits")[0][0] == 0)
act("parentP"); check("Parent cannot see earlier wording", q("select count(*) from message_edits")[0][0] == 0)
act("ownerB"); check("Other school cannot see earlier wording", q("select count(*) from message_edits")[0][0] == 0)
act("parentP"); check("Parent sees the edited post and the Edited mark", q("select body, edited_at is not null from chat_messages where id=%s", (pT,)) == [("T edits own homework", True)])

# Back doors
act("ownerA"); ok, r = tryq("update chat_messages set body='direct' where id=%s returning id", (pO,))
check("Direct change without edit_post does nothing", (not ok) or r == [], r)
ok, r = tryq("insert into message_edits(message_id,group_id,old_body,edited_by) values (%s,%s,'fake',auth.uid())", (pO, gA))
check("Nobody can write fake history", not ok, r)
ok, r = tryq("delete from message_edits returning id"); check("Nobody can delete history directly", (not ok) or r == [], r)
sys(); q("update groups set deleted_at=now() where id=%s", (gA,))
ok, r = edit("ownerA", pO, "after delete", seen(pO)); check("Deleted school cannot edit", not ok, r)

cur.execute("rollback")
w = max(len(n) for n, _, _ in R)
for n, ok, d in R: print(("PASS " if ok else "FAIL ") + n.ljust(w) + ("" if ok else "  " + str(d)))
print(f"\n{sum(o for _, o, _ in R)}/{len(R)} passed")
