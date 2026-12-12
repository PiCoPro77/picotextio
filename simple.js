// PiCoTextio - simple screen. Three actions (test, save, update); everything technical runs in the background.
// Python: window.pywebview.api ; Python -> page: window.onEvent(kind, data).
const I18N = {
  fr: {
    off: "Aucune carte", off_s: "Non connectée", busy: "Connexion…", busy_s: "Patientez", on: "Carte connectée", lost: "Liaison perdue", lost_s: "Reconnectez la carte",
    work: "Travail en cours", c_title: "Connectez la carte", c_lead: "Choisissez la carte, préparez-la, puis cliquez sur Connecter.",
    c_go: "Connecter", st1: "Carte éteinte : posez le cavalier de programmation <b>{j}</b>.", st2: "Branchez le câble série sur le connecteur <b>{c}</b>.",
    st3: "Allumez la carte, puis cliquez sur <b>Connecter</b>.", cable: "Câble", change: "Changer", noport: "Aucun câble USB détecté : branchez le câble USB-série.",
    b_leonardo: "Vamatex Leonardo", bs_leonardo: "Carte console du métier", b_k2000_c167: "Nuova Vamatex K2000", bs_k2000_c167: "Carte RTC-H",
    b_bsl: "Autre carte C16x", bs_bsl: "Lecture seule",
    a_test: "Tester la carte", a_test_s: "Contrôle tous les composants (≈ 1 min)", a_save: "Sauvegarder le programme", a_save_s: "Copie le programme de la carte dans un fichier (≈ {m} min)",
    a_upd: "Mettre à jour le programme", a_upd_s: "Écrit un nouveau programme depuis un fichier",
    prog_v: "Programme", prog_yes: "Programme présent dans la carte", prog_no: "Aucun programme dans la carte", prog_unk: "Programme non reconnu",
    finish: "Quand vous avez terminé : éteignez la carte et retirez le cavalier {j}.",
    m_expert: "Mode expert", m_expert_s: "Pour le technicien : registres, journal, tests banc", m_disc: "Déconnecter la carte", m_about: "À propos",
    back: "Retour", t_run: "Test en cours…", t_ok: "Carte en bon état", t_bad: "{n} problème(s) détecté(s)", t_na: "Non testé", t_rep: "Enregistrer le rapport",
    t_serial: "N° de carte (facultatif)", t_saved: "Rapport enregistré",
    u_title: "Mettre à jour le programme", u_s1: "Choisissez le fichier du nouveau programme", u_pick: "Choisir le fichier…",
    u_fok: "Fichier valide", u_fbad: "Ce fichier ne convient pas à cette carte", u_bak: "Sauvegarder d’abord le programme actuel (recommandé)",
    u_bak_s: "Ajoute ≈ {m} min. La copie va dans Documents › PiCoTextio › Sauvegardes.", u_s3: "Lancez la mise à jour",
    u_warn: "Pendant l’écriture, ne débranchez rien et n’éteignez pas la carte.", u_go: "Mettre à jour (≈ {m} min)", u_conf: "Confirmer : effacer et écrire",
    cancel: "Annuler", ok: "OK", stop: "Arrêter", stopped: "Opération arrêtée",
    p_warn: "Ne débranchez rien et n’éteignez pas la carte", p_el: "Écoulé", p_eta: "Reste ≈", p_est: "Estimation…", p_done: "Terminé",
    p_read: "Lecture de la carte", p_erase: "Effacement", p_prog: "Écriture du programme", p_verify: "Vérification", p_test: "Test des composants",
    p_save: "Sauvegarde du programme", p_upd: "Mise à jour du programme", pl_bak: "Sauvegarde", pl_upd: "Mise à jour",
    r_tech: "Détails techniques", r_folder: "Ouvrir le dossier",
    s_ok: "Programme sauvegardé", s_where: "Fichier enregistré :", s_cancel: "Fichier non enregistré", s_cancel_m: "La lecture est faite, mais vous avez fermé la fenêtre d’enregistrement.",
    s_again: "Enregistrer…", s_diff: "Les deux lectures ne sont pas identiques", s_where_web: "Fichier téléchargé :", s_md5: "Contrôle",
    u_bak_s_web: "Ajoute ≈ {m} min. La copie est téléchargée dans le dossier Téléchargements.",
    nousb: "Ce navigateur ne peut pas utiliser le câble USB", nousb_s: "Ouvrez cette page avec Google Chrome sur Android.",
    u_ok: "Programme mis à jour", u_okm: "Le programme a été écrit puis relu : il est identique au fichier.", u_next1: "Éteignez la carte.",
    u_next2: "Retirez le cavalier {j}.", u_next3: "Rallumez la carte et vérifiez qu’elle fonctionne.", u_bakat: "Copie de l’ancien programme :",
    u_bad: "La vérification a trouvé des différences", u_badm: "{n} octets ne correspondent pas au fichier.",
    e_rep: "La carte reste réparable : reconnectez-la et relancez la mise à jour.",
    e_none: "La carte ne répond pas", e_none1: "Vérifiez que la carte est alimentée.", e_none2: "Vérifiez que le cavalier {j} est en place.",
    e_none3: "Vérifiez le câble série sur {c}.", e_cycle: "Éteignez la carte, attendez 3 secondes, rallumez-la, puis cliquez sur Connecter.",
    e_garb: "La carte répond mal", e_garb1: "Vérifiez que le câble série est un câble null-modem bien branché.",
    e_wrong: "Ce n’est pas cette carte", e_wrong1: "Choisissez l’autre carte dans la liste.",
    e_inv: "L’adaptateur USB-série est mal réglé", e_inv1: "Ses signaux sont inversés. Contactez PiCo Electronic.",
    e_port: "Le câble USB n’est pas disponible", e_port1: "Fermez les autres programmes qui utilisent ce câble.", e_port2: "Débranchez puis rebranchez le câble USB.",
    e_conn: "La connexion n’a pas abouti", e_lost: "La liaison avec la carte est perdue", e_comm: "La communication s’est interrompue", e_comm1: "Ne débranchez rien.",
    e_chip: "Mise à jour annulée : rien n’a été effacé", e_chip1: "La mémoire de la carte n’est pas celle attendue.", e_chip2: "Contactez PiCo Electronic.",
    e_file: "Ce fichier ne convient pas à cette carte", e_file1: "Choisissez le fichier du programme de cette carte.",
    e_busy: "Une opération est déjà en cours", e_lic: "Votre licence ne permet pas l’écriture", e_gen: "Une erreur est survenue",
    e_bak: "Sauvegarde impossible : rien n’a été effacé",
    lic_t: "Activation de PiCoTextio", lic_mid: "Identifiant de cette machine", lic_copy: "Copier",
    lic_how: "Envoyez cet identifiant à PiCo Electronic pour recevoir votre fichier de licence.", lic_paste: "Coller le contenu de la licence",
    lic_apply: "Activer", lic_file: "Charger un fichier…", lic_bad: "Licence refusée", lic_reason_missing: "Aucune licence : activez l’application.",
    lic_reason_signature: "Licence invalide.", lic_reason_machine: "Licence délivrée pour une autre machine.", lic_reason_expired: "Licence expirée.",
    lic_reason_format: "Fichier de licence illisible.", lic_reason_product: "Licence pour un autre produit.", lic_reason_crypto: "Module de sécurité manquant.",
    ab_desc: "PiCoTextio teste, sauvegarde et met à jour les cartes électroniques des métiers Vamatex, directement par le câble série, sans démonter les mémoires.",
    ab_safe: "Toute écriture est relue et comparée. Le processeur permet toujours de reprogrammer la carte.", theme: "Thème clair / sombre",
    COMP: { cpu: "Processeur", ser: "Liaison série", sup: "Surveillance et reset", cfg: "Configuration de démarrage", boot: "Mémoire de démarrage",
      fl1: "Mémoire programme 1", fl2: "Mémoire programme 2", fw: "Programme", sram: "Mémoire de travail", can: "Communication avec le métier (CAN)",
      lcdc: "Contrôleur d’écran", pcmcia: "Lecteur de carte mémoire", bat: "Pile de sauvegarde", flash: "Mémoire programme (U11 + U12)" },
  },
  en: {
    off: "No board", off_s: "Not connected", busy: "Connecting…", busy_s: "Please wait", on: "Board connected", lost: "Link lost", lost_s: "Connect the board again",
    work: "Working", c_title: "Connect the board", c_lead: "Choose the board, prepare it, then click Connect.",
    c_go: "Connect", st1: "Board off: fit the programming jumper <b>{j}</b>.", st2: "Plug the serial cable into connector <b>{c}</b>.",
    st3: "Switch the board on, then click <b>Connect</b>.", cable: "Cable", change: "Change", noport: "No USB cable found: plug in the USB-serial cable.",
    b_leonardo: "Vamatex Leonardo", bs_leonardo: "Loom console board", b_k2000_c167: "Nuova Vamatex K2000", bs_k2000_c167: "RTC-H board",
    b_bsl: "Other C16x board", bs_bsl: "Read only",
    a_test: "Test the board", a_test_s: "Checks every component (≈ 1 min)", a_save: "Save the program", a_save_s: "Copies the board's program to a file (≈ {m} min)",
    a_upd: "Update the program", a_upd_s: "Writes a new program from a file",
    prog_v: "Program", prog_yes: "Program present on the board", prog_no: "No program on the board", prog_unk: "Program not recognised",
    finish: "When you are done: switch the board off and remove jumper {j}.",
    m_expert: "Expert mode", m_expert_s: "For the technician: registers, log, bench tests", m_disc: "Disconnect the board", m_about: "About",
    back: "Back", t_run: "Testing…", t_ok: "Board in good condition", t_bad: "{n} problem(s) found", t_na: "Not tested", t_rep: "Save the report",
    t_serial: "Board no. (optional)", t_saved: "Report saved",
    u_title: "Update the program", u_s1: "Choose the new program file", u_pick: "Choose the file…",
    u_fok: "Valid file", u_fbad: "This file does not fit this board", u_bak: "Save the current program first (recommended)",
    u_bak_s: "Adds ≈ {m} min. The copy goes to Documents › PiCoTextio › Sauvegardes.", u_s3: "Start the update",
    u_warn: "While writing, do not unplug anything and do not switch the board off.", u_go: "Update (≈ {m} min)", u_conf: "Confirm: erase and write",
    cancel: "Cancel", ok: "OK", stop: "Stop", stopped: "Operation stopped",
    p_warn: "Do not unplug anything or switch the board off", p_el: "Elapsed", p_eta: "Left ≈", p_est: "Estimating…", p_done: "Done",
    p_read: "Reading the board", p_erase: "Erasing", p_prog: "Writing the program", p_verify: "Checking", p_test: "Testing the components",
    p_save: "Saving the program", p_upd: "Updating the program", pl_bak: "Backup", pl_upd: "Update",
    r_tech: "Technical details", r_folder: "Open the folder",
    s_ok: "Program saved", s_where: "File saved:", s_cancel: "File not saved", s_cancel_m: "The read is done, but you closed the save window.",
    s_again: "Save…", s_diff: "The two reads are not identical", s_where_web: "File downloaded:", s_md5: "Check",
    u_bak_s_web: "Adds ≈ {m} min. The copy is downloaded to the Downloads folder.",
    nousb: "This browser cannot use the USB cable", nousb_s: "Open this page with Google Chrome on Android.",
    u_ok: "Program updated", u_okm: "The program was written and read back: it matches the file.", u_next1: "Switch the board off.",
    u_next2: "Remove jumper {j}.", u_next3: "Switch the board on and check it works.", u_bakat: "Copy of the old program:",
    u_bad: "The check found differences", u_badm: "{n} bytes do not match the file.",
    e_rep: "The board can still be repaired: connect it again and restart the update.",
    e_none: "The board does not answer", e_none1: "Check the board is powered.", e_none2: "Check jumper {j} is fitted.",
    e_none3: "Check the serial cable on {c}.", e_cycle: "Switch the board off, wait 3 seconds, switch it on, then click Connect.",
    e_garb: "The board answers badly", e_garb1: "Check the serial cable is a null-modem cable, firmly plugged in.",
    e_wrong: "This is not that board", e_wrong1: "Choose the other board in the list.",
    e_inv: "The USB-serial adapter is set up wrongly", e_inv1: "Its signals are inverted. Contact PiCo Electronic.",
    e_port: "The USB cable is not available", e_port1: "Close other programs that use this cable.", e_port2: "Unplug the USB cable and plug it in again.",
    e_conn: "The connection did not complete", e_lost: "The link with the board is lost", e_comm: "Communication stopped", e_comm1: "Do not unplug anything.",
    e_chip: "Update cancelled: nothing was erased", e_chip1: "The board's memory is not the expected one.", e_chip2: "Contact PiCo Electronic.",
    e_file: "This file does not fit this board", e_file1: "Choose the program file of this board.",
    e_busy: "An operation is already running", e_lic: "Your licence does not allow writing", e_gen: "Something went wrong",
    e_bak: "Backup failed: nothing was erased",
    lic_t: "PiCoTextio activation", lic_mid: "This machine's ID", lic_copy: "Copy",
    lic_how: "Send this ID to PiCo Electronic to receive your licence file.", lic_paste: "Paste the licence content",
    lic_apply: "Activate", lic_file: "Load a file…", lic_bad: "Licence refused", lic_reason_missing: "No licence: activate the application.",
    lic_reason_signature: "Invalid licence.", lic_reason_machine: "Licence issued for another machine.", lic_reason_expired: "Licence expired.",
    lic_reason_format: "Licence file unreadable.", lic_reason_product: "Licence for another product.", lic_reason_crypto: "Security module missing.",
    ab_desc: "PiCoTextio tests, saves and updates the electronic boards of Vamatex looms, straight through the serial cable, without removing the memories.",
    ab_safe: "Every write is read back and compared. The processor can always reprogram the board.", theme: "Light / dark theme",
    COMP: { cpu: "Processor", ser: "Serial link", sup: "Supervisor and reset", cfg: "Startup configuration", boot: "Startup memory",
      fl1: "Program memory 1", fl2: "Program memory 2", fw: "Program", sram: "Work memory", can: "Loom communication (CAN)",
      lcdc: "Display controller", pcmcia: "Memory card slot", bat: "Backup battery", flash: "Program memory (U11 + U12)" },
  },
};
const COMP_LEO = ["cpu", "ser", "sup", "cfg", "boot", "fl1", "fl2", "fw", "sram", "can", "lcdc", "pcmcia", "bat"];
const COMP_K2K = ["cpu", "ser", "sup", "cfg", "flash", "fw", "sram", "bat"];
let COMP_KEYS = COMP_LEO;
const KBPS = 1.4;                                     // measured read speed at 19200 baud, KB/s
const UPD_MIN = { leonardo: 40, k2000_c167: 8 };      // update time without backup
const BAK_PASSES = { leonardo: 1, k2000_c167: 2 };

