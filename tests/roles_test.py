"""One-email, every-role tests for Gurushishya, run on a private copy of the live database
(same tables, access rules, functions and triggers; made-up people only).
How to run: build a local Postgres copy of the live schema (tables, constraints, policies, functions with
their grants, triggers; auth.uid() reads request.jwt.claim.sub), name it "rt", then: python3 tests/roles_test.py
It runs inside one transaction and rolls back, so it leaves nothing behind. Never point it at the live database."""
import psycopg2, uuid, sys, datetime

conn = psycopg2.connect(host="/var/run/postgresql", port=5499, dbname="rt", user="postgres")
conn.autocommit = True
cur = conn.cursor()
RESULTS = []

def U(name): return str(uuid.uuid5(uuid.NAMESPACE_DNS, name))
PEOPLE = {
    "multi":  ("multi.role@test.example", "Arun (one email, every role)"),
    "ownerB": ("owner.b@test.example", "Owner of School B"),
    "ownerC": ("owner.c@test.example", "Owner of School C"),
    "teachT": ("teacher.t@test.example", "Teacher T (no school of their own)"),
    "parentO": ("other.parent@test.example", "Another parent"),
    "admin":  ("admin@test.example", "Gurushishya admin"),
}

def reset():
    cur.execute("""do $$ declare r record; begin
      for r in select tablename from pg_tables where schemaname='public' loop execute 'truncate public.'||quote_ident(r.tablename)||' cascade'; end loop;
      truncate private.admins cascade; truncate auth.users cascade;
      if to_regclass('private.removed_accounts') is not null then truncate private.removed_accounts; end if; end $$;""")
    for k, (em, nm) in PEOPLE.items():
        cur.execute("insert into auth.users(id,email,email_confirmed_at) values (%s,%s,now())", (U(k), em))

def act(who):
    """Run the next statements as this signed-in person (like the app does), or as a visitor (None)."""
    cur.execute("reset role")
    if who is None:
        cur.execute("select set_config('request.jwt.claim.sub','',false), set_config('request.jwt.claim.role','anon',false)")
        cur.execute("set role anon")
    else:
        cur.execute("select set_config('request.jwt.claim.sub',%s,false), set_config('request.jwt.claim.role','authenticated',false)", (U(who),))
        cur.execute("set role authenticated")

def q(sql, args=()):
    cur.execute(sql, args)
    try: return cur.fetchall()
    except psycopg2.ProgrammingError: return None

def tryq(sql, args=()):
    cur.execute("savepoint s")
    try:
        r = q(sql, args); cur.execute("release savepoint s"); return True, r
    except psycopg2.Error as e:
        cur.execute("rollback to savepoint s"); return False, (e.pgerror or str(e)).split("\n")[0].replace("ERROR:  ", "")

def check(area, name, ok, detail=""):
    RESULTS.append((area, name, bool(ok), detail))

def expect_ok(area, name, sql, args=()):
    ok, r = tryq(sql, args); check(area, name, ok, "" if ok else f"refused: {r}")
    return r if ok else None

def expect_refused(area, name, sql, args=()):
    ok, r = tryq(sql, args); check(area, name, not ok, f"was allowed (should be refused)" if ok else f"refused as expected: {r}"); return r

def count(sql, args=()):
    return q(sql, args)[0][0]

cur.execute("begin")
reset()

# ---------- Set up: three schools ----------
def start_school(who, name, slug):
    act(who)
    q("insert into applicants(user_id,name,status,agreed_at) values (auth.uid(),%s,'pending',now())", (name,))
    gid = q("insert into groups(owner_id,slug,name,art_type,teacher_name,agreed_at) values (auth.uid(),%s,%s,'yoga',%s,now()) returning id, approved",
            (slug, name, PEOPLE[who][1]))[0]
    return gid

