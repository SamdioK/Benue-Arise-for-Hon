const cfg = window.ARISE_CONFIG || {};
const $ = (selector) => document.querySelector(selector);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
document.querySelectorAll("[data-year]").forEach((node) => node.textContent = new Date().getFullYear());

const modules = {
  news: { label: "News & publications", table: "news", id: "id", order: "created_at",
    fields: [
      ["title","Title","text",true],["slug","URL slug","text",true],["excerpt","Short summary","textarea"],
      ["content","Full article","textarea"],["featured_image","Featured image URL","url"],
      ["status","Status","select",true,["draft","published","archived"]],["published_at","Publication date and time","datetime-local"]
    ] },
  events: { label: "Events", table: "events", id: "id", order: "created_at",
    fields: [
      ["title","Event title","text",true],["slug","URL slug","text",true],["description","Description","textarea"],
      ["venue","Venue","text"],["starts_at","Starts at","datetime-local"],["ends_at","Ends at","datetime-local"],
      ["registration_url","Registration URL","url"],["featured_image","Featured image URL","url"],
      ["status","Status","select",true,["draft","published","archived"]]
    ] },
  gallery: { label: "Gallery media", table: "gallery", id: "id", order: "created_at",
    fields: [
      ["title","Media title","text",true],["caption","Caption","textarea"],["alt_text","Accessible description","text",true],
      ["media_type","Media type","select",true,["image","video"]],["storage_path","Media storage path or public URL","text",true],
      ["display_order","Display order","number"],["status","Status","select",true,["draft","published","archived"]]
    ] },
  vision_mission_content: { label: "Vision & mission", table: "vision_mission_content", id: "id", order: "display_order",
    fields: [
      ["section_type","Section type","select",true,["vision","mission"]],["title","Title","text",true],
      ["content_text","Content","textarea",true],["published","Published","select",true,["false","true"]],
      ["display_order","Display order","number"]
    ] },
  profile_records: { label: "Profile, projects & evidence", table: "profile_records", id: "id", order: "updated_at",
    fields: [
      ["section_key","Website section","select",true,["biography","legal_academic","public_service","scholarships","philanthropy","achievements","projects","evidence"]],
      ["title","Title","text",true],["slug","URL slug","text",true],["category","Subsection / category (use exact Personal Profile subsection name)","text"],
      ["excerpt","Short summary","textarea"],["body","Full content","textarea"],["image_url","Photograph URL (Supabase Storage)","url"],["image_alt","Photograph description (accessibility)","text"],["milestone_date","Milestone date","date"],["display_order","Display order","number"],["location","Location / LGA","text"],
      ["source_url","Primary source URL","url"],["evidence_url","Supporting evidence URL","url"],
      ["verification_status","Verification status","select",true,["Under Verification","Verified","Official Record","Campaign Statement"]],
      ["status","Publication status","select",true,["draft","published","archived"]],
      ["published_at","Publication date and time","datetime-local"]
    ] },
  campaign_songs: { label: "Campaign Songs", table: "campaign_songs", id: "id", order: "created_at",
    fields: [
      ["title","Song title","text",true],["slug","URL slug","text",true],["artist","Artist / performer","text",true],
      ["contributors","Other contributors","text"],["description","Song description","textarea"],["lyrics","Lyrics (approved text only)","textarea"],
      ["campaign_level","Campaign level","select",true,["governorship","senate","house_of_representatives","house_of_assembly"]],
      ["language","Language","text",true],["constituency","Constituency / district (if applicable)","text"],
      ["audio_path","Audio storage path (upload in Campaign Audio Studio)","text",true],["artwork_path","Cover artwork storage path","text"],
      ["duration_seconds","Duration in seconds (optional)","number"],["featured","Featured song","select",true,["false","true"]],
      ["allow_download","Allow public download","select",true,["false","true"]],
      ["status","Publication status","select",true,["draft","pending","approved","published","archived"]],
      ["published_at","Publication date and time","datetime-local"]
    ] },
  broadcast_events: { label: "Broadcast Events & Schedule", table: "broadcast_events", id: "id", order: "starts_at",
    fields: [
      ["title","Broadcast / event title","text",true],["slug","URL slug","text",true],["description","Event description","textarea"],
      ["venue","Venue / event site","text"],["location","Location / LGA","text"],["event_type","Event type","select",true,["campaign_event","rally","town_hall","press_conference","interview","community_meeting","other"]],
      ["speaker","Speaker / host","text"],["starts_at","Scheduled start","datetime-local"],["ends_at","Scheduled end","datetime-local"],
      ["status","Broadcast status","select",true,["draft","scheduled","live","ended","cancelled"]],
      ["is_published","Publish event details","select",true,["false","true"]],
      ["enable_on_air","Show on Benue Arise On-Air","select",true,["true","false"]],
      ["enable_live_video","Show on Benue Arise Live","select",true,["true","false"]],
      ["audio_playback_url","Public audio playback URL (HTTPS only)","url"],["video_playback_url","Public video playback URL (HTTPS only)","url"],
      ["recording_url","Public recording URL (HTTPS only)","url"],["poster_path","Event poster image path or URL","text"]
    ] },
  campaign_playlists: { label: "Campaign Playlists", table: "campaign_playlists", id: "id", order: "display_order",
    fields: [
      ["title","Playlist title","text",true],["slug","URL slug","text",true],["description","Description","textarea"],
      ["campaign_level","Campaign level (optional)","select",false,["governorship","senate","house_of_representatives","house_of_assembly"]],
      ["artwork_path","Artwork storage path","text"],["featured","Featured playlist","select",true,["false","true"]],
      ["status","Publication status","select",true,["draft","published","archived"]],["display_order","Display order","number"]
    ] }
};

let client;
let activeId = null;
let activeModule = modules.news;
let currentUser = null;
let currentRole = null;
let recoveryMode = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery" || new URLSearchParams(window.location.search).get("type") === "recovery" || new URLSearchParams(window.location.search).has("code");
const say = (message) => { const node = $("#cms-status"); if (node) node.textContent = message; };
const authSay = (message) => { const node = $("#auth-status"); if (node) node.textContent = message; };