let lang = localStorage.getItem("pct_lang") || "fr";
let boards = [], board = "leonardo", connected = false, port = null, ports = [], license = null;
let summary = null, opRunning = false, logs = [], WEB = false;
const $ = id => document.getElementById(id);
const t = (k, v = {}) => String(I18N[lang][k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
const api = () => window.pywebview.api;
const esc = x => String(x).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const B = () => boards.find(b => b.id === board) || { id: board, leo: board === "leonardo", jumper: "JP1", conn: "CN4", kb: 2048 };
const mins = (kb, passes) => Math.max(1, Math.round(kb * passes / KBPS / 60));

// ---------------------------------------------------------------- language, theme, toast
function applyLang() {
  document.documentElement.lang = lang;
  localStorage.setItem("pct_lang", lang);
  document.querySelectorAll("[data-t]").forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll("[data-ph]").forEach(e => { e.placeholder = t(e.dataset.ph); });
  document.querySelectorAll("#lang button").forEach(b => b.classList.toggle("on", b.dataset.l === lang));
  $("themeb").title = t("theme");
  renderBoards(); renderSteps(); renderPort(); renderLamp(); renderHome();
}
document.querySelectorAll("#lang button").forEach(b => b.onclick = () => { lang = b.dataset.l; applyLang(); });
function setTheme(th) { document.documentElement.dataset.theme = th; localStorage.setItem("pct_theme", th); }
$("themeb").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
setTheme(localStorage.getItem("pct_theme") || "dark");
function toast(msg, err) {
  const e = $("toast"); e.textContent = msg; e.className = "toast show" + (err ? " err" : "");
  clearTimeout(toast.h); toast.h = setTimeout(() => e.className = "toast", 4500);
}
// menu
$("menub").onclick = e => { e.stopPropagation(); $("menup").classList.toggle("on"); };
document.addEventListener("click", () => $("menup").classList.remove("on"));
$("m_expert").onclick = () => { location.href = "expert.html"; };
$("m_about").onclick = () => $("mabout").classList.add("on");
$("ab_ok").onclick = () => $("mabout").classList.remove("on");
$("m_disc").onclick = async () => { try { await api().disconnect(); } catch (e) {} setConnected(false); };

// ---------------------------------------------------------------- the link lamp
let lampState = "off";
function renderLamp() {
  const l = $("lamp"); l.className = "lamp " + lampState;
  const txt = { off: ["off", "off_s"], busy: ["busy", "busy_s"], lost: ["lost", "lost_s"] }[lampState];
  if (lampState === "on") { $("lampt").textContent = opRunning ? t("work") : t("on"); $("lamps").textContent = t("b_" + board); }
  else { $("lampt").textContent = t(txt[0]); $("lamps").textContent = t(txt[1]); }
}
function setLamp(s) { lampState = s; renderLamp(); }

// ---------------------------------------------------------------- connect screen
function renderBoards() {
  const list = boards.filter(b => !b.expert);
  $("boards").innerHTML = list.map(b => `<button class="board" role="radio" aria-checked="${b.id === board}" data-b="${b.id}">
      <img src="img/${b.id}.jpg" alt=""><span><b>${esc(t("b_" + b.id))}</b><small>${esc(t("bs_" + b.id))}</small></span></button>`).join("");
  $("boards").querySelectorAll(".board").forEach(el => el.onclick = async () => {
    if (el.dataset.b === board) return;
    try { await api().select_board(el.dataset.b); } catch (e) { return; }
    board = el.dataset.b; $("cerr").hidden = true; renderBoards(); renderSteps();
  });
}
function renderSteps() {
  const b = B();
  $("st1").innerHTML = t("st1", { j: esc(b.jumper) }); $("st2").innerHTML = t("st2", { c: esc(b.conn) }); $("st3").innerHTML = t("st3");
}
let showPick = false;
function renderPort() {
  const r = $("portrow");
  if (!ports.length) { r.innerHTML = `<span>⚠ ${esc(t("noport"))}</span>`; return; }
  const cur = ports.find(p => p.port === port);
  if (cur && !showPick) {
    r.innerHTML = `<span>${esc(t("cable"))} : ${esc(cur.desc)}</span>${ports.length > 1 ? `<button class="linkb" id="pchg">${esc(t("change"))}</button>` : ""}`;
    const c = $("pchg"); if (c) c.onclick = () => { showPick = true; renderPort(); };
  } else {
    r.innerHTML = `<span>${esc(t("cable"))} :</span><select id="psel">${ports.map(p =>
      `<option value="${esc(p.port)}" ${p.port === port ? "selected" : ""}>${esc(p.desc)}</option>`).join("")}</select>`;
    if (!port) port = ports[0].port;
    $("psel").onchange = e => { port = e.target.value; };
  }
}
async function loadPorts() {
  try { const r = await api().ports_info(); ports = r.ports; port = r.pick || (ports.find(p => p.port === port) || {}).port || null; }
  catch (e) { ports = []; }
  renderPort();
}

$("bconn").onclick = async () => {
  if (!port) { await loadPorts(); if (!port) return toast(t("noport"), true); }
  $("cerr").hidden = true; setLamp("busy"); $("bconn").disabled = true;
  try {
    await api().connect(port, 19200, board);
    await setConnected(true);
  } catch (e) {
    setLamp("off"); showAlert(friendly(errText(e)), true);
  } finally { $("bconn").disabled = false; }
};
function showAlert(f, cycle) {
  const a = $("cerr");
  a.innerHTML = `<b>${esc(f.title)}</b><ol>${f.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>`;
  a.hidden = false;
}

// ---------------------------------------------------------------- connected screen
async function setConnected(on, lost) {
  connected = on; document.body.classList.toggle("conn", on);
  $("v-connect").hidden = on; $("v-home").hidden = !on; $("v-test").hidden = true;
  if (on) {
    setLamp("on");
    try { summary = await api().summary(); } catch (e) { summary = null; }
    renderHome();
  } else {
    summary = null; setLamp(lost ? "lost" : "off");
    if (lost) showAlert({ title: t("e_lost"), steps: [t("e_cycle")] });
  }
}
function renderHome() {
  const b = B();
  document.body.classList.toggle("k2k-noleo", !b.leo && !(WEB && b.flash));     // K2000 test: phone version only
  COMP_KEYS = b.leo ? COMP_LEO : COMP_K2K;
  $("hphoto").src = `img/${board}.jpg`; $("hname").textContent = t("b_" + board);
  const s = summary;
  $("hprog").innerHTML = !s ? "" : s.program ? `${esc(t("prog_v"))} <span class="code">${esc(s.program)}</span>${s.detail ? " · " + esc(s.detail) : ""}`
    : s.present === true ? `✓ ${esc(t("prog_yes"))}` : s.present === false ? `⚠ ${esc(t("prog_no"))}` : esc(t("prog_unk"));
  $("hfinish").textContent = t("finish", { j: b.jumper });
  $("a_save_s").textContent = t("a_save_s", { m: mins(b.kb || 256, 2) });
}

// heartbeat: is the board still there? (skipped while an operation runs)
setInterval(async () => {
  if (!connected || opRunning || !window.pywebview) return;
  try { const r = await api().alive(); if (r === false && connected && !opRunning) setConnected(false, true); } catch (e) {}
}, 4000);

// ---------------------------------------------------------------- errors in plain words
const errText = e => String((e && e.message) || e).replace(/^Error:\s*/, "");
function friendly(m) {
  const b = B(), j = b.jumper, c = b.conn, R = (title, steps) => ({ title, steps, raw: m });
  if (/cancelled/.test(m)) return R(t("stopped"), []);
  if (/^ident = —|^ident = $/.test(m)) return R(t("e_none"), [t("e_none1"), t("e_none2", { j }), t("e_none3", { c }), t("e_cycle")]);
  if (/is not .*Power-cycle|choose/.test(m)) return R(t("e_wrong"), [t("e_wrong1"), t("e_cycle")]);
  if (/^ident = /.test(m)) return R(t("e_garb"), [t("e_garb1"), t("e_cycle")]);
  if (/inverted/.test(m)) return R(t("e_inv"), [t("e_inv1")]);
  if (/could not open port|PermissionError|Access is denied|FileNotFoundError|SerialException/.test(m)) return R(t("e_port"), [t("e_port1"), t("e_port2")]);
  if (/license/.test(m)) return R(t("e_lic"), []);
  if (/busy/.test(m)) return R(t("e_busy"), []);
  if (/nothing erased/.test(m)) return R(t("e_chip"), [t("e_chip1"), t("e_chip2")]);
  if (/must be|CNF|byte order|boot ROM|reset vector|not a |\.jed/.test(m)) return R(t("e_file"), [t("e_file1")]);
  if (/not connected/.test(m)) return R(t("e_lost"), [t("e_cycle")]);
  if (/stage 2|monitor|profile/.test(m)) return R(t("e_conn"), [t("e_cycle")]);
  if (/timeout|checksum|no answer|failed|acknowledged/.test(m)) return R(t("e_comm"), [t("e_comm1"), t("e_cycle")]);
  return R(t("e_gen"), [t("e_cycle")]);
}

// ---------------------------------------------------------------- progress window
const pg = { t0: 0, last: 0, base: "" };
function openProg(title, plan, opts = {}) {
  opRunning = true; renderLamp();
  $("p_title").textContent = title;
  $("p_plan").innerHTML = (plan || []).map((p, i) => `<li data-i="${i}">${esc(p)}</li>`).join("");
  $("p_plan").hidden = !plan || plan.length < 2;
  progStep(0, opts);
  $("mprog").classList.add("on");
}
function progStep(i, opts = {}) {
  $("p_plan").querySelectorAll("li").forEach(li => li.className = +li.dataset.i < i ? "done" : +li.dataset.i === i ? "run" : "");
  pg.base = opts.phase || ""; pg.t0 = 0; pg.last = 0;
  $("p_warn").hidden = !opts.write; $("p_stop").hidden = !opts.stop; $("p_stop").disabled = false;
  setProg(0, "");
}
function phaseOf(txt, stage) {
  const s = (stage || "") + " " + (txt || "");
  return /erase/.test(s) ? t("p_erase") : /prog/.test(s) ? t("p_prog") : /verify/.test(s) ? t("p_verify") : pg.base;
}
function setProg(f, txt, stage) {
  const now = Date.now() / 1000;
  if (!pg.t0 || f < pg.last) pg.t0 = now;
  pg.last = f;
  const p = Math.max(0, Math.min(1, f));
  $("p_ring").style.setProperty("--p", (p * 100).toFixed(1)); $("p_ring").classList.toggle("done", p >= 1);
  $("p_pct").textContent = Math.floor(p * 100) + "%";
  $("p_phase").textContent = phaseOf(txt, stage);
  const el = now - pg.t0, mm = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  $("p_el").textContent = `${t("p_el")} ${mm(el)}`;
  $("p_eta").textContent = p >= 1 ? t("p_done") : p > 0.01 && el > 3 ? `${t("p_eta")} ${mm(el * (1 - p) / p)}` : t("p_est");
}
function closeProg() { $("mprog").classList.remove("on"); opRunning = false; renderLamp(); }
$("p_stop").onclick = () => { $("p_stop").disabled = true; api().stop(); };

// ---------------------------------------------------------------- result window
let resFolder = null;
function result(ok, title, msg, next, opts = {}) {
  $("r_badge").className = "badge " + (ok ? "ok" : "bad"); $("r_badge").textContent = ok ? "✓" : "!";
  $("r_title").textContent = title; $("r_msg").textContent = msg || ""; $("r_msg").hidden = !msg;
  $("r_next").innerHTML = (next || []).map(s => `<li>${esc(s)}</li>`).join(""); $("r_next").hidden = !(next || []).length;
  const tech = [opts.raw, ...logs.slice(-14)].filter(Boolean).join("\n");
  $("r_tech").textContent = tech; $("r_techw").hidden = ok || !tech; $("r_techw").open = false;
  resFolder = opts.folder || null; $("r_folder").hidden = !resFolder;
  $("r_folder").querySelector("span").textContent = t(opts.folderLabel || "r_folder");
  $("r_folder").onclick = opts.onFolder || (() => api().open_folder(resFolder));
  $("mres").classList.add("on"); beep(ok);
}
$("r_ok").onclick = () => $("mres").classList.remove("on");
function failed(e, extra) {
  const f = friendly(errText(e));
  if (/cancelled/.test(f.raw)) { toast(t("stopped")); return; }
  result(false, f.title, "", [...f.steps, ...(extra || [])], { raw: f.raw });
  if (/not connected|ident|monitor/.test(f.raw)) setConnected(false, true);
}
function beep(ok) {                                      // short sound when a long job ends
  try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = ok ? 880 : 300; g.gain.value = .08; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .25); } catch (e) {}
}