A = "School A"
act("multi")
ok, r = tryq("insert into applicants(user_id,name,status,agreed_at) values (auth.uid(),'Arun','pending',now())")
check("1 School owner", "Registers as a school (auto-approved)", ok and count("select count(*) from applicants where user_id=auth.uid() and status='approved'") == 1, "" if ok else r)
gA = expect_ok("1 School owner", "Creates own school A", "insert into groups(owner_id,slug,name,art_type,teacher_name,agreed_at) values (auth.uid(),'school-a','School A','yoga','Arun',now()) returning id, approved")
check("1 School owner", "School A is approved straight away", gA and gA[0][1], str(gA))
gA = gA[0][0]
cA1 = expect_ok("1 School owner", "Adds a class in own school", "insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code) values (%s,'A1 Yoga',6,'10:00',60,'codeA1xx') returning id", (gA,))[0][0]
expect_ok("1 School owner", "Adds a second class", "insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code) values (%s,'A2 Yoga',0,'10:00',60,'codeA2xx') returning id", (gA,))
sA = expect_ok("1 School owner", "Adds a student (parent invite) to own class", "insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Kavi',false,'other.parent@test.example') returning id, consent_token", (cA1,))[0]

gB = start_school("ownerB", "School B", "school-b")[0]
act("ownerB")
cB1 = q("insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code) values (%s,'B1 Dance',2,'17:00',60,'codeB1xx') returning id", (gB,))[0][0]
cB2 = q("insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code) values (%s,'B2 Dance',3,'17:00',60,'codeB2xx') returning id", (gB,))[0][0]
sB2 = q("insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Nila',false,'other.parent@test.example') returning id", (cB2,))[0][0]
gC = start_school("ownerC", "School C", "school-c")[0]
act("ownerC")
cC1 = q("insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code) values (%s,'C1 Veena',4,'18:00',60,'codeC1xx') returning id", (gC,))[0][0]
cW = q("insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code,kind,on_date,seats) values (%s,'C Workshop',0,'07:30',180,'codeCWxx','workshop',current_date+5,20) returning id", (gC,))[0][0]

# ---------- 2: Teacher in another school ----------
act("ownerB")
tok = uuid.uuid4().hex
stB = q("insert into staff(group_id,role,name,token,confirmed) values (%s,'teacher','Arun',%s,true) returning id", (gB, tok))[0][0]
q("update classes set teacher_staff=%s where id=%s", (stB, cB1))
act("multi")
expect_ok("2 Teacher in School B", "Accepts School B's teacher invite", "select staff_accept(%s)", (tok,))
check("2 Teacher in School B", "Sees School B in the school list", count("select count(*) from groups where id=%s", (gB,)) == 1)
check("2 Teacher in School B", "Is the teacher of class B1", count("select count(*) from classes where id=%s and teacher_id=auth.uid()", (cB1,)) == 1)
act("ownerB"); q("insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Mira',false,'x@test.example')", (cB1,))
act("multi")
check("2 Teacher in School B", "Sees the students in B1 (their class)", count("select count(*) from students where class_id=%s", (cB1,)) == 1)
check("2 Teacher in School B", "Cannot see students in B2 (not their class)", count("select count(*) from students where class_id=%s", (cB2,)) == 0)
expect_refused("2 Teacher in School B", "Cannot change School B's details (only the owner can)", "update groups set name='Hacked' where id=%s returning id", (gB,)) if False else None
n = q("update groups set name='Hacked' where id=%s returning id", (gB,))
check("2 Teacher in School B", "Cannot change School B's details (only the owner can)", len(n) == 0)
n = q("insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code) select %s,'Sneaky',1,'10:00',60,'sneaky12' where false returning id", (gB,))
expect_refused("2 Teacher in School B", "Cannot add classes to School B", "insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code) values (%s,'Sneaky',1,'10:00',60,'sneaky12')", (gB,))
expect_refused("2 Teacher in School B", "Cannot invite other teachers to School B", "insert into staff(group_id,role,name,token,confirmed) values (%s,'teacher','Friend',%s,true)", (gB, uuid.uuid4().hex))
expect_ok("2 Teacher in School B", "Adds a student to their own class B1", "insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Ravi',false,'y@test.example')", (cB1,))
expect_refused("2 Teacher in School B", "Cannot add a student to B2", "insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Ravi',false,'y@test.example')", (cB2,))
act("ownerB")
check("2 Teacher in School B", "School B owner still sees all of School B", count("select count(*) from students s join classes k on k.id=s.class_id where k.group_id=%s", (gB,)) == 3)
check("2 Teacher in School B", "School B owner cannot see School A's students", count("select count(*) from students where class_id=%s", (cA1,)) == 0)

# ---------- 3: Student in another school ----------
act("multi")
expect_ok("3 Adult student in School C", "Asks to join class C1 as an adult student (class link)", "select request_join('codeC1xx', '{}', 'Arun', '', true)")
act("ownerC")
req = q("select id from students where class_id=%s and status='requested' and is_adult", (cC1,))
if req:
    expect_ok("3 Adult student in School C", "School C approves the request", "select answer_join(%s, true)", (req[0][0],))