let councilRoster=[];
let councilEditingId=null;
function councilStatus(message){const n=$("#council-profile-status");if(n)n.textContent=message;}
async function loadCouncilRoster(){
 const section=$("#council-profile-section"),officer=$("#council-profile-officer");
 section.innerHTML='<option value="">Select a section</option>';
 try{
  const response=await fetch("campaign-council.html",{cache:"no-store"});
  if(!response.ok)throw new Error("Could not load the official Campaign Council directory.");
  const doc=new DOMParser().parseFromString(await response.text(),"text/html");
  councilRoster=[];
  doc.querySelectorAll(".council-directorate-entry").forEach(entry=>{
   const title=entry.querySelector("h3")?.textContent.trim();if(!title)return;
   const p=entry.querySelector("p")?.textContent||"";
   p.split(/\\s*;\\s*/).forEach(chunk=>{
    const m=chunk.match(/^(.+?)\\s+[—–-]\\s+(.+)$/);if(!m)return;
    let names=m[2].split(/\\s+and\\s+/i).flatMap(x=>x.split(/,\\s+(?=[A-Z][a-z])/));
    names.forEach(name=>{name=name.trim();if(name)councilRoster.push({section:title,name,role:m[1].trim()});});
   });
   const small=entry.querySelector("small");
   if(small){const raw=small.textContent.replace(/^MEMBERS\\s*\\/\\s*ADDITIONAL DETAILS\\s*/i,"");raw.split(/\\s*[·•]\\s*/).forEach(name=>{name=name.trim();if(name&&!/contained in official files|referenced as contained|thousands of members|additional members/i.test(name))councilRoster.push({section:title,name,role:"Member"});});}
  });
  [...new Set(councilRoster.map(x=>x.section))].forEach(name=>section.add(new Option(name,name)));
  officer.innerHTML='<option value="">Select a section first</option>';officer.disabled=true;
 }catch(error){section.innerHTML='<option value="">Directory unavailable</option>';councilStatus(error.message);}
}
function updateCouncilOfficers(){
 const section=$("#council-profile-section").value,select=$("#council-profile-officer");
 select.innerHTML='<option value="">Select an officer</option>';
 councilRoster.filter(x=>x.section===section).forEach(x=>select.add(new Option(x.name,x.name)));
 select.disabled=!section;
}
async function loadCouncilProfiles(){
 const box=$("#council-profile-existing");if(!box||!client||currentRole==="profile_manager")return;
 const {data,error}=await client.from("campaign_council_profiles").select("*").order("section_name").order("officer_name");
 if(error){box.textContent="Profile records unavailable: "+error.message;return;}
 if(!data?.length){box.innerHTML="<p>No council profiles saved yet.</p>";return;}
 box.innerHTML=data.map(row=>'<div class="admin-record"><strong>'+esc(row.officer_name)+'</strong><small>'+esc(row.section_name)+' · '+esc(row.designation)+' · '+esc(row.status)+'</small><button type="button" class="btn btn-light" data-council-edit="'+esc(row.id)+'">Edit</button></div>').join("");
 box.querySelectorAll("[data-council-edit]").forEach(b=>b.addEventListener("click",()=>editCouncilProfile(data.find(x=>x.id===b.dataset.councilEdit))));
}
async function editCouncilProfile(row){
 if(!row)return;councilEditingId=row.id;
 $("#council-profile-section").value=row.section_name;updateCouncilOfficers();
 $("#council-profile-officer").value=row.officer_name;$("#council-profile-designation").value=row.designation;
 $("#council-profile-bio").value=row.biography||"";
 $("#council-profile-form").dataset.photoPath=row.photo_path;
 councilStatus("Editing "+row.officer_name+". Leave the photograph empty to keep the existing one.");
 $("#council-profile-form").scrollIntoView({behavior:"smooth",block:"center"});
}
async function saveCouncilProfile(status){
 const section=$("#council-profile-section").value,name=$("#council-profile-officer").value;
 const designation=$("#council-profile-designation").value.trim(),file=$("#council-profile-photo").files[0];
 const form=$("#council-profile-form");let photoPath=form.dataset.photoPath||"";
 if(!section||!name||!designation){councilStatus("Select a section and officer, then enter the designation.");return;}
 if(status==="published"&&!file&&!photoPath){councilStatus("A photograph is required before publishing. You may save a draft without one.");return;}
 const buttons=[$("#council-profile-draft"),$("#council-profile-publish")];buttons.forEach(b=>b.disabled=true);
 councilStatus("Saving profile…");
 try{
  if(file){
   if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Use a JPG, PNG or WebP photograph.");
   if(file.size>10*1024*1024)throw new Error("Photograph must not exceed 10 MB.");
   const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
   const safe=crypto.randomUUID()+"."+ext;photoPath="campaign-council/"+safe;
   const {error:uploadError}=await client.storage.from("site-assets").upload(photoPath,file,{upsert:false,contentType:file.type,cacheControl:"3600"});
   if(uploadError)throw uploadError;
  }
  const payload={section_name:section,officer_name:name,designation,photo_path:photoPath,biography:$("#council-profile-bio").value.trim()||null,status,published_at:status==="published"?new Date().toISOString():null,created_by:currentUser.id};
  const result=councilEditingId
   ? await client.from("campaign_council_profiles").update(payload).eq("id",councilEditingId).select("id").single()
   : await client.from("campaign_council_profiles").upsert(payload,{onConflict:"section_name,officer_name"}).select("id").single();
  if(result.error)throw result.error;
  councilEditingId=result.data.id;form.dataset.photoPath=photoPath;$("#council-profile-photo").value="";
  councilStatus(status==="published"?"Profile published. It is now available to the public directory.":"Draft saved. It will not appear on the public directory.");
  await loadCouncilProfiles();
 }catch(error){councilStatus(error.message||"Could not save the council profile.");}
 finally{buttons.forEach(b=>b.disabled=false);}
}
function initCouncilProfileManager(){
 $("#council-profile-section")?.addEventListener("change",updateCouncilOfficers);
 $("#council-profile-officer")?.addEventListener("change",()=>{
  const p=councilRoster.find(x=>x.section===$("#council-profile-section").value&&x.name===$("#council-profile-officer").value);
  if(p)$("#council-profile-designation").value=p.role==="Director"?"Director of "+p.section:p.role+" — "+p.section;
 });
 $("#council-profile-draft")?.addEventListener("click",()=>saveCouncilProfile("draft"));
 $("#council-profile-publish")?.addEventListener("click",()=>saveCouncilProfile("published"));
 $("#council-profile-clear")?.addEventListener("click",()=>{councilEditingId=null;$("#council-profile-form").reset();delete $("#council-profile-form").dataset.photoPath;councilStatus("Form cleared.");});
 loadCouncilRoster();
}

async function initialise() {
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_PUBLISHABLE_KEY) {
    authSay("Supabase browser configuration is missing.");
    return;
  }
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm");
  client = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {
    db: { schema: "arise_site" },
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
  });
  client.auth.onAuthStateChange((event) => setTimeout(() => { if (event === "PASSWORD_RECOVERY") { recoveryMode = true; showPasswordRecovery(); } else if (!recoveryMode) checkAuth(); }, 0));
  $("#login-form").addEventListener("submit", login);
  $("#forgot-password").addEventListener("click", requestPasswordReset);
  $("#recovery-form").addEventListener("submit", completePasswordRecovery);
  $("#signout").addEventListener("click", async () => { await client.auth.signOut(); });
  $("#content-type").addEventListener("change", () => { activeModule = modules[$("#content-type").value]; activeId = null; clearEditor(); updateMuxBroadcastControls(); loadList(); });
  $("#open-broadcast-events")?.addEventListener("click",()=>{$("#content-type").value="broadcast_events";$("#content-type").dispatchEvent(new Event("change",{bubbles:true}));$("#content-type").scrollIntoView({behavior:"smooth",block:"center"})});
  $("#admin-search").addEventListener("input", loadList);
  $("#new-record").addEventListener("click", () => { activeId = null; clearEditor(); updateMuxBroadcastControls(); $("#form-heading").textContent = "New " + activeModule.label; });
  $("#reset-record").addEventListener("click", () => { activeId = null; clearEditor(); updateMuxBroadcastControls(); });
  $("#record-form").addEventListener("submit", saveRecord);
  $("#playlist-select")?.addEventListener("change", loadPlaylistSongOptions);
  $("#save-playlist-tracks")?.addEventListener("click", savePlaylistTracks);
  $("#delete-record").addEventListener("click", deleteRecord);
  $("#profile-manager-form")?.addEventListener("submit", assignProfileManager);
  $("#create-mux-audio")?.addEventListener("click", () => createMuxBroadcastStream("audio"));
  $("#create-mux-video")?.addEventListener("click", () => createMuxBroadcastStream("video"));
  if (recoveryMode) {
    const { data: { session }, error } = await client.auth.getSession();
    if (session) showPasswordRecovery();
    else {
      recoveryMode = false;
      $("#recovery-form").hidden = true;
      $("#login-form").hidden = false;
      authSay(error?.message || "This recovery link is expired, already used, or could not be verified. Request a fresh password-reset email.");
      await checkAuth();
    }
  } else await checkAuth();
}