// ---------------------------------------------------------------- action: save
$("a_save").onclick = async () => {
  openProg(t("p_save"), null, { phase: t("p_read"), stop: true });
  let r;
  try { r = await api().save(); } catch (e) { closeProg(); return failed(e); }
  closeProg();
  if (!r.same) return result(false, t("s_diff"), "", [t("e_cycle")]);
  if (r.saved) return result(true, t("s_ok"), `${t(WEB ? "s_where_web" : "s_where")} ${r.saved}` + (r.md5 ? `\n${t("s_md5")} ${r.md5.slice(0, 8)}` : ""), [], { folder: r.saved });
  result(false, t("s_cancel"), t("s_cancel_m"), [], { folder: "x", folderLabel: "s_again",
    onFolder: async () => { const s = await api().save_last(); if (s.saved) { $("mres").classList.remove("on"); result(true, t("s_ok"), `${t("s_where")} ${s.saved}`, [], { folder: s.saved }); } } });
};

// ---------------------------------------------------------------- action: test (Leonardo)
const tstate = {};
function renderTest(done) {
  const bad = COMP_KEYS.filter(k => (tstate[k] || {}).status === "bad");
  const v = $("tverd");
  if (!done) { v.className = "verdict run"; v.innerHTML = `<span class="badge">…</span><span>${esc(t("t_run"))} ${Math.floor((pg.last || 0) * 100)}%</span>`; }
  else if (!bad.length) { v.className = "verdict ok"; v.innerHTML = `<span class="badge ok">✓</span><span>${esc(t("t_ok"))}</span>`; }
  else { v.className = "verdict bad"; v.innerHTML = `<span class="badge bad">!</span><span>${esc(t("t_bad", { n: bad.length }))}</span>`; }
  $("tlist").innerHTML = COMP_KEYS.map(k => {
    const s = tstate[k] || { status: "wait" }, icon = { ok: "✓", bad: "✗", run: "…", na: "–", wait: "" }[s.status];
    return `<li class="${s.status}"><span class="st">${icon}</span><span>${esc(I18N[lang].COMP[k])}${s.status === "na" ? `<small>${esc(t("t_na"))}</small>` : ""}</span></li>`;
  }).join("");
}
let testRunning = false;
$("a_test").onclick = async () => {
  COMP_KEYS.forEach(k => delete tstate[k]); pg.last = 0;
  $("v-home").hidden = true; $("v-test").hidden = false; $("trep").disabled = true; $("tback").disabled = true;
  testRunning = true; opRunning = true; renderLamp(); renderTest(false);
  try { await api().check(); renderTest(true); beep(!COMP_KEYS.some(k => (tstate[k] || {}).status === "bad")); $("trep").disabled = false; }
  catch (e) { $("v-test").hidden = true; $("v-home").hidden = false; failed(e); }
  finally { testRunning = false; opRunning = false; renderLamp(); $("tback").disabled = false; }
};
$("tback").onclick = () => { $("v-test").hidden = true; $("v-home").hidden = false; };
$("trep").onclick = async () => {
  try { const p = await api().report($("tserial").value, lang); result(true, t("t_saved"), p, [], { folder: p }); } catch (e) { failed(e); }
};