act("multi")
me_c = q("select id from students where class_id=%s and guardian_id=auth.uid() and is_adult and status='active'", (cC1,))
check("3 Adult student in School C", "Is now an active student in C1", bool(me_c))
if me_c:
    expect_ok("3 Adult student in School C", "Logs own practice", "select add_practice(%s, 30, current_date)", (me_c[0][0],))
check("3 Adult student in School C", "Cannot see other students in C1", count("select count(*) from students where class_id=%s and guardian_id is distinct from auth.uid()", (cC1,)) == 0)
# alternative path: teacher-added adult with invite link
act("ownerC")
inv = q("insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Arun',true,'multi.role@test.example') returning id, join_token", (cC1,))[0]
act("multi")
expect_ok("3 Adult student in School C", "Or: accepts a teacher's adult invite link", "select accept_invite(%s, true)", (inv[1],))

# ---------- 4: Parent in other schools ----------
act("multi")
expect_ok("4 Parent", "Asks to join class C1 for a child (class link)", "select request_join('codeC1xx', array['Tara'], '', 'Arun Kumar', true)")
act("ownerC")
req = q("select id from students where class_id=%s and status='requested' and not is_adult", (cC1,))
if req: q("select answer_join(%s, true)", (req[0][0],))
act("multi")
kid = q("select id from students where class_id=%s and guardian_id=auth.uid() and not is_adult and status='active'", (cC1,))
check("4 Parent", "Child Tara is active in C1 after approval", bool(kid))
if kid:
    expect_ok("4 Parent", "Logs the child's practice", "select add_practice(%s, 20, current_date)", (kid[0][0],))
act("ownerB"); kb = q("insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Tara',false,'multi.role@test.example') returning id", (cB2,))[0][0]
act("multi")
check("4 Parent", "Sees the School B request for their child (B2) to approve in the app", count("select count(*) from my_pending_children()") >= 1)
expect_ok("4 Parent", "Approves their child in School B class B2 (where they also teach B1)", "select approve_child(%s)", (kb,))
check("4 Parent", "As a parent in B2, sees only their own child there", count("select count(*) from students where class_id=%s", (cB2,)) == 1)
act("ownerA") if False else None
act("ownerC"); kc = q("insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Veni',false,'multi.role@test.example') returning id, consent_token", (cC1,))[0]
act("multi")
expect_ok("4 Parent", "Or: registers a child through the teacher's invite link", "select register_student(%s,'Veni','multi.role@test.example',null,true)", (kc[1],))
# parent in own school
act("multi")
own = expect_ok("4 Parent", "Adds own child to a class in their own School A", "insert into students(class_id,first_name,is_adult,contact_email) values (%s,'Anbu',false,'multi.role@test.example') returning id", (cA1,))
if own:
    expect_ok("4 Parent", "Approves own child in own school (app)", "select approve_child(%s)", (own[0][0],))
act(None)
expect_ok("4 Parent", "Signs up self and child for School C workshop (no account)", "select workshop_signup('codeCWxx','Arun Kumar','multi.role@test.example',null,true,array['Tara'],true)")

# ---------- 5: Privacy between all of them ----------
act("multi")
check("5 Privacy", "Arun cannot see School C's other students' practice", count("select count(*) from practice_logs pl join students s on s.id=pl.student_id where s.class_id=%s and s.guardian_id is distinct from auth.uid()", (cC1,)) == 0)
check("5 Privacy", "Arun cannot see Nila (another family in B2)", count("select count(*) from students where id=%s", (sB2,)) == 0)
ok, r = tryq("select add_practice(%s, 10, current_date)", (sB2,))
check("5 Privacy", "Arun cannot log practice for another family's child", not ok, r if not ok else "was allowed")
act("parentO")
check("5 Privacy", "Another parent cannot see Arun's children", count("select count(*) from students where guardian_id=%s", (U("multi"),)) == 0)
check("5 Privacy", "Another parent cannot see School A's student list", count("select count(*) from students where class_id=%s", (cA1,)) == 0)
act("ownerC")
check("5 Privacy", "School C sees Arun only as their student/parent in C, nothing from A or B", count("select count(*) from students where guardian_id=%s and class_id not in (select id from classes where group_id=%s)", (U("multi"), gC)) == 0)
check("5 Privacy", "School C cannot see School B's classes' students", count("select count(*) from students where class_id in (%s,%s)", (cB1, cB2)) == 0)
act(None)
check("5 Privacy", "A visitor sees no students at all", count("select count(*) from students") == 0)