function showPasswordRecovery() {
  recoveryMode = true;
  $("#auth-panel").hidden = false;
  $("#cms-panel").hidden = true;
  $("#login-form").hidden = true;
  $("#recovery-form").hidden = false;
  authSay("Recovery link verified. Enter and confirm your new password below.");
}

async function requestPasswordReset() {
  const email = String(new FormData($("#login-form")).get("email") || "").trim();
  if (!email) { authSay("Enter your administrator email address first."); $("#login-form [name=email]").focus(); return; }
  const button = $("#forgot-password");
  button.disabled = true;
  authSay("Sending password recovery email…");
  try {
    const redirectTo = "https://samdiok.github.io/Benue-Arise-for-Hon/admin.html";
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
    authSay("If this email belongs to an account, a fresh recovery link has been sent. Check your inbox and spam folder.");
  } catch (error) {
    authSay(error.message || "Could not send the recovery email.");
  } finally { button.disabled = false; }
}

async function completePasswordRecovery(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const password = String(values.get("password") || "");
  const confirm = String(values.get("confirm_password") || "");
  const status = $("#recovery-status");
  const button = form.querySelector('button[type="submit"]');
  if (password.length < 10) { status.textContent = "Use at least 10 characters."; return; }
  if (password !== confirm) { status.textContent = "The passwords do not match."; return; }
  button.disabled = true;
  status.textContent = "Updating password…";
  try {
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
    recoveryMode = false;
    await client.auth.signOut();
    form.reset();
    form.hidden = true;
    $("#login-form").hidden = false;
    authSay("Password updated successfully. Sign in with your new password.");
    if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
  } catch (error) {
    status.textContent = error.message || "Password update failed. Request a fresh recovery link and try again.";
  } finally { button.disabled = false; }
}

async function login(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  authSay("Signing in…");
  try {
    const values = new FormData(form);
    const { error } = await client.auth.signInWithPassword({
      email: String(values.get("email") || "").trim(),
      password: String(values.get("password") || "")
    });
    if (error) throw error;
    await checkAuth();
  } catch (error) {
    authSay(error.message || "Sign in failed.");
  } finally {
    button.disabled = false;
  }
}

async function checkAuth() {
  if (!client) return;
  const { data: { user } } = await client.auth.getUser();
  if (!user) { $("#auth-panel").hidden = false; $("#cms-panel").hidden = true; return; }
  currentUser = user;
  const [{ data: admin, error: adminError }, { data: manager, error: managerError }] = await Promise.all([
    client.from("admins").select("user_id,role").eq("user_id", user.id).maybeSingle(),
    client.from("profile_managers").select("user_id,display_name,email").eq("user_id", user.id).maybeSingle()
  ]);
  if (adminError || managerError || (!admin && !manager)) {
    $("#auth-panel").hidden = false; $("#cms-panel").hidden = true;
    authSay("This signed-in account is not authorised to administer this portal.");
    return;
  }
  currentRole = admin ? admin.role : "profile_manager";
  $("#auth-panel").hidden = true; $("#cms-panel").hidden = false;
  $("#signed-in-as").textContent = "Signed in as " + (user.email || "authorised user") + " · " + (admin ? admin.role : "Profile Manager");
  const isManager = !admin && !!manager;
  $("#profile-manager-users").hidden = isManager;
  $("#site-assets-manager").hidden = isManager;
  $("#campaign-audio-manager").hidden = isManager;
  $("#playlist-track-manager").hidden = isManager;
  $("#content-type").disabled = isManager;
  if (isManager) {
    $("#content-type").value = "profile_records";
    activeModule = modules.profile_records;
    $("#new-record").textContent = "+ New profile record";
    $("#cms-panel .cms-top h2").textContent = "Profile Manager workspace";
    $("#cms-panel .admin-note").textContent = "Profile Manager access: manage the candidate’s profile records only. Save content as Draft until it has been checked and approved for publication.";
  } else {
    $("#new-record").textContent = "+ New record";
    $("#cms-panel .cms-top h2").textContent = "Manage portal content";
  }
  await loadList();
  $("#crowdfunding-admin-panel").hidden = isManager;
  $("#quote-moderation-panel").hidden = isManager;
  if (!isManager) {
    await loadQuoteModerationQueue();
    await loadSiteAssets();
    await loadProfileManagers();
    initCouncilProfileManager();
    await loadCouncilProfiles();
    await loadPlaylistComposer();
    await loadCrowdfundingManager();
  }
}


function updateMuxBroadcastControls() {
  const panel = $("#mux-stream-controls");
  if (!panel) return;
  const allowed = currentRole !== "profile_manager" && activeModule.table === "broadcast_events" && !!activeId;
  panel.hidden = !allowed;
  if (!allowed) {
    const output = $("#mux-stream-output");
    if (output) output.replaceChildren();
    const status = $("#mux-stream-status");
    if (status) status.textContent = "";
  }
}

async function createMuxBroadcastStream(channelType) {
  if (!activeId || activeModule.table !== "broadcast_events" || currentRole === "profile_manager") {
    say("Select a saved broadcast event as an authorised administrator first.");
    return;
  }
  const button = channelType === "audio" ? $("#create-mux-audio") : $("#create-mux-video");
  const status = $("#mux-stream-status");
  const output = $("#mux-stream-output");
  button.disabled = true;
  status.textContent = "Requesting a secure Mux test stream…";
  output.replaceChildren();
  try {
    const { data, error } = await client.functions.invoke("mux-create-broadcast-stream", {
      body: { event_id: activeId, channel_type: channelType }
    });
    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || "Mux stream creation failed.");
    const wrap = document.createElement("div");
    wrap.className = "mux-stream-result";
    const heading = document.createElement("strong");
    heading.textContent = channelType === "audio" ? "On-Air audio stream created" : "Live video stream created";
    const warning = document.createElement("p");
    warning.textContent = "Copy the stream key now. It is not saved in the database and cannot be retrieved from this screen after you leave.";
    const ingestLabel = document.createElement("label");
    ingestLabel.textContent = "RTMPS server";
    const ingest = document.createElement("input");
    ingest.readOnly = true;
    ingest.value = data.ingest_url;
    const keyLabel = document.createElement("label");
    keyLabel.textContent = "Private stream key";
    const key = document.createElement("input");
    key.readOnly = true;
    key.type = "text";
    key.autocomplete = "off";
    key.spellcheck = false;
    key.value = data.stream_key;
    const playback = document.createElement("p");
    playback.textContent = "Public playback URL saved to the event: " + data.playback_url;
    const copyServer = document.createElement("button");
    copyServer.type = "button";
    copyServer.textContent = "Copy RTMPS server";
    copyServer.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(ingest.value); copyServer.textContent = "Copied"; }
      catch { ingest.select(); document.execCommand("copy"); copyServer.textContent = "Copy attempted"; }
    });
    const copyKey = document.createElement("button");
    copyKey.type = "button";
    copyKey.textContent = "Copy stream key";
    copyKey.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(key.value); copyKey.textContent = "Copied"; }
      catch { key.select(); document.execCommand("copy"); copyKey.textContent = "Copy attempted"; }
    });
    wrap.append(heading, warning, ingestLabel, ingest, copyServer, keyLabel, key, copyKey, playback);
    output.append(wrap);
    status.textContent = "Mux Development test stream created successfully. The public playback URL has been saved to Supabase.";
  } catch (error) {
    let message = error?.message || "Could not create the Mux stream.";
    // Supabase FunctionsHttpError keeps the function's JSON response in error.context.
    // Surface the provider's safe diagnostic without exposing credentials or stream keys.
    if (error?.context && typeof error.context.json === "function") {
      const detail = await error.context.json().catch(() => null);
      if (detail?.provider_message) {
        message = "Mux API (" + (detail.provider_status || "error") + "): " + detail.provider_message;
      } else if (detail?.error) {
        message = detail.error;
      }
    }
    status.textContent = message;
  } finally {
    button.disabled = false;
  }
}