// ---------------------------------------------------------------- action: update
let ufile = null;
function renderUpd() {
  const b = B(), m = UPD_MIN[board] || 10, bm = mins(b.kb || 256, BAK_PASSES[board] || 1);
  $("ubak_s").textContent = t(WEB ? "u_bak_s_web" : "u_bak_s", { m: bm });
  const total = m + ($("ubak").checked ? bm : 0);
  const armed = $("ugo").dataset.armed;
  $("ugo_t").textContent = armed ? t("u_conf") : t("u_go", { m: total });
  $("ugo").disabled = !ufile || !!ufile.err;
  $("ufinfo").innerHTML = !ufile ? "" : ufile.err
    ? `<span class="badf">✗ ${esc(t("u_fbad"))}</span><br><small>${esc(ufile.file)}</small>`
    : `<span class="okf">✓ ${esc(t("u_fok"))}</span> · ${esc(ufile.file)}${ufile.ver ? ` · <span class="code">${esc(ufile.ver)}</span>` : ""}`;
}
$("a_upd").onclick = () => { ufile = null; delete $("ugo").dataset.armed; $("ubak").checked = true; renderUpd(); $("mupd").classList.add("on"); };
$("ucancel").onclick = () => $("mupd").classList.remove("on");
$("ubak").onchange = renderUpd;
$("ufile").onclick = async () => {
  try { const r = await api().open_file(B().leo ? "FW" : "K2K"); if (r) { ufile = r; delete $("ugo").dataset.armed; renderUpd(); } }
  catch (e) { failed(e); }
};
$("ugo").onclick = async () => {
  if (!$("ugo").dataset.armed) { $("ugo").dataset.armed = "1"; renderUpd(); return; }
  $("mupd").classList.remove("on");
  const bak = $("ubak").checked, plan = bak ? [t("pl_bak"), t("pl_upd")] : [t("pl_upd")];
  openProg(t("p_upd"), plan, bak ? { phase: t("p_read"), stop: true } : { phase: t("p_erase"), write: true });
  let saved = null;
  if (bak) {
    try {
      const r = await api().backup(BAK_PASSES[board] || 1);
      if (!r.same || !r.saved) { closeProg(); return result(false, t("e_bak"), t("s_diff"), [t("e_cycle")]); }
      saved = r.saved;
    } catch (e) { closeProg(); return failed(e, /cancelled/.test(errText(e)) ? [] : [t("e_bak")]); }
    progStep(1, { phase: t("p_erase"), write: true });
  }
  try {
    const r = await api().update(B().leo ? "FW" : "K2K", ufile.path, lang);
    closeProg();
    const next = [t("u_next1"), t("u_next2", { j: B().jumper }), t("u_next3")];
    if (r.ok) result(true, t("u_ok"), t("u_okm") + (saved ? `\n${t("u_bakat")} ${saved}` : ""), next, saved ? { folder: saved } : {});
    else result(false, t("u_bad"), t("u_badm", { n: r.bad && typeof r.bad === "object" ? Object.values(r.bad).reduce((a, x) => a + x, 0) : r.bad }), [t("e_comm1"), t("e_rep")]);
    try { summary = await api().summary(); renderHome(); } catch (e) {}
  } catch (e) { closeProg(); failed(e, [t("e_rep")]); }
};

