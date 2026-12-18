/* The Privacy Policy and the three agreements people accept when they register.
   Plain text pages: /privacy, /terms/teacher, /terms/parent, /terms/student.
   The wording comes from the "Privacy and Agreements" draft. It is not legal advice; have a lawyer read it before a public launch.
   Change LEGAL_UPDATED whenever the wording changes. */
window.LEGAL = (function () {
  var UPDATED = "December 18, 2026", RUN_BY = "Practysync", EMAIL = "practysync@gmail.com", KEEP = "12 months";
  var mail = '<a href="mailto:' + EMAIL + '">' + EMAIL + "</a>";
  var ul = function (a) { return "<ul>" + a.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>"; };
  var ol = function (a, start) { return '<ol start="' + (start || 1) + '">' + a.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ol>"; };
  var table = function (head, rows) {
    return '<div class="lg-scroll"><table class="lg-table"><thead><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  };

  function privacy(B) {
    return "<p>" + B + " helps teachers, students and families keep track of practice between classes. This page says what we keep, why, who can see it, and how to have it removed. " +
      B + " is run by " + RUN_BY + ", Ontario, Canada. Contact: " + mail + ".</p>" +
      "<h2>The short version</h2>" + ul([
        "We keep as little as we can. For a child, that is a first name only.",
        "We never sell personal information and we show no advertising.",
        "A family sees only its own child. A teacher sees only their own students.",
        "A parent or guardian must agree before a child's page is created.",
        "You can ask us to correct or delete your information at any time."]) +
      "<h2>What we keep</h2>" + table(["About", "What we keep", "Why"], [
        ["Everyone with an account", "Email address, a password (stored scrambled; we cannot read it), and the date of your last sign-in. If you choose Continue with Google, Google sends us your name, email address and a link to your Google profile picture instead of a password. We use the name and email only, and never show the picture", "To sign you in and reset your password"],
        ["Teachers", "Your name as shown to students, school name, type of class, city or town, a short description, class names and times, an online class link if you add one, and the school owner's mobile number (never shown publicly)", "To set up your school and show families who the teacher is"],
        ["Students", "First name, which class they are in, whether they are an adult, and the days and minutes practised", "To record practice and show it to the student, the family and the teacher"],
        ["Parents and guardians", "Email address, a mobile number if you choose to give one, and a record that you gave consent and when", "To send the registration link and to show the teacher that consent was given"],
        ["Messages", "Chat between a teacher and a family, homework and class notes a teacher posts, and a teacher's private notes about a student's progress", "To let teachers guide practice"],
        ["Practice buddies (adults only)", "Which adult students chose to pair up", "To show each buddy the other's first name and practice numbers for the last 7 days"],
        ["Practice recordings (optional)", "Short audio recordings a student chooses to send to the teacher (up to 3 minutes each), only where the school uses recordings and after the parent, or the adult student, has allowed them", "So the teacher can hear how practice is going"],
        ["App activity", "For each account (not for children, who have no account): the days the app was used, the minutes it was open and the number of visits, and the main steps taken, such as setting up a school or adding a class", "To look after the platform, help people who get stuck, and spot misuse. Only the lead administrator sees it"],
        ["Files on homework and notes", "PDF files and pictures a teacher attaches to homework, class notes or announcements", "To share practice material with the class"]]) +
      "<h2>What we do not keep</h2><p>We do not ask for or store a child's surname, age, date of birth, school, home address or photo, and we do not record video of students. Teachers agree not to attach photos of students. We do not take payments, so we hold no card or bank details. We do not track your location. We do not use advertising or tracking cookies, and app activity is recorded by " + B + " itself, never by an outside tracking company.</p>" +
      "<h2>On your own device</h2><p>The practice timer and your sign-in are remembered on your phone or computer so they survive a refresh. The Kid mode PIN is stored only on your device, scrambled, and never sent to us.</p>" +
      "<h2>Who can see what</h2>" + ul([
        "<strong>A family</strong> sees only its own children's pages.",
        "<strong>A teacher</strong> sees the first names, practice records and messages of their own students, and the contact email and mobile of the parent who registered.",
        "<strong>Practice recordings</strong> can be heard only by the student's family, the class's teacher and " + B + "'s lead administrator. The family or the teacher can delete a recording at any time.",
        "<strong>Files on homework and notes</strong> can be opened only by the teacher and the students and families in that class.",
        "<strong>Edited posts and messages</strong> show the word Edited. When a teacher edits homework, class notes, an announcement or a chat message, " + B + " keeps the earlier wording so a complaint can be checked. Only the school owner and " + B + "'s lead administrator can see it. A teacher can edit a chat message only for 15 minutes after sending it.",
        "<strong>Practice buddies</strong> see each other's first name and practice numbers. This is for adult students only and either one can end it.",
        "<strong>" + B + "'s lead administrator</strong> can see everything held in " + B + ", including practice records, homework, chat messages and teacher notes, and looks only to keep children safe and to help when something goes wrong. Every time a school's dashboard is opened this way, it is recorded. <strong>Other administrators</strong> only approve new schools: they see a school's name, its owner's email and phone number, and nothing about students or families. No administrator can see passwords.",
        "<strong>Nobody else.</strong> Student pages are never public and are not listed in search engines."]) +
      "<h2>Companies that help us run " + B + "</h2><p>We use a small number of service providers. They handle information only to provide their service to us.</p>" +
      table(["Provider", "What it does", "Where"], [
        ["Supabase", "Stores accounts and data, and handles sign-in", "Database located in Canada"],
        ["Brevo", "Delivers the app's emails, such as password resets and account confirmations. It sees the email address and the message", "European Union"],
        ["Google", "Signs you in, only if you choose Continue with Google. Google sees that you signed in to " + B, "United States and worldwide"],
        ["Netlify", "Delivers the pages of the site", "United States and worldwide"],
        ["Google Fonts", "Supplies the lettering styles used on the pages", "United States and worldwide"],
        ["Photon (Komoot)", "Suggests city names when a teacher types their city", "Germany"]]) +
      "<p>We may also share information if the law requires it, or to protect a child from harm.</p>" +
      "<h2>Children</h2><p>A child cannot create a " + B + " account. A parent or guardian registers for them through the teacher's link and gives consent. We treat every student who is not marked as an adult this way, not only children under 13. A parent can see everything " + B + " holds about their child by signing in, and can withdraw consent at any time (see below).</p>" +
      "<h2>How long we keep information</h2><p>We keep information while the account or the class is in use. When a teacher removes a student, or an account is deleted, that student's practice records, recordings and messages are deleted with it. Practice recordings are deleted automatically after 90 days. Files on a post, and the earlier wording of an edited post, are deleted with the post. We delete accounts and student records that have not been used for " + KEEP + ", after a reminder email.</p>" +
      "<h2>Your choices</h2>" + ul([
        "<strong>See or correct it.</strong> Sign in to see it. Ask your teacher or email us to correct a name or contact detail.",
        "<strong>Delete it.</strong> Ask your teacher to remove the student, or email " + mail + " and we will delete the account and everything tied to it within 30 days.",
        "<strong>Withdraw consent.</strong> A parent can withdraw consent at any time by emailing us or telling the teacher. The child's page is then removed.",
        "<strong>Complain.</strong> If you are unhappy with how we handle your information, tell us first. You can also contact the Office of the Privacy Commissioner of Canada or the privacy regulator where you live."]) +
      "<h2>Keeping it safe</h2><p>All pages use an encrypted connection. The database itself enforces who can see what, so one family cannot open another family's data even by accident. Every new teacher confirms their email address, and " + B + " can pause or remove any school at any time. No system is perfectly secure; if something goes wrong that affects you, we will tell you.</p>" +
      "<h2>Changes</h2><p>If we change this policy in a way that matters, such as collecting something new, we will tell account holders by email or in the app before the change takes effect.</p>";
  }

  function teacher(B) {
    return "<p>By using " + B + " as a teacher, I agree to the following.</p>" +
      "<h2>Who I am</h2>" + ol([
        "The name, school and class details I give are true, and I am the person teaching these classes.",
        "I am 18 or older.",
        "I understand that " + B + " may contact me, ask me for more information, and pause, refuse or remove any teacher account or school."], 1) +
      "<h2>The students I add</h2>" + ol([
        "I add only people who are really my students.",
        "For a student under 18, I send the registration link only to that child's parent or guardian, never to the child.",
        "I enter a child's first name only. I do not put a child's surname, age, school, address or photo anywhere in " + B + ", including in notes, homework, messages and attached files.",
        "I mark a student as an adult only if I know they are 18 or older."], 4) +
      "<h2>How I use it</h2>" + ol([
        "I use " + B + " only for teaching: setting practice, homework, class notes, reminders and class information.",
        "I keep messages respectful, professional and about the class. With a child student, my messages go to the parent's account.",
        "When I edit a post or message, " + B + " keeps the earlier wording, and my school owner and " + B + "'s lead administrator can see it.",
        "I do not use " + B + " to advertise unrelated products, to collect money, or to send anything unlawful, hateful, sexual or frightening.",
        "If I add an online class link, I am responsible for running that class safely, and for telling families before any recording is made."], 8) +
      "<h2>Looking after information</h2>" + ol([
        "I use what I see in " + B + ", such as contact details, practice records and practice recordings, only to teach these students. I do not download, copy, share or sell it.",
        "I keep my password to myself and do not let anyone else use my account.",
        "When a student leaves my class, I remove them. When a parent asks me to remove their child, I do it promptly."], 12) +
      "<h2>Child safety</h2>" + ol([
        "If I am worried that a child is being harmed or is at risk, I report it to the proper local authority. I also tell " + B + " at " + mail + " if it involves someone on the platform.",
        "I follow the child-protection laws that apply where I teach."], 15) +
      "<h2>What " + B + " does and does not do</h2>" + ol([
        B + " is a tool for tracking practice. It does not employ me, vouch for my teaching, or take part in my lessons or my arrangements with families.",
        B + " may suspend or close my account if I break these rules, and may report serious matters to the authorities.",
        B + " is provided as it is. It may change or have faults, and I keep my own record of anything I cannot afford to lose."], 17);
  }

  function parent(B) {
    return "<h2>What I am agreeing to</h2>" + ol([
        "I am the parent or legal guardian of this child, and I am 18 or older.",
        "I agree to " + B + " keeping my child's first name, the days and minutes they practise, and the messages between me and the teacher, as described in the Privacy Policy.",
        "I understand who can see this: me, my child's teacher, and " + B + "'s administrators, who look only to keep children safe and to help. Nobody else.",
        "I can withdraw this consent at any time by telling the teacher or emailing " + mail + ". My child's page and practice records are then deleted.",
        "Practice recordings are separate and optional. They are only made if I switch them on for my child. I can switch them off and delete recordings at any time."], 1) +
      "<h2>How our family uses it</h2>" + ol([
        "The account is mine. I look after the password and I am responsible for what is done with it.",
        "I supervise my child's use in the way that suits their age. For a young child I can use Kid mode, which keeps the phone on the practice page.",
        "Practice time is recorded honestly. The timer is there to help my child build a routine, not to be left running.",
        "I keep messages to the teacher respectful and about the class.",
        "If I allow recordings, they are of my child's practice only, and I make sure no one else's private conversation is recorded.",
        "I do not put my child's surname, age, school, address or photo into " + B + "."], 6) +
      "<h2>What " + B + " is not</h2>" + ol([
        B + " records practice. It does not teach the class, supervise my child, or check a teacher's qualifications. The lessons and any fees are between me and the teacher.",
        "If I am worried about how a teacher behaves, I will tell " + B + " at " + mail + ". If a child may be in danger, I will contact the local authorities first."], 12);
  }

  function student(B) {
    return ol([
      "I am 18 or older and I am registering for myself.",
      "I agree to " + B + " keeping my first name, the days and minutes I practise, and my messages with my teacher, as described in the Privacy Policy.",
      "My teacher can see my practice record and our messages. " + B + "'s administrators can also see them, only to keep the platform safe and to help.",
      "Practice recordings are optional. If I allow them, my teacher can hear the recordings I send. I can delete them, or stop recordings, at any time.",
      "Practice buddies are optional. If I pair up with another adult student, we each see the other's first name and practice numbers for the last 7 days. Either of us can end it at any time.",
      "I record practice time honestly, keep my password to myself, and keep my messages respectful.",
      "I can leave at any time. If I ask my teacher to remove me, or email " + mail + ", my page and practice records are deleted.",
      B + " records practice. It does not teach the class, and the lessons and any fees are between me and my teacher."], 1);
  }

  return {
    updated: UPDATED, email: EMAIL,
    pages: {
      privacy: { title: "Privacy Policy", body: privacy },
      teacher: { title: "Teacher Agreement", body: teacher },
      parent: { title: "Parent or Guardian Consent", body: parent },
      student: { title: "Adult Student Agreement", body: student }
    }
  };
})();