function renderFields(record = {}) {
  const target = $("#record-fields");
  target.innerHTML = activeModule.fields.filter(([name]) => !(currentRole === "profile_manager" && name === "status")).map(([name,label,type,required,options]) => {
    const value = record[name] ?? (name === "status" ? "draft" : name === "published" ? "false" : "");
    const req = required ? " required" : "";
    if (type === "textarea") return '<label>' + esc(label) + '<textarea name="' + name + '" rows="5"' + req + '>' + esc(value) + '</textarea></label>';
    if (type === "select") return '<label>' + esc(label) + '<select name="' + name + '"' + req + '>' + options.map(option => '<option value="' + option + '"' + (String(value) === option ? " selected" : "") + '>' + esc(option) + '</option>').join("") + '</select></label>';
    const inputType = type === "datetime-local" && value ? "datetime-local" : type;
    const formatted = type === "datetime-local" && value ? new Date(value).toISOString().slice(0,16) : value;
    return '<label>' + esc(label) + '<input name="' + name + '" type="' + inputType + '" value="' + esc(formatted) + '"' + req + '></label>';
  }).join("");
}

function clearEditor() {
  $("#record-form").reset();
  renderFields();
  $("#form-heading").textContent = "Select or create a record";
  $("#record-id-label").textContent = "";
  $("#delete-record").hidden = true;
  say("");
}

async function loadList() {
  if (!client || $("#cms-panel").hidden) return;
  const box = $("#admin-record-list");
  box.innerHTML = "<p>Loading…</p>";
  const { data, error } = await client.from(activeModule.table).select("*").order(activeModule.order, { ascending: false }).limit(100);
  if (error) { box.innerHTML = "<p>Records could not be loaded. Check administrator access.</p>"; say(error.message); return; }
  const query = ($("#admin-search").value || "").toLowerCase();
  const rows = (data || []).filter(row => JSON.stringify(row).toLowerCase().includes(query));
  if (!rows.length) { box.innerHTML = "<p>No records in this module yet.</p>"; return; }
  box.innerHTML = rows.map(row => '<button type="button" class="admin-record ' + (row.id === activeId ? "active" : "") + '" data-id="' + esc(row.id) + '"><strong>' + esc(row.title || row.section_type || "Untitled") + '</strong><small>' + esc(row.status || (row.published ? "published" : "draft")) + '</small></button>').join("");
  box.querySelectorAll("[data-id]").forEach(button => button.addEventListener("click", () => loadRecord(button.dataset.id)));
}

async function loadRecord(id) {
  const { data, error } = await client.from(activeModule.table).select("*").eq(activeModule.id, id).maybeSingle();
  if (error || !data) { say(error?.message || "Record not found."); return; }
  if (currentRole === "profile_manager" && data.status !== "draft") { say("Published and archived records are read-only for Profile Managers. Ask an Administrator to return the record to Draft before editing."); return; }
  activeId = id;
  updateMuxBroadcastControls();
  renderFields(data);
  $("#form-heading").textContent = "Edit " + activeModule.label;
  $("#record-id-label").textContent = id;
  $("#delete-record").hidden = false;
  await loadList();
}

async function saveRecord(event) {
  event.preventDefault();
  const button = $("#save-record");
  button.disabled = true;
  say("Saving…");
  try {
    const form = new FormData(event.currentTarget);
    const payload = {};
    for (const [name] of activeModule.fields) {
      let value = form.get(name);
      if (typeof value === "string") value = value.trim();
      if (["display_order","duration_seconds"].includes(name)) value = Number(value || 0);
      if (["published","featured","allow_download","is_published","enable_on_air","enable_live_video"].includes(name)) value = value === "true";
      if (name.endsWith("_at") && value) value = new Date(value).toISOString();
      if (value !== "" && value !== null) payload[name] = value;
    }
    if (["news","profile_records","campaign_songs"].includes(activeModule.table) && payload.status === "published" && !payload.published_at) payload.published_at = new Date().toISOString();
    const result = activeId
      ? await client.from(activeModule.table).update(payload).eq(activeModule.id, activeId).select(activeModule.id).single()
      : await client.from(activeModule.table).insert(payload).select(activeModule.id).single();
    if (result.error) throw result.error;
    activeId = result.data.id;
    updateMuxBroadcastControls();
    say("Saved successfully. Check the public page after publishing.");
    await loadList();
    $("#record-id-label").textContent = activeId;
    $("#delete-record").hidden = false;
  } catch (error) {
    say(error.message || "Save failed.");
  } finally {
    button.disabled = false;
  }
}

async function deleteRecord() {
  if (!activeId || !window.confirm("Permanently delete this record?")) return;
  const { error } = await client.from(activeModule.table).delete().eq(activeModule.id, activeId);
  if (error) { say(error.message); return; }
  activeId = null; clearEditor(); updateMuxBroadcastControls(); say("Record deleted."); await loadList();
}


async function loadProfileManagers() {
  const box = $("#profile-manager-list");
  if (!box || currentRole === "profile_manager") return;
  const { data, error } = await client.from("profile_managers").select("user_id,display_name,email,created_at").order("created_at", {ascending:false});
  if (error) { box.textContent = "Could not load Profile Managers: " + error.message; return; }
  if (!data?.length) { box.innerHTML = "<p>No Profile Managers assigned yet.</p>"; return; }
  box.innerHTML = data.map(row => '<div class="admin-record"><strong>' + esc(row.display_name) + '</strong><small>' + esc(row.email) + '<br>' + esc(row.user_id) + '</small><button type="button" class="admin-delete" data-manager-remove="' + esc(row.user_id) + '">Revoke access</button></div>').join("");
  box.querySelectorAll("[data-manager-remove]").forEach(button => button.addEventListener("click", async () => {
    if (!window.confirm("Revoke this user's Profile Manager access?")) return;
    const { error: removeError } = await client.from("profile_managers").delete().eq("user_id", button.dataset.managerRemove);
    $("#profile-manager-status").textContent = removeError ? removeError.message : "Profile Manager access revoked.";
    if (!removeError) await loadProfileManagers();
  }));
}

async function assignProfileManager(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = $("#assign-profile-manager");
  const status = $("#profile-manager-status");
  button.disabled = true;
  status.textContent = "Assigning access…";
  try {
    const values = new FormData(form);
    const payload = {
      user_id: String(values.get("user_id") || "").trim(),
      display_name: String(values.get("display_name") || "").trim(),
      email: String(values.get("email") || "").trim().toLowerCase()
    };
    const { error } = await client.from("profile_managers").insert(payload);
    if (error) throw error;
    status.textContent = "Profile Manager access assigned. The user can now sign in with the existing Auth account.";
    form.reset();
    await loadProfileManagers();
  } catch (error) {
    status.textContent = error.message || "Could not assign Profile Manager access.";
  } finally {
    button.disabled = false;
  }
}