// ---------------------------------------------------------------- events from Python
window.onEvent = (kind, d) => {
  if (kind === "log") { logs.push(d); if (logs.length > 300) logs.shift(); }
  else if (kind === "chk") { tstate[d.key] = d; if (testRunning) renderTest(false); }
  else if (kind === "prog") {
    if (d.stopped) return;
    if ($("mprog").classList.contains("on")) setProg(d.f, d.t, d.stage);
    else if (testRunning) { pg.last = d.f; renderTest(false); }
  }
};

// ---------------------------------------------------------------- licence
function showGate(st) {
  license = st; const bad = !st.valid;
  $("gate").classList.toggle("on", bad);
  $("gate_mid").textContent = st.machine || "";
  $("gate_msg").textContent = t("lic_reason_" + st.reason) || t("lic_reason_missing");
  document.body.classList.toggle("ro", st.valid && !(st.features || []).includes("write"));
}
$("gate_copy").onclick = () => { navigator.clipboard?.writeText($("gate_mid").textContent); toast(t("lic_copy") + " ✓"); };
async function applyLicense(text) {
  if (!text || !text.trim()) return;
  const r = await api().license_install(text.trim());
  if (r.valid) location.reload(); else toast(t("lic_bad") + " — " + (t("lic_reason_" + r.reason) || r.reason), true);
}
$("gate_apply").onclick = () => applyLicense($("gate_txt").value);
$("gate_file").onclick = async () => { const r = await api().license_load(); if (r && r.valid) location.reload(); else if (r) toast(t("lic_bad"), true); };