# ---------- 6: Teacher with no school of their own ----------
act("ownerB"); tok2 = uuid.uuid4().hex; st2 = q("insert into staff(group_id,role,name,token,confirmed) values (%s,'teacher','Teacher T',%s,true) returning id", (gB, tok2))[0][0]
q("update classes set teacher_staff=%s where id=%s", (st2, cB2))
act("teachT")
expect_ok("6 Teacher T (no own school)", "Joins School B as a teacher", "select staff_accept(%s)", (tok2,))
expect_ok("6 Teacher T (no own school)", "Is also a parent in School C (class link)", "select request_join('codeC1xx', array['Ila'], '', 'Teacher T', true)")
expect_ok("6 Teacher T (no own school)", "And an adult student in School C", "select request_join('codeC1xx', '{}', 'T', '', true)")

# ---------- 7: Removing a role ----------
act("ownerB"); q("delete from staff where id=%s", (stB,))
act("multi")
check("7 Removing a role", "After School B removes Arun as teacher, B1 students are hidden", count("select count(*) from students where class_id=%s", (cB1,)) == 0)
check("7 Removing a role", "...but Arun still sees their own child in B2", count("select count(*) from students where class_id=%s and guardian_id=auth.uid()", (cB2,)) == 1)
check("7 Removing a role", "...and still owns School A", count("select count(*) from groups where owner_id=auth.uid()") == 1)
act("ownerB"); tok3 = uuid.uuid4().hex; q("insert into staff(group_id,role,name,token,confirmed) values (%s,'teacher','Arun',%s,true)", (gB, tok3))
act("multi")
expect_refused("7 Removing a role", "Cannot accept a teacher invite to their own School A", "select staff_accept(%s)", (tok3,)) if False else None
act("multi"); q("insert into staff(group_id,role,name,token,confirmed) values (%s,'teacher','Self',%s,true)", (gA, "s" * 30))
expect_refused("7 Removing a role", "Cannot accept a teacher invite to their own School A (they already run it)", "select staff_accept(%s)", ("s" * 30,))

# ---------- 8: Class links stay private (stage 32) ----------
act(None)
ok, r = tryq("select join_code from classes where id=%s", (cA1,))
check("8 Class links private", "A visitor cannot read a weekly class's link", not ok, r if not ok else "was allowed")
check("8 Class links private", "A visitor still sees the timetable (name, day, time)", count("select count(*) from classes where group_id=%s", (gA,)) >= 1)
codes = dict(q("select id::text, join_code from class_codes(%s)", (gC,)))
check("8 Class links private", "A visitor gets the workshop's link (for posters), not the weekly class's", str(cW) in codes and str(cC1) not in codes, str(codes))
act("parentO")
ok, r = tryq("select join_code from classes where group_id=%s", (gA,))
check("8 Class links private", "Another signed-in person cannot read class links", not ok, r if not ok else "was allowed")
act("multi")
check("8 Class links private", "The owner gets every class link of their own school", len(q("select * from class_codes(%s)", (gA,))) == 2)
act("ownerB")
check("8 Class links private", "Another school's owner cannot get School A's links", len(q("select * from class_codes(%s)", (gA,))) == 0)
act("teachT")
bc = dict(q("select id::text, join_code from class_codes(%s)", (gB,)))
check("8 Class links private", "A teacher gets the link of the class they teach, not other classes", str(cB2) in bc and str(cB1) not in bc, str(list(bc)))