async function loadPlaylistComposer() {
  const panel=$("#playlist-track-manager");
  if(!panel||!client||currentRole==="profile_manager")return;
  const [{data:playlists,error:pError},{data:songs,error:sError}]=await Promise.all([
    client.from("campaign_playlists").select("id,title").order("title"),
    client.from("campaign_songs").select("id,title,artist,status").order("title")
  ]);
  if(pError||sError){$("#playlist-track-status").textContent=(pError||sError).message;return}
  const select=$("#playlist-select"),previous=select.value;
  select.innerHTML='<option value="">Select a playlist</option>'+(playlists||[]).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join("");
  if(playlists?.some(p=>p.id===previous))select.value=previous;
  panel.dataset.songs=JSON.stringify(songs||[]);
  if(!playlists?.length)$("#playlist-song-options").innerHTML='<div class="playlist-empty">No playlists yet. Create one using the Campaign Playlists module, then return here to add its tracks.</div>';
  else await loadPlaylistSongOptions();
}
async function loadPlaylistSongOptions(){
  const box=$("#playlist-song-options"),playlistId=$("#playlist-select")?.value;
  if(!box)return;
  const songs=JSON.parse($("#playlist-track-manager").dataset.songs||"[]");
  if(!playlistId){box.innerHTML='<div class="playlist-empty">Choose a playlist above to view and arrange its songs.</div>';$("#playlist-song-count").textContent="0 tracks selected";return}
  const {data:links,error}=await client.from("campaign_playlist_songs").select("song_id,display_order").eq("playlist_id",playlistId).order("display_order");
  if(error){box.textContent=error.message;return}
  const order=(links||[]).map(x=>x.song_id),byId=new Map(songs.map(s=>[s.id,s]));
  const selected=order.map(id=>byId.get(id)).filter(Boolean),remaining=songs.filter(s=>!order.includes(s.id));
  const render=(s,isSelected,index)=>'<div class="playlist-track-row '+(isSelected?"is-selected":"")+'" data-track="'+esc(s.id)+'"><label class="playlist-track-check"><input type="checkbox" value="'+esc(s.id)+'" '+(isSelected?"checked":"")+'><span><strong>'+esc(s.title)+'</strong><small>'+esc(s.artist||"Artist not specified")+' · '+esc(s.status||"draft")+'</small></span></label>'+(isSelected?'<div class="track-order-controls"><span>'+(index+1)+'</span><button type="button" data-move="-1" aria-label="Move '+esc(s.title)+' up" '+(index===0?"disabled":"")+'>↑</button><button type="button" data-move="1" aria-label="Move '+esc(s.title)+' down" '+(index===selected.length-1?"disabled":"")+'>↓</button></div>':'<span class="track-add-hint">Available to add</span>')+'</div>';
  box.innerHTML=(selected.map((s,i)=>render(s,true,i)).join("")||"")+(remaining.map(s=>render(s,false,-1)).join("")||"");
  $("#playlist-song-count").textContent=selected.length+" track"+(selected.length===1?"":"s")+" selected";
  box.querySelectorAll('input[type="checkbox"]').forEach(input=>input.addEventListener("change",async()=>{
    const chosen=Array.from(box.querySelectorAll('input[type="checkbox"]:checked')).map(x=>x.value);
    const currentOrder=Array.from(box.querySelectorAll(".playlist-track-row.is-selected")).map(x=>x.dataset.track);
    const nextOrder=currentOrder.filter(id=>chosen.includes(id));
    chosen.forEach(id=>{if(!nextOrder.includes(id))nextOrder.push(id)});
    await renderPlaylistSelection(nextOrder);
  }));
  box.querySelectorAll("[data-move]").forEach(button=>button.addEventListener("click",async()=>{
    const rows=Array.from(box.querySelectorAll(".playlist-track-row.is-selected")),ids=rows.map(x=>x.dataset.track),row=button.closest(".playlist-track-row"),from=ids.indexOf(row.dataset.track),to=from+Number(button.dataset.move);
    if(to<0||to>=ids.length)return;
    [ids[from],ids[to]]=[ids[to],ids[from]];
    await renderPlaylistSelection(ids);
  }));
}
async function renderPlaylistSelection(ids){
  const box=$("#playlist-song-options"),songs=JSON.parse($("#playlist-track-manager").dataset.songs||"[]"),byId=new Map(songs.map(s=>[s.id,s]));
  const ordered=ids.map(id=>byId.get(id)).filter(Boolean),remaining=songs.filter(s=>!ids.includes(s.id));
  const render=(s,isSelected,index)=>'<div class="playlist-track-row '+(isSelected?"is-selected":"")+'" data-track="'+esc(s.id)+'"><label class="playlist-track-check"><input type="checkbox" value="'+esc(s.id)+'" '+(isSelected?"checked":"")+'><span><strong>'+esc(s.title)+'</strong><small>'+esc(s.artist||"Artist not specified")+' · '+esc(s.status||"draft")+'</small></span></label>'+(isSelected?'<div class="track-order-controls"><span>'+(index+1)+'</span><button type="button" data-move="-1" aria-label="Move track up" '+(index===0?"disabled":"")+'>↑</button><button type="button" data-move="1" aria-label="Move track down" '+(index===ordered.length-1?"disabled":"")+'>↓</button></div>':'<span class="track-add-hint">Available to add</span>')+'</div>';
  box.innerHTML=ordered.map((s,i)=>render(s,true,i)).join("")+remaining.map(s=>render(s,false,-1)).join("");
  $("#playlist-song-count").textContent=ordered.length+" track"+(ordered.length===1?"":"s")+" selected";
  box.querySelectorAll('input[type="checkbox"]').forEach(input=>input.addEventListener("change",()=>{const current=Array.from(box.querySelectorAll(".playlist-track-row.is-selected")).map(x=>x.dataset.track);const next=current.filter(id=>id!==input.value);if(input.checked)next.push(input.value);renderPlaylistSelection(next)}));
  box.querySelectorAll("[data-move]").forEach(button=>button.addEventListener("click",()=>{const current=Array.from(box.querySelectorAll(".playlist-track-row.is-selected")).map(x=>x.dataset.track),row=button.closest(".playlist-track-row"),from=current.indexOf(row.dataset.track),to=from+Number(button.dataset.move);if(to<0||to>=current.length)return;[current[from],current[to]]=[current[to],current[from]];renderPlaylistSelection(current)}));
}
async function savePlaylistTracks(){
  const playlistId=$("#playlist-select").value,status=$("#playlist-track-status"),button=$("#save-playlist-tracks");
  if(!playlistId){status.textContent="Choose a playlist before saving.";return}
  const selected=Array.from($("#playlist-song-options").querySelectorAll(".playlist-track-row.is-selected")).map(x=>x.dataset.track);
  button.disabled=true;status.textContent="Saving the selected track order…";
  try{
    const {error:delError}=await client.from("campaign_playlist_songs").delete().eq("playlist_id",playlistId);
    if(delError)throw delError;
    if(selected.length){const {error}=await client.from("campaign_playlist_songs").insert(selected.map((song_id,i)=>({playlist_id:playlistId,song_id,display_order:i+1})));if(error)throw error}
    status.textContent="Saved successfully · "+selected.length+" track(s) in playback order.";
  }catch(error){status.textContent=error.message||"Could not save playlist order."}
  finally{button.disabled=false}
}