// ---------------------------------------------------------------- start
if (sessionStorage.getItem("pct_seen")) $("splash").remove();
else { setTimeout(() => $("splash").classList.add("hide"), 1600); setTimeout(() => $("splash").remove(), 2100); }
sessionStorage.setItem("pct_seen", "1");
let started = false;                                // pywebview may be ready before this script runs (page change)
function whenReady(fn) {
  const go = () => { if (!started && window.pywebview && window.pywebview.api && window.pywebview.api.init) { started = true; fn(); } };
  window.addEventListener("pywebviewready", go); go();
  const h = setInterval(() => { go(); if (started) clearInterval(h); }, 200);
}
// the first call after a page change can be lost while pywebview is still wiring the bridge: retry it
async function initRetry() {
  for (let i = 0; i < 20; i++) {
    const r = await Promise.race([api().init(), new Promise(ok => setTimeout(() => ok(null), 1500))]);
    if (r) return r;
  }
  throw new Error("init");
}
whenReady(async () => {
  const init = await initRetry();
  boards = init.boards || []; board = init.board || "leonardo";
  WEB = !!init.web; document.body.classList.toggle("web", WEB);
  document.body.classList.toggle("webupd", !!init.webupd);
  if (WEB && !init.usb) { $("nousb").hidden = false; $("bconn").disabled = true; }
  if (B().expert) { board = "leonardo"; try { await api().select_board(board); } catch (e) {} }
  if ($("spver")) $("spver").textContent = "v" + init.version;
  $("abver").textContent = "v" + init.version;
  if (init.license) showGate(init.license);
  applyLang(); await loadPorts();
  try { const s = await api().state(); if (s.connected) { board = s.board; applyLang(); await setConnected(true); } } catch (e) {}
});
applyLang();