# ---------- 9: Admin removes an account (stage 33) ----------
cur.execute("reset role"); q("insert into private.admins(user_id, tier) values (%s, 1)", (U("admin"),))
q("insert into auth.sessions(user_id) values (%s)", (U("parentO"),))
act("ownerB")
expect_refused("9 Admin removes accounts", "A school owner cannot remove accounts", "select admin_remove_account('other.parent@test.example','other.parent@test.example')")
act("admin")
expect_refused("9 Admin removes accounts", "Refused when the typed email does not match", "select admin_remove_account('other.parent@test.example','other.parent@test.exampel')")
expect_refused("9 Admin removes accounts", "Refused for an account that still runs a school", "select admin_remove_account('owner.c@test.example','owner.c@test.example')")
expect_refused("9 Admin removes accounts", "The admin cannot remove their own account", "select admin_remove_account('admin@test.example','admin@test.example')")
expect_ok("9 Admin removes accounts", "Removes a parent's account after typing the email", "select admin_remove_account('other.parent@test.example','Other.Parent@test.example ')")
cur.execute("reset role")
check("9 Admin removes accounts", "The removed person cannot sign in and is signed out", count("select count(*) from auth.users where id=%s and banned_until='infinity'", (U("parentO"),)) == 1 and count("select count(*) from auth.sessions where user_id=%s", (U("parentO"),)) == 0)
act("admin")
check("9 Admin removes accounts", "Shows in the removed list with 30 days to restore", count("select count(*) from admin_removed_accounts() where restore_until::date = (now() + interval '30 days')::date") == 1)
expect_refused("9 Admin removes accounts", "Removing the same account twice is refused", "select admin_remove_account('other.parent@test.example','other.parent@test.example')")
expect_ok("9 Admin removes accounts", "Restores the account within 30 days", "select admin_restore_account('other.parent@test.example')")
cur.execute("reset role")
check("9 Admin removes accounts", "After restore the person can sign in again", count("select count(*) from auth.users where id=%s and banned_until is null", (U("parentO"),)) == 1)
act("admin"); q("select admin_remove_account('other.parent@test.example','other.parent@test.example')")
cur.execute("reset role"); q("update private.removed_accounts set removed_at = now() - interval '31 days'")
act("admin"); q("select admin_purge_deleted()")
cur.execute("reset role")
check("9 Admin removes accounts", "After 30 days the account is deleted for good", count("select count(*) from auth.users where id=%s", (U("parentO"),)) == 0)
check("9 Admin removes accounts", "Every remove, restore and purge is in the admin log", count("select count(*) from admin_log where action in ('remove account','restore account','purged account')") == 4)

# ---------- 10: Join with a class code (stage 36) ----------
act(None)
ok, r = tryq("select find_class('codeC1xx')")
check("10 Class code", "A visitor (not signed in) cannot look up codes", not ok, r if not ok else "was allowed")
act("parentO")
check("10 Class code", "A signed-in parent finds a class by its code", q("select find_class('codeC1xx')")[0][0] == 'codeC1xx')
check("10 Class code", "Spaces, dashes and capitals don't matter", q("select find_class(' CODE-C1XX ')")[0][0] is not None)
check("10 Class code", "A wrong code finds nothing", q("select find_class('zzzzzzzz')")[0][0] is None)
for i in range(9): q("select find_class('wrong%s1234')" % i)
expect_refused("10 Class code", "After 10 wrong codes in an hour, it waits", "select find_class('codeC1xx')")

# ---------- 12: Join right away switch (stage 38; off by default since stage 42) ----------
act("ownerB")
r = expect_ok("12 Join right away", "A new class starts with teacher approval", "insert into classes(group_id,name,day_of_week,start_time,duration_min,join_code) values (%s,'B3 New',4,'17:00',60,'codeB3zz') returning auto_join", (gB,))
check("12 Join right away", "New class: join right away is off", r and r[0][0] is False, str(r))
cur.execute("reset role"); q("update classes set auto_join = true where id = %s", (cB1,))
act("teachT")
expect_ok("12 Join right away", "Switch on: a parent joins a child with a full name", "select request_join('codeB1xx', array['Sena Kumar'], '', 'Teacher T', true)")
check("12 Join right away", "Switch on: the child is in the class straight away", count("select count(*) from students where class_id=%s and first_name='Sena Kumar' and status='active'", (cB1,)) == 1)
r = expect_ok("12 Join right away", "The join page knows the switch is on", "select auto_join from class_link_info('codeB1xx')")
check("12 Join right away", "Join page says join right away", r and r[0][0] is True, str(r))
expect_refused("12 Join right away", "A teacher of another school cannot turn it off", "select set_class_auto_join(%s, false)", (cB1,))
act("parentO")
expect_refused("12 Join right away", "A parent cannot turn it off", "select set_class_auto_join(%s, false)", (cB1,))
act("ownerB")
expect_ok("12 Join right away", "The school owner turns it off", "select set_class_auto_join(%s, false)", (cB1,))
act("teachT")
expect_ok("12 Join right away", "Switch off: a parent asks to join", "select request_join('codeB1xx', array['Nila'], '', 'Teacher T', true)")
check("12 Join right away", "Switch off: the child waits for the teacher", count("select count(*) from students where class_id=%s and first_name='Nila' and status='requested'", (cB1,)) == 1)
act("ownerB")
expect_ok("12 Join right away", "The school owner turns it back on", "select set_class_auto_join(%s, true)", (cB1,))
cur.execute("reset role")
check("12 Join right away", "Each change is recorded", count("select count(*) from admin_log where action like 'class join right away%%'") == 2)