async function loadSiteAssets() {
  const box = $("#site-assets-list");
  if (!box || !client || $("#cms-panel").hidden) return;
  const { data, error } = await client.storage.from("site-assets").list("campaign", { limit: 100, sortBy: { column: "name", order: "asc" } });
  if (error) { box.textContent = "Storage listing unavailable: " + error.message; return; }
  const files = (data || []).filter(item => item.name && !item.id?.endsWith("/"));
  if (!files.length) { box.innerHTML = "<p>No permanent site assets uploaded yet.</p>"; return; }
  box.innerHTML = files.map(item => {
    const path = "campaign/" + item.name;
    const { data: urlData } = client.storage.from("site-assets").getPublicUrl(path);
    return '<div class="admin-record"><strong>' + esc(path) + '</strong><small><a href="' + esc(urlData.publicUrl) + '" target="_blank" rel="noopener">Open asset</a></small><button type="button" class="admin-delete" data-asset-delete="' + esc(path) + '">Delete</button></div>';
  }).join("");
  box.querySelectorAll("[data-asset-delete]").forEach(button => button.addEventListener("click", async () => {
    if (!window.confirm("Permanently delete this Supabase Storage asset?")) return;
    const { error: removeError } = await client.storage.from("site-assets").remove([button.dataset.assetDelete]);
    if (removeError) { $("#site-assets-status").textContent = removeError.message; return; }
    $("#site-assets-status").textContent = "Asset deleted from Supabase Storage.";
    await loadSiteAssets();
  }));
}

async function uploadSiteAssets() {
  const input = $("#site-assets-files");
  const status = $("#site-assets-status");
  const button = $("#upload-site-assets");
  if (!input?.files?.length) { status.textContent = "Choose one or more image files first."; return; }
  const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]);
  button.disabled = true;
  const completed = [];
  try {
    for (const file of Array.from(input.files)) {
      if (!allowed.has(file.type)) throw new Error("Unsupported file type: " + file.name);
      if (file.size > 10 * 1024 * 1024) throw new Error(file.name + " exceeds the 10 MB limit.");
      const safeName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
      const path = "campaign/" + safeName;
      const { error } = await client.storage.from("site-assets").upload(path, file, {
        cacheControl: "3600", contentType: file.type, upsert: true
      });
      if (error) throw error;
      const { data } = client.storage.from("site-assets").getPublicUrl(path);
      completed.push({ name: safeName, url: data.publicUrl });
    }
    status.textContent = completed.length + " asset(s) uploaded to Supabase Storage. Copy the URLs below when updating the public image references.";
    input.value = "";
    await loadSiteAssets();
  } catch (error) {
    status.textContent = error.message || "Upload failed.";
  } finally {
    button.disabled = false;
  }
}

$("#upload-site-assets")?.addEventListener("click", uploadSiteAssets);


async function uploadGalleryMedia(){
  const input=$("#gallery-media-file"),status=$("#gallery-media-status"),button=$("#upload-gallery-media"),file=input?.files?.[0];
  if(!file){status.textContent="Choose a photo or video first.";return}
  const image=file.type.startsWith("image/"),video=file.type.startsWith("video/");
  const allowedImages=new Set(["image/jpeg","image/png","image/webp"]);
  const allowedVideos=new Set(["video/mp4","video/webm","video/quicktime"]);
  if(!(image&&allowedImages.has(file.type))&&!(video&&allowedVideos.has(file.type))){status.textContent="Supported formats: JPG, PNG, WebP, MP4, WebM and MOV.";return}
  const max=image?10*1024*1024:50*1024*1024;
  if(file.size>max){status.textContent="This file exceeds the "+(image?"10 MB photo":"50 MB video")+" limit.";return}
  button.disabled=true;button.textContent="Uploading…";status.textContent="Uploading media to Supabase Storage…";
  try{
    const safe=file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").replace(/^-+|-+$/g,"");
    const path=(video?"videos/":"images/")+Date.now()+"-"+safe;
    const {error}=await client.storage.from("gallery-media").upload(path,file,{cacheControl:"3600",contentType:file.type,upsert:false});
    if(error)throw error;
    const typeField=document.querySelector('#record-fields [name="media_type"]');
    const pathField=document.querySelector('#record-fields [name="storage_path"]');
    if(typeField){typeField.value=video?"video":"image";typeField.dispatchEvent(new Event("change",{bubbles:true}));}
    if(pathField){pathField.value=path;pathField.dispatchEvent(new Event("input",{bubbles:true}));}
    status.textContent="Upload confirmed in Supabase Storage. "+(pathField?"The media type and storage path have been added to the open Gallery record. Save the record to publish it.":"Open Gallery Media, create a record and paste this path into Media storage path: "+path);
    input.value="";
  }catch(error){status.textContent=error.message||"Media upload failed."}
  finally{button.disabled=false;button.textContent="Upload photo or video"}
}
$("#upload-gallery-media")?.addEventListener("click",uploadGalleryMedia);

async function uploadCampaignAsset(kind){
  const audio=kind==="audio",input=audio?$("#campaign-audio-file"):$("#campaign-artwork-file"),status=$("#campaign-audio-status"),button=audio?$("#upload-campaign-audio"):$("#upload-campaign-artwork"),file=input?.files?.[0];
  if(!file){status.textContent=audio?"Choose an audio recording first.":"Choose cover artwork first.";return}
  const allowed=audio?new Set(["audio/mpeg","audio/mp4","audio/aac","audio/ogg","audio/wav","audio/x-wav","audio/flac","audio/webm"]):new Set(["image/jpeg","image/png","image/webp"]),max=audio?50*1024*1024:8*1024*1024;
  if(!allowed.has(file.type)){status.textContent="This file format is not supported. Choose an approved audio or image format.";return}
  if(file.size>max){status.textContent="The selected file exceeds the "+(audio?"50 MB":"8 MB")+" upload limit.";return}
  button.disabled=true;button.textContent="Uploading…";status.textContent="Uploading securely to Supabase Storage…";
  try{
    const safe=file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").replace(/^-+|-+$/g,""),path=(audio?"songs/":"artwork/")+Date.now()+"-"+safe;
    const {error}=await client.storage.from("campaign-audio").upload(path,file,{cacheControl:"3600",contentType:file.type,upsert:false});
    if(error)throw error;
    const field=audio?"audio_path":"artwork_path",target=document.querySelector('#record-fields [name="'+field+'"]');
    if(target){target.value=path;target.dispatchEvent(new Event("input",{bubbles:true}));status.textContent="Upload complete. The "+(audio?"audio":"artwork")+" path has been inserted into the open Campaign Song record. Save that record to keep the link."}
    else status.textContent="Upload complete. Storage path: "+path+". Open Campaign Songs, create or select the matching song, then paste this path into its "+(audio?"Audio storage path":"Cover artwork storage path")+" field.";
    const result=document.createElement("div");result.className="studio-upload-result";result.innerHTML='<span>UPLOAD COMPLETE</span><code></code><button type="button" class="studio-copy-path">Copy path</button>';
    result.querySelector("code").textContent=path;result.querySelector("button").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(path);status.textContent="Storage path copied to clipboard."}catch{status.textContent="Select and copy the storage path shown above."}});
    status.appendChild(result);input.value="";
  }catch(error){status.textContent=error.message||"Upload failed."}
  finally{button.disabled=false;button.textContent=audio?"Upload recording":"Upload artwork"}
}
$("#upload-campaign-audio")?.addEventListener("click", () => uploadCampaignAsset("audio"));
$("#upload-campaign-artwork")?.addEventListener("click", () => uploadCampaignAsset("artwork"));


