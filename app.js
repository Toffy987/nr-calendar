const db = supabase.createClient(window.APP_CONFIG.SUPABASE_URL, window.APP_CONFIG.SUPABASE_ANON_KEY);
const $ = (s) => document.querySelector(s);
const say = (el, text, ok) => { el.textContent = text; el.className = "msg " + (ok ? "ok" : "err"); };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MONTHS = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
const DAYS = ["อา","จ","อ","พ","พฤ","ศ","ส"];
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* ---------- หน้าเข้าสู่ระบบ / สมัครสมาชิก ---------- */
async function initAuth() {
  const { data: { session } } = await db.auth.getSession();
  if (session) return location.replace("calendar.html");

  const show = (login) => {
    $("#login").hidden = !login; $("#register").hidden = login;
    $("#tab-login").className = login ? "on" : "ghost";
    $("#tab-register").className = login ? "ghost" : "on";
    $("#msg").textContent = "";
  };
  $("#tab-login").onclick = () => show(true);
  $("#tab-register").onclick = () => show(false);

  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { error } = await db.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") });
    if (error) return say($("#msg"), "เข้าสู่ระบบไม่สำเร็จ: ตรวจสอบอีเมลและรหัสผ่านอีกครั้ง");
    location.replace("calendar.html");
  };

  $("#register").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { data, error } = await db.auth.signUp({
      email: f.get("email"),
      password: f.get("password"),
      options: { data: { full_name: f.get("full_name"), student_id: f.get("student_id"), department: f.get("department") } },
    });
    if (error) return say($("#msg"), error.message);
    if (data.session) return location.replace("calendar.html");
    say($("#msg"), "สมัครสมาชิกสำเร็จ กรุณายืนยันอีเมล แล้วกลับมาเข้าสู่ระบบ", true);
  };
}

/* ---------- หน้าปฏิทินกิจกรรม ---------- */
let month = new Date(), items = [], isAdmin = false;

async function initCalendar() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return location.replace("index.html");

  const { data: me } = await db.from("profiles").select("full_name, role").eq("id", session.user.id).maybeSingle();
  isAdmin = me?.role === "admin";
  document.body.classList.toggle("admin", isAdmin);
  $("#who").textContent = (me?.full_name || session.user.email) + (isAdmin ? " (ผู้ดูแลระบบ)" : "");

  $("#logout").onclick = async () => { await db.auth.signOut(); location.replace("index.html"); };
  $("#prev").onclick = () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); render(); };
  $("#next").onclick = () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); render(); };
  $("#add").onclick = () => openForm();
  $("#cancel").onclick = () => $("#dlg").close();
  $("#form").onsubmit = saveActivity;
  $("#list").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const a = items.find((x) => String(x.id) === b.dataset.id);
    b.dataset.act === "edit" ? openForm(a) : removeActivity(a);
  };
  await load();
}

async function load() {
  const { data, error } = await db.from("activities").select("*").order("activity_date");
  if (error) { $("#list").innerHTML = `<p class="err">โหลดข้อมูลไม่สำเร็จ: ${esc(error.message)}</p>`; return; }
  items = data || [];
  render();
}

function status(date) {
  const today = ymd(new Date());
  if (date === today) return ["วันนี้", "now"];
  return date > today ? ["กำลังจะมาถึง", "soon"] : ["สิ้นสุดแล้ว", "done"];
}

function render() {
  const y = month.getFullYear(), m = month.getMonth(), today = ymd(new Date());
  $("#title").textContent = `${MONTHS[m]} ${y + 543}`;

  let html = DAYS.map((d) => `<b>${d}</b>`).join("");
  for (let i = 0; i < new Date(y, m, 1).getDay(); i++) html += "<div></div>";
  for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
    const key = ymd(new Date(y, m, d));
    const evs = items.filter((a) => a.activity_date === key);
    html += `<div class="day${key === today ? " today" : ""}"><small>${d}</small>${evs.map((a) => `<span title="${esc(a.activity_name)}">${esc(a.activity_name)}</span>`).join("")}</div>`;
  }
  $("#grid").innerHTML = html;

  const prefix = ymd(month).slice(0, 7);
  const list = items.filter((a) => a.activity_date.startsWith(prefix));
  $("#list").innerHTML = list.length ? list.map((a) => {
    const [label, cls] = status(a.activity_date);
    const [yy, mm, dd] = a.activity_date.split("-");
    return `<article class="item"><h3>${esc(a.activity_name)}</h3>
      <p>${+dd} ${MONTHS[+mm - 1]} ${+yy + 543}${a.location ? " · " + esc(a.location) : ""}</p>
      <p>${esc(a.description)}</p><span class="tag ${cls}">${label}</span>
      <span class="adm"> <button class="ghost" data-act="edit" data-id="${a.id}">แก้ไข</button> <button class="ghost" data-act="del" data-id="${a.id}">ลบ</button></span></article>`;
  }).join("") : "<p>เดือนนี้ยังไม่มีกิจกรรม</p>";
}

function openForm(a) {
  const f = $("#form"); f.reset();
  $("#dlg-title").textContent = a ? "แก้ไขกิจกรรม" : "เพิ่มกิจกรรม";
  if (a) for (const k of ["id", "activity_name", "activity_date", "location", "description"]) f.elements[k].value = a[k] ?? "";
  $("#fmsg").textContent = "";
  $("#dlg").showModal();
}

async function saveActivity(e) {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)), id = v.id; delete v.id;
  const { data, error } = id
    ? await db.from("activities").update(v).eq("id", id).select()
    : await db.from("activities").insert(v).select();
  if (error || !data?.length) return say($("#fmsg"), error ? error.message : "บันทึกไม่ได้: บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ");
  $("#dlg").close(); load();
}

async function removeActivity(a) {
  if (!confirm(`ลบกิจกรรม "${a.activity_name}" ใช่หรือไม่?`)) return;
  const { error } = await db.from("activities").delete().eq("id", a.id);
  if (error) alert(error.message); else load();
}

({ auth: initAuth, calendar: initCalendar })[document.body.dataset.page]();