# ---------- 13: Ask to reactivate a paused or deleted school (stage 39) ----------
act("admin")
expect_ok("13 Reactivate", "The lead admin pauses School B", "select admin_suspend_school(%s, true)", (gB,))
act("ownerA")
expect_refused("13 Reactivate", "Another school's owner cannot ask for School B", "select request_reactivation(%s, 'please')", (gB,))
act("ownerB")
expect_ok("13 Reactivate", "School B's owner asks to reactivate", "select request_reactivation(%s, 'We are ready again')", (gB,))
expect_refused("13 Reactivate", "Asking twice while waiting is refused", "select request_reactivation(%s, 'again')", (gB,))
r = expect_ok("13 Reactivate", "The owner sees the request", "select count(*) from reactivation_requests")
check("13 Reactivate", "Owner sees only their own request", r and r[0][0] == 1, str(r))
expect_refused("13 Reactivate", "The owner cannot answer it", "select admin_answer_reactivation((select id from reactivation_requests limit 1), true)")
act("parentO")
r = expect_ok("13 Reactivate", "A parent sees no requests", "select count(*) from reactivation_requests")
check("13 Reactivate", "Parent sees nothing", r and r[0][0] == 0, str(r))
act("admin")
expect_ok("13 Reactivate", "The lead admin says yes", "select admin_answer_reactivation((select id from reactivation_requests where answered_at is null), true)")
check("13 Reactivate", "School B is running again", count("select count(*) from groups where id=%s and suspended_at is null and approved", (gB,)) == 1)
expect_ok("13 Reactivate", "The lead admin deletes School B", "select admin_delete_school(%s, 'School B')", (gB,))
act("ownerB")
expect_ok("13 Reactivate", "The owner of a deleted school asks to recover it", "select request_reactivation(%s, '')", (gB,))
act("admin")
expect_ok("13 Reactivate", "The lead admin says yes", "select admin_answer_reactivation((select id from reactivation_requests where answered_at is null), true)")
check("13 Reactivate", "School B is back and running", count("select count(*) from groups where id=%s and deleted_at is null and suspended_at is null and approved", (gB,)) == 1)
act("ownerB")
expect_refused("13 Reactivate", "A running school cannot ask", "select request_reactivation(%s, '')", (gB,))

# ---------- 14: Archive a class, close joining, move a student (stage 41) ----------
act("ownerB")
check("14 Archive, close, move", "School B has a second class", cB2 is not None)
expect_ok("14 Archive, close, move", "The owner closes joining for B2", "update classes set join_closed = true where id = %s", (cB2,))
act("teachT")
expect_refused("14 Archive, close, move", "Joining a closed class is refused", "select request_join('codeB2xx', array['Ravi'], '', 'Teacher T', true)")
r = expect_ok("14 Archive, close, move", "The join page says joining is closed", "select is_closed from class_link_info('codeB2xx')")
check("14 Archive, close, move", "Join page knows it is closed", r and r[0][0] is True, str(r))
act("ownerB")
expect_ok("14 Archive, close, move", "The owner opens joining again", "update classes set join_closed = false where id = %s", (cB2,))
sid = count("select id from students where class_id=%s and first_name='Sena Kumar'", (cB1,))
act("ownerA")
expect_refused("14 Archive, close, move", "Another school cannot move B's student", "select move_student(%s, %s)", (sid, cB2))
expect_refused("14 Archive, close, move", "A student cannot be moved into another school's class", "select move_student(%s, %s)", (sid, cA1))
act("ownerB")
expect_ok("14 Archive, close, move", "The owner moves a student to B2", "select move_student(%s, %s)", (sid, cB2))
check("14 Archive, close, move", "The student is now in B2", count("select count(*) from students where id=%s and class_id=%s", (sid, cB2)) == 1)
expect_ok("14 Archive, close, move", "The owner archives B2", "update classes set archived_at = now() where id = %s", (cB2,))
r = expect_ok("14 Archive, close, move", "An archived class link shows nothing", "select count(*) from class_link_info('codeB2xx')")
check("14 Archive, close, move", "Archived link is switched off", r and r[0][0] == 0, str(r))
act("teachT")
expect_refused("14 Archive, close, move", "Joining an archived class is refused", "select request_join('codeB2xx', array['Ravi'], '', 'Teacher T', true)")
check("14 Archive, close, move", "The moved student's record is kept", count("select count(*) from students where id=%s", (sid,)) == 1)
act("ownerB")
expect_ok("14 Archive, close, move", "The owner restores B2", "update classes set archived_at = null where id = %s", (cB2,))