async function loadQuoteModerationQueue() {
  const box=$("#quote-moderation-list"),panel=$("#quote-moderation-panel");
  if(!box||!panel||panel.hidden||!client||currentRole==="profile_manager")return;
  box.textContent="Loading held comments…";
  const {data,error}=await client.from("quote_comments").select("id,quote_key,display_name,comment_text,moderation_reason,created_at").eq("moderation_status","held").order("created_at",{ascending:true}).limit(100);
  if(error){box.textContent="Could not load held comments: "+error.message;return}
  if(!data?.length){box.innerHTML="<p>No comments are awaiting review.</p>";return}
  box.replaceChildren();
  data.forEach(row=>{
    const card=document.createElement("article");card.className="admin-record quote-moderation-record";
    const title=document.createElement("strong");title.textContent=row.display_name+" · "+(row.quote_key==="challenge-your-challenge"?"Resilience quote":"Poverty quote");
    const comment=document.createElement("p");comment.textContent=row.comment_text;
    const reason=document.createElement("small");reason.textContent="Flag: "+(row.moderation_reason||"Potentially abusive language")+" · "+new Date(row.created_at).toLocaleString("en-GB");
    const approve=document.createElement("button");approve.type="button";approve.className="btn btn-primary";approve.textContent="Approve and publish";
    const remove=document.createElement("button");remove.type="button";remove.className="admin-delete";remove.textContent="Remove comment";
    approve.addEventListener("click",async()=>{approve.disabled=true;const {error:updateError}=await client.from("quote_comments").update({moderation_status:"approved",moderation_reason:null,updated_at:new Date().toISOString()}).eq("id",row.id).eq("moderation_status","held");if(updateError){$("#quote-moderation-status").textContent=updateError.message;approve.disabled=false;return}$("#quote-moderation-status").textContent="Comment approved and published.";await loadQuoteModerationQueue()});
    remove.addEventListener("click",async()=>{if(!window.confirm("Permanently remove this held comment?"))return;remove.disabled=true;const {error:deleteError}=await client.from("quote_comments").delete().eq("id",row.id).eq("moderation_status","held");if(deleteError){$("#quote-moderation-status").textContent=deleteError.message;remove.disabled=false;return}$("#quote-moderation-status").textContent="Held comment removed.";await loadQuoteModerationQueue()});
    const actions=document.createElement("div");actions.className="quote-moderation-actions";actions.append(approve,remove);card.append(title,comment,reason,actions);box.append(card);
  });
}
$("#refresh-quote-moderation")?.addEventListener("click",loadQuoteModerationQueue);