# ---------- 16: Join with a mobile number (stage 44) ----------
act("teachT")
expect_ok("16 Join with mobile", "A parent joins with a mobile number", "select request_join('codeA1xx', array['Kavi Raj'], null, 'Teacher T', true, '+1 416 555 0101')")
cur.execute("reset role")
check("16 Join with mobile", "The mobile number is saved with the child", count("select count(*) from students where first_name='Kavi Raj' and contact_phone='+1 416 555 0101'") == 1)
act("teachT")
expect_refused("16 Join with mobile", "A wrong mobile number is refused", "select request_join('codeA1xx', array['Mina'], null, 'Teacher T', true, 'call me')")
expect_ok("16 Join with mobile", "The old call without a mobile still works", "select request_join('codeA1xx', array['Nimal'], null, 'Teacher T', true)")
expect_ok("16 Join with mobile", "An adult joins for themselves with a mobile", "select request_join('codeA1xx', array[]::text[], 'Teacher T Self', 'Teacher T Self', true, '4165550102')")

# ---------- 17: Previews for every shared link (stage 45) ----------
act("ownerB"); tokP = uuid.uuid4().hex; q("insert into staff(group_id,role,name,token,confirmed) values (%s,'teacher','Preview Teacher',%s,false)", (gB, tokP))
act(None)
r = expect_ok("17 Share previews", "A teacher invite link preview shows the school", "select school, role from share_preview('staff', %s)", (tokP,))
check("17 Share previews", "Teacher invite preview: School B, teacher", r and r[0][0] == "School B" and r[0][1] == "teacher", str(r))
r = expect_ok("17 Share previews", "A school page preview shows the school", "select school from share_preview('school', 'school-b')")
check("17 Share previews", "School page preview: School B", r and r[0][0] == "School B", str(r))
r = expect_ok("17 Share previews", "A wrong token shows nothing", "select count(*) from share_preview('staff', 'x')")
check("17 Share previews", "Wrong token: no preview", r and r[0][0] == 0, str(r))
r = expect_ok("17 Share previews", "A short token shows nothing", "select count(*) from share_preview('register', 'abc')")
check("17 Share previews", "Short token: no preview", r and r[0][0] == 0, str(r))
expect_refused("17 Share previews", "A visitor still cannot read invite tokens", "select token from staff")

# ---------- 18: Class posters (stage 46) ----------
act("ownerA")
expect_refused("18 Class posters", "Another school cannot set School B's poster", "select set_class_poster(%s, 'abc123def')", (cB1,))
act("ownerB")
expect_refused("18 Class posters", "A bad poster key is refused", "select set_class_poster(%s, 'Bad Key!')", (cB1,))
expect_ok("18 Class posters", "School B sets its class poster", "select set_class_poster(%s, 'abc123def')", (cB1,))
act(None)
r = expect_ok("18 Class posters", "The link preview knows the poster", "select poster_key from class_preview('codeB1xx')")
check("18 Class posters", "Preview has the poster key", r and r[0][0] == "abc123def", str(r))

# ---------- 19: Lead admin sees and answers student requests (stage 47) ----------
cur.execute("reset role")
q("insert into students(class_id, first_name, is_adult, status) values (%s, 'Admin Check', true, 'requested')", (cB1,))
act("ownerA")
r = expect_ok("19 Admin requests", "Another school's owner sees no requests list", "select count(*) from admin_join_requests()")
check("19 Admin requests", "Not an admin: empty list", r and r[0][0] == 0, str(r))
act("admin")
r = expect_ok("19 Admin requests", "The lead admin sees the request", "select id from admin_join_requests() where first_name='Admin Check'")
check("19 Admin requests", "Admin list has it", r and len(r) == 1, str(r))
act("ownerA")
expect_refused("19 Admin requests", "Another school's owner cannot approve it", "select answer_join(%s, true)", (r[0][0],))
act("admin")
expect_ok("19 Admin requests", "The lead admin approves it", "select answer_join(%s, true)", (r[0][0],))
cur.execute("reset role")
check("19 Admin requests", "The student is in the class", count("select count(*) from students where first_name='Admin Check' and status='active'") == 1)
check("19 Admin requests", "The admin's answer is recorded", count("select count(*) from admin_log where action='approve student request (admin)'") == 1)

# ---------- 20: Lead admin sees one school in full (stage 48) ----------
act("ownerA")
expect_refused("20 School details", "A school owner cannot open the admin school details", "select admin_school_detail(%s)", (gB,))
act("admin")
r = expect_ok("20 School details", "The lead admin opens School B's details", "select admin_school_detail(%s)", (gB,))
d = r[0][0] if r else {}
check("20 School details", "Classes, teachers and owner are in it", bool(d) and len(d.get("classes", [])) >= 1 and "staff" in d and d.get("owner", {}).get("email"), str(d)[:200])
cur.execute("reset role")
check("20 School details", "The visit is recorded", count("select count(*) from admin_log where action='viewed school details'") == 1)

# ---------- 11: Link preview (stage 37) ----------
act(None)
r = expect_ok("11 Link preview", "A visitor's link preview shows the class, teacher and art", "select class_name, art_type, teacher_name from class_preview('CODEA1XX')")
check("11 Link preview", "Preview gives the right class", r and r[0][0] == "A1 Yoga" and r[0][1] == "yoga", str(r))
r = expect_ok("11 Link preview", "A wrong code shows nothing", "select * from class_preview('nothere1')")
check("11 Link preview", "Wrong code returns no class", r == [], str(r))
r = expect_ok("11 Link preview", "A short code shows nothing", "select * from class_preview('code')")
check("11 Link preview", "Short code returns no class", r == [], str(r))
expect_refused("11 Link preview", "A visitor still cannot read class codes", "select join_code from classes")

# ---------- 15: Test accounts the lead admin can erase and reuse (stage 43) ----------
act("ownerB")
expect_refused("15 Test accounts", "A school owner cannot mark a test account", "select admin_set_test_account('owner.c@test.example', true)")
act("admin")
expect_refused("15 Test accounts", "An unmarked account cannot be erased", "select admin_erase_test_account('owner.c@test.example', 'owner.c@test.example')")
expect_ok("15 Test accounts", "The lead admin marks owner.c as a test account", "select admin_set_test_account('Owner.C@test.example', true)")
expect_refused("15 Test accounts", "An admin cannot be marked as a test account", "select admin_set_test_account('admin@test.example', true)")
expect_refused("15 Test accounts", "Erase refused when the typed email does not match", "select admin_erase_test_account('owner.c@test.example', 'owner.b@test.example')")
r = expect_ok("15 Test accounts", "The test account list shows it", "select email, signed_up from admin_test_accounts()")
check("15 Test accounts", "Listed and signed up", r and r[0][0] == "owner.c@test.example" and r[0][1] is True, str(r))
expect_ok("15 Test accounts", "The lead admin erases the test account", "select admin_erase_test_account('owner.c@test.example', 'OWNER.C@test.example')")
cur.execute("reset role")
check("15 Test accounts", "The account is gone", count("select count(*) from auth.users where email='owner.c@test.example'") == 0)
check("15 Test accounts", "Its school is gone", count("select count(*) from groups where name='School C'") == 0)
check("15 Test accounts", "The email stays marked for next time", count("select count(*) from private.test_accounts where email='owner.c@test.example'") == 1)

cur.execute("reset role"); cur.execute("rollback")

# ---------- Report ----------
areas = []
for a, n, ok, d in RESULTS:
    if a not in areas: areas.append(a)
passed = sum(1 for r in RESULTS if r[2]); print(f"{passed}/{len(RESULTS)} passed\n")
for a in areas:
    print(a)
    for aa, n, ok, d in RESULTS:
        if aa == a: print(f"  {'PASS' if ok else 'FAIL'}  {n}" + (f"  ({d})" if d and not ok else ""))
import json; json.dump(RESULTS, open("results.json", "w"))