// Crowdfunding Manager: all operational records are read from and written to Supabase.
const cfMoney=(minor,currency)=>new Intl.NumberFormat("en-NG",{style:"currency",currency,maximumFractionDigits:2}).format(Number(minor||0)/100);
const cfMinor=value=>Math.round(Number(value||0)*100);
const cfStatus=(message)=>{const node=$("#crowdfunding-admin-status");if(node)node.textContent=message};
const cfSafe=(tag,text)=>{const node=document.createElement(tag);node.textContent=text??"";return node};
async function loadCrowdfundingManager(){
 const panel=$("#crowdfunding-admin-panel");
 if(!panel||panel.hidden||!client||currentRole==="profile_manager")return;
 cfStatus("Loading campaign finance records from Supabase…");
 const [settingsQ,catsQ,contribQ,donorsQ,allocQ,expenseQ,providersQ]=await Promise.all([
  client.from("crowdfunding_settings").select("*").eq("id",true).maybeSingle(),
  client.from("crowdfunding_categories").select("*").order("display_order"),
  client.from("crowdfunding_contributions").select("*").order("created_at",{ascending:false}).limit(500),
  client.from("crowdfunding_donors").select("id,full_name,email,country_code,identity_review_status").limit(1000),
  client.from("crowdfunding_allocations").select("*").order("created_at",{ascending:false}).limit(200),
  client.from("crowdfunding_expenses").select("*").order("created_at",{ascending:false}).limit(200),
  client.from("crowdfunding_payment_providers").select("*").order("provider_name")
 ]);
 const failed=[settingsQ,catsQ,contribQ,donorsQ,allocQ,expenseQ,providersQ].find(x=>x.error);
 if(failed){cfStatus("Could not load the crowdfunding workspace: "+failed.error.message);return}
 const settings=settingsQ.data||{},cats=catsQ.data||[],contrib=contribQ.data||[],donors=donorsQ.data||[],alloc=allocQ.data||[],expenses=expenseQ.data||[],providers=providersQ.data||[];
 const catMap=new Map(cats.map(x=>[x.id,x.title])),donorMap=new Map(donors.map(x=>[x.id,x]));
 const sum=(rows,filter)=>rows.filter(filter).reduce((n,x)=>n+Number(x.amount_minor||0),0);
 const raised=contrib.filter(x=>x.status==="received"),allocated=alloc,paid=expenses.filter(x=>x.status==="paid");
 const currencies=[...new Set([...raised,...allocated,...paid].map(x=>x.currency))];
 const stats=$("#crowdfunding-admin-stats");stats.replaceChildren();
 [["Verified contributions",raised],["Fund allocations",allocated],["Paid expenditure",paid]].forEach(([label,rows])=>{
  const card=document.createElement("article");card.append(cfSafe("small",label));
  const strong=cfSafe("strong",currencies.length?currencies.map(cur=>cfMoney(sum(rows,x=>x.currency===cur),cur)).join(" · "):"No verified records");
  card.append(strong);stats.append(card);
 });
 const catSelects=[...document.querySelectorAll("#crowdfunding-allocation-form select[name=category_id],#crowdfunding-expense-form select[name=category_id]")];
 catSelects.forEach(select=>{const old=select.value;select.replaceChildren(new Option("Select funding item",""));cats.filter(c=>c.is_active).forEach(c=>select.add(new Option(c.title,c.id)));if(cats.some(c=>c.id===old))select.value=old});
 const catList=$("#crowdfunding-category-list");catList.replaceChildren();
 cats.forEach(cat=>{
  const row=document.createElement("div");row.className="admin-record";
  const label=document.createElement("div");label.append(cfSafe("strong",cat.title),cfSafe("small",(cat.is_active?"Active":"Hidden")+(cat.is_general_fund?" · General fund":"")+" · "+cat.currency));
  const edit=document.createElement("button");edit.type="button";edit.className="btn btn-light";edit.textContent="Edit";
  edit.addEventListener("click",()=>{const f=$("#crowdfunding-category-form");f.elements.id.value=cat.id;f.elements.title.value=cat.title;f.elements.description.value=cat.description||"";f.elements.currency.value=cat.currency;f.elements.target.value=cat.target_amount_minor==null?"":Number(cat.target_amount_minor)/100;f.elements.display_order.value=cat.display_order;f.elements.is_active.checked=cat.is_active;f.scrollIntoView({behavior:"smooth",block:"center"})});
  row.append(label,edit);catList.append(row);
 });
 const cf=$("#crowdfunding-category-form");
 const f=cf.elements;
 f.beneficiary_name;
 if($("#crowdfunding-settings-form")){
  const sf=$("#crowdfunding-settings-form").elements;
  sf.beneficiary_name.value=settings.beneficiary_name||"";
  sf.campaign_name.value=settings.campaign_name||"";
  sf.compliance_review_status.value=settings.compliance_review_status||"pending";
  sf.receiving_account_verified.checked=!!settings.receiving_account_verified;
  sf.collections_enabled.checked=!!settings.collections_enabled;
  sf.international_enabled.checked=!!settings.international_enabled;
  sf.public_anonymous_display_enabled.checked=settings.public_anonymous_display_enabled!==false;
 }
 const tbody=$("#crowdfunding-contribution-rows");tbody.replaceChildren();
 if(!contrib.length)tbody.append(Object.assign(document.createElement("tr"),{innerHTML:"<td colspan='8'>No contribution records have been received.</td>"}));
 contrib.forEach(item=>{
  const donor=donorMap.get(item.donor_id)||{};
  const row=document.createElement("tr");
  [new Date(item.created_at).toLocaleString("en-GB"),donor.full_name||"Identity unavailable",donor.email||"—",donor.country_code||"—",catMap.get(item.category_id)||"General / unassigned",cfMoney(item.amount_minor,item.currency),item.status,item.public_anonymous?"Anonymous":(item.public_display_name||"Named")].forEach(value=>row.append(cfSafe("td",value)));
  tbody.append(row);
 });
 const renderRegister=(selector,rows,kind)=>{
  const box=$(selector);box.replaceChildren();
  if(!rows.length){box.append(cfSafe("p","No "+kind+" records yet."));return}
  rows.forEach(item=>{
   const row=document.createElement("div");row.className="admin-record";
   const detail=document.createElement("div");
   detail.append(cfSafe("strong",catMap.get(item.category_id)||"Funding item"),cfSafe("small",cfMoney(item.amount_minor,item.currency)+" · "+(item.status||"recorded")+" · "+new Date(item.created_at).toLocaleDateString("en-GB")));
   if(item.description)detail.append(cfSafe("small",item.description));
   if(item.allocation_note)detail.append(cfSafe("small",item.allocation_note));
   row.append(detail);
   if(kind==="expenditure"&&item.status!=="paid"&&item.status!=="rejected"){
    const action=document.createElement("button");action.type="button";action.className="btn btn-light";
    action.textContent=item.status==="submitted"?"Approve expense":"Mark as paid";
    action.addEventListener("click",async()=>{
     const next=item.status==="submitted"?"approved":"paid";
     const patch={status:next,approved_by:currentUser.id};
     if(next==="paid")patch.paid_at=new Date().toISOString();
     const {error}=await client.from("crowdfunding_expenses").update(patch).eq("id",item.id);
     cfStatus(error?error.message:(next==="paid"?"Expense marked as paid.":"Expense approved. It is not counted as spent until marked paid."));
     if(!error)loadCrowdfundingManager();
    });row.append(action);
   }
   box.append(row);
  });
 };
 renderRegister("#crowdfunding-allocation-list",alloc,"allocation");
 renderRegister("#crowdfunding-expense-list",expenses,"expenditure");
 const providerBox=$("#crowdfunding-provider-list");providerBox.replaceChildren();
 if(!providers.length)providerBox.append(cfSafe("p","No payment providers have been registered or approved."));
 providers.forEach(provider=>{
  const row=document.createElement("div");row.className="admin-record";
  const info=document.createElement("div");info.append(cfSafe("strong",provider.provider_name),cfSafe("small",provider.coverage+" · "+provider.currencies.join(", ")+" · "+provider.approval_status+" · "+(provider.enabled?"Enabled":"Disabled")));
  row.append(info);
  ["approved","rejected"].forEach(status=>{
   const btn=document.createElement("button");btn.type="button";btn.className="btn btn-light";btn.textContent=status==="approved"?"Approve":"Reject";
   btn.addEventListener("click",async()=>{
    const {error}=await client.from("crowdfunding_payment_providers").update({approval_status:status,enabled:false,reviewed_by:currentUser.id,reviewed_at:new Date().toISOString()}).eq("id",provider.id);
    cfStatus(error?error.message:"Provider review updated. Provider remains disabled until explicitly enabled.");if(!error)loadCrowdfundingManager();
   });row.append(btn);
  });
  if(provider.approval_status==="approved"){
   const toggle=document.createElement("button");toggle.type="button";toggle.className="btn btn-light";toggle.textContent=provider.enabled?"Disable":"Enable";
   toggle.addEventListener("click",async()=>{
    const {error}=await client.from("crowdfunding_payment_providers").update({enabled:!provider.enabled,reviewed_by:currentUser.id,reviewed_at:new Date().toISOString()}).eq("id",provider.id);
    cfStatus(error?error.message:"Provider availability updated.");if(!error)loadCrowdfundingManager();
   });row.append(toggle);
  }
  providerBox.append(row);
 });
 cfStatus("Campaign finance records loaded. Verified payments are distinguished from pending contributions.");
}
function initCrowdfundingManager(){
 $("#crowdfunding-refresh")?.addEventListener("click",loadCrowdfundingManager);
 $("#crowdfunding-category-clear")?.addEventListener("click",()=>$("#crowdfunding-category-form").reset());
 $("#crowdfunding-category-form")?.addEventListener("submit",async event=>{
  event.preventDefault();const f=event.currentTarget.elements;
  const title=f.title.value.trim(),slug=title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const payload={title,slug,description:f.description.value.trim()||null,currency:f.currency.value,target_amount_minor:f.target.value?cfMinor(f.target.value):null,display_order:Number(f.display_order.value||0),is_active:f.is_active.checked,created_by:currentUser.id};
  const id=f.id.value;
  const result=id?await client.from("crowdfunding_categories").update(payload).eq("id",id):await client.from("crowdfunding_categories").insert(payload);
  if(result.error){cfStatus(result.error.message);return}
  event.currentTarget.reset();f.display_order.value=10;f.is_active.checked=true;cfStatus("Funding item saved.");await loadCrowdfundingManager();
 });
 $("#crowdfunding-allocation-form")?.addEventListener("submit",async event=>{
  event.preventDefault();const f=event.currentTarget.elements;
  const {error}=await client.from("crowdfunding_allocations").insert({category_id:f.category_id.value,amount_minor:cfMinor(f.amount.value),currency:f.currency.value,allocation_date:f.allocation_date.value||new Date().toISOString().slice(0,10),allocation_note:f.allocation_note.value.trim(),approved_by:currentUser.id});
  if(error){cfStatus(error.message);return}event.currentTarget.reset();cfStatus("Allocation recorded in the audit trail.");await loadCrowdfundingManager();
 });
 $("#crowdfunding-expense-form")?.addEventListener("submit",async event=>{
  event.preventDefault();const f=event.currentTarget.elements;
  const {error}=await client.from("crowdfunding_expenses").insert({category_id:f.category_id.value,amount_minor:cfMinor(f.amount.value),currency:f.currency.value,description:f.description.value.trim(),payee_or_vendor:f.payee_or_vendor.value.trim()||null,expense_date:f.expense_date.value||null,receipt_storage_path:f.receipt_storage_path.value.trim()||null,entered_by:currentUser.id,status:"submitted"});
  if(error){cfStatus(error.message);return}event.currentTarget.reset();cfStatus("Expense submitted for approval. It will count as spent only when marked paid.");await loadCrowdfundingManager();
 });
 $("#crowdfunding-settings-form")?.addEventListener("submit",async event=>{
  event.preventDefault();const f=event.currentTarget.elements;
  const payload={campaign_name:f.campaign_name.value.trim(),beneficiary_name:f.beneficiary_name.value.trim(),compliance_review_status:f.compliance_review_status.value,receiving_account_verified:f.receiving_account_verified.checked,collections_enabled:f.collections_enabled.checked,international_enabled:f.international_enabled.checked,public_anonymous_display_enabled:f.public_anonymous_display_enabled.checked,updated_by:currentUser.id};
  if(payload.collections_enabled&&(!payload.receiving_account_verified||payload.compliance_review_status!=="approved")){cfStatus("Collections cannot be enabled until the receiving account is verified and compliance review is approved.");return}
  const {error}=await client.from("crowdfunding_settings").update(payload).eq("id",true);
  cfStatus(error?error.message:"Campaign settings saved. Public collections still depend on an approved payment provider.");if(!error)await loadCrowdfundingManager();
 });
}
initCrowdfundingManager();
initialise();
