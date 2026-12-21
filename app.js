const SUPABASE_URL = "https://rcazasbjjqbcymjtijyl.supabase.co";
const SUPABASE_KEY = "sb_publishable_Nyiho2cX9SJiJcpdJpk0Qw_mEiy-ptV";
const $ = (s) => document.querySelector(s);
let mode = "login";
let currentProfile = null;
let gpsPoint = null;

function message(text, error=false) {
  const el=$("#authMessage");
  if (!el) { alert(text); return; }
  el.textContent=text; el.classList.remove("hidden");
  el.style.background=error?"#fff0ed":"#e8f7f0";
  el.style.color=error?"#9c3025":"#075e54";
}
function setMode(next) {
  mode=next;
  $("#showLogin").classList.toggle("selected",mode==="login");
  $("#showSignup").classList.toggle("selected",mode==="signup");
  $("#nameWrap").classList.toggle("hidden",mode==="login");
  $("#phoneWrap").classList.toggle("hidden",mode==="login");
  $("#authSubmit").textContent=mode==="login"?"Log in":"Create account";
  $("#password").autocomplete=mode==="login"?"current-password":"new-password";
  $("#fullName").required=mode==="signup";
  $("#phone").required=mode==="signup";
  $("#username").required=mode==="signup";
  $("#username").required=mode==="signup";
  $("#email").required=true;
  $("#authMessage").classList.add("hidden");
}
$("#showLogin").addEventListener("click",()=>setMode("login"));
$("#showSignup").addEventListener("click",()=>{
  if ($("#accountRole").value==="admin") {
    message("Administrator accounts are created by the system owner. Choose Client or Provider to create a public account.",true);
    return;
  }
  setMode("signup");
});
$("#accountRole").addEventListener("change",()=>{
  if ($("#accountRole").value==="admin" && mode==="signup") setMode("login");
  $("#showSignup").disabled=$("#accountRole").value==="admin";
  $("#authMessage").classList.add("hidden");
});

let supabaseClient = null;
try {
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    throw new Error("The secure sign-in service did not load. Check your internet connection, refresh the page, and try again.");
  }
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
} catch (err) {
  message(err.message || "Unable to start the secure sign-in service.", true);
}

$("#authForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if (!supabaseClient) {
    message("The secure sign-in service is not available yet. Refresh the page while connected to the internet.",true);
    return;
  }
  const role=$("#accountRole").value;
  const email=$("#email").value.trim().toLowerCase();
  const password=$("#password").value;
  const button=$("#authSubmit");
  if (mode==="signup") {
    if (role==="admin") return message("Administrator accounts cannot be self-registered.",true);
    if ($("#fullName").value.trim().length<2) return message("Please enter your full name.",true);
    if ($("#phone").value.trim().length<7) return message("Please enter a valid phone number.",true);
    if ($("#username").value.trim().length<3) return message("Username must contain at least 3 characters.",true);
  }
  if (!email || !$("#email").checkValidity()) return message("Please enter a valid email address.",true);
  if (password.length<8) return message("Your password must contain at least 8 characters.",true);
  button.disabled=true;
  button.textContent=mode==="signup"?"Creating account…":"Logging in…";
  try {
    if(mode==="signup") {
      const username=$("#username").value.trim();
      const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{
        role, username, full_name:$("#fullName").value.trim(), phone:$("#phone").value.trim()
      }}});
      if(error) throw error;
      if(!data.session) {
        message("Your registration was submitted. Check your email for a confirmation link, then return here and log in.");
        setMode("login");
        return;
      }
      await loadProfile();
      message("Account created successfully.");
    } else {
      const {error}=await supabaseClient.auth.signInWithPassword({email,password});
      if(error) throw error;
      await loadProfile();
    }
  } catch(err) {
    message(err.message || "Unable to complete account access. Please try again.",true);
  } finally {
    button.disabled=false;
    button.textContent=mode==="login"?"Log in":"Create account";
  }
});
async function loadProfile() {
  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user) throw new Error("Your login session could not be verified. Please log in again.");
  const {data,error}=await supabaseClient.from("profiles").select("id,full_name,username,role,is_active").eq("id",user.id).single();
  if(error) throw error;
  if(data.role!==$("#accountRole").value) {
    await supabaseClient.auth.signOut();
    throw new Error("This account is registered as "+data.role+". Select the correct account type and log in again.");
  }
  currentProfile=data;
  showDashboard();
}

async function loadPendingProviders() {
  const list=$("#pendingProviders");
  const status=$("#providerReviewStatus");
  if(!list) return;
  list.innerHTML="<p class='empty'>Loading provider registrations…</p>";
  const {data:providers,error}=await supabaseClient.from("provider_profiles")
    .select("user_id,service_category,description,credential_verified,created_at")
    .eq("credential_verified",false).order("created_at",{ascending:true});
  if(error) { list.textContent="Unable to load providers: "+error.message; return; }
  if(!providers || !providers.length) {
    list.innerHTML="<p class='empty'>There are no provider credentials awaiting review.</p>";
    return;
  }
  const ids=providers.map(p=>p.user_id);
  const [profileResult,detailsResult]=await Promise.all([
    supabaseClient.from("profiles").select("id,full_name,phone,is_active").in("id",ids),
    supabaseClient.from("provider_private_details").select("user_id,qualification,licence_number,affiliated_facility,credential_file_path").in("user_id",ids)
  ]);
  if(profileResult.error || detailsResult.error) {
    list.textContent="Unable to load provider details: "+(profileResult.error||detailsResult.error).message;
    return;
  }
  const profiles=new Map((profileResult.data||[]).map(p=>[p.id,p]));
  const details=new Map((detailsResult.data||[]).map(p=>[p.user_id,p]));
  list.innerHTML="";
  for(const provider of providers) {
    const profile=profiles.get(provider.user_id)||{};
    const detail=details.get(provider.user_id)||{};
    const item=document.createElement("div"); item.className="record";
    const name=document.createElement("strong"); name.textContent=profile.full_name||"Provider account";
    const category=document.createElement("p"); category.textContent="Service: "+(provider.service_category||"Not specified");
    const qualification=document.createElement("p"); qualification.textContent="Qualification: "+(detail.qualification||"Not supplied");
    const licence=document.createElement("p"); licence.textContent="Licence / registration: "+(detail.licence_number||"Not supplied");
    const facility=document.createElement("p"); facility.textContent="Facility: "+(detail.affiliated_facility||"Not specified");
    const phone=document.createElement("p"); phone.textContent="Phone: "+(profile.phone||"Not supplied");
    item.append(name,category,qualification,licence,facility,phone);
    if(detail.credential_file_path) {
      const {data:signed,error:signedError}=await supabaseClient.storage.from("provider-credentials").createSignedUrl(detail.credential_file_path,120);
      if(!signedError && signed?.signedUrl) {
        const link=document.createElement("a"); link.href=signed.signedUrl; link.target="_blank"; link.rel="noopener noreferrer";
        link.textContent="View uploaded credential (expires in 2 minutes)";
        item.append(link);
      } else {
        const noFile=document.createElement("p"); noFile.className="hint"; noFile.textContent="Credential file could not be opened: "+(signedError?.message||"File unavailable.");
        item.append(noFile);
      }
    } else {
      const missing=document.createElement("p"); missing.className="hint"; missing.textContent="No credential document uploaded.";
      item.append(missing);
    }
    const approve=document.createElement("button"); approve.type="button"; approve.className="primary"; approve.textContent="Approve verified credentials"; approve.disabled=!detail.credential_file_path;
    approve.addEventListener("click",async()=>{
      if(!confirm("Confirm that you have checked this provider's professional credentials and wish to approve them?")) return;
      approve.disabled=true;
      const {error:reviewError}=await supabaseClient.rpc("admin_review_provider",{p_provider_id:provider.user_id,p_approve:true});
      if(reviewError) {
        status.textContent="Approval failed: "+reviewError.message;
        approve.disabled=false;
        return;
      }
      status.textContent="Credentials approved. The provider remains unavailable until payment and activation checks are completed.";
      await loadPendingProviders();
      await loadAdminOverview();
    });
    item.append(approve);
    list.append(item);
  }
}
$("#refreshProvidersBtn").addEventListener("click",loadPendingProviders);

async function loadAdminList() {
  const list=$("#adminList");
  list.innerHTML="<p class='empty'>Loading administrators…</p>";
  const {data,error}=await supabaseClient.rpc("admin_list_admins");
  if(error) { list.textContent="Unable to load administrators: "+error.message; return; }
  list.innerHTML="";
  if(!data || !data.length) { list.innerHTML="<p class='empty'>No administrator accounts found.</p>"; return; }
  data.forEach(admin=>{
    const item=document.createElement("div"); item.className="record";
    const name=document.createElement("strong"); name.textContent=admin.full_name||admin.username||"Administrator";
    const email=document.createElement("p"); email.textContent=admin.email||"";
    item.append(name,email);
    if(admin.user_id!==currentProfile.id) {
      const btn=document.createElement("button"); btn.type="button"; btn.className="danger"; btn.textContent="Remove admin access";
      btn.addEventListener("click",async()=>{
        if(!confirm("Remove administrator access from "+(admin.email||"this account")+"? The account will become a client.")) return;
        btn.disabled=true;
        const {error}=await supabaseClient.rpc("admin_set_admin",{p_user_id:admin.user_id,p_make_admin:false});
        if(error) { $("#adminManageStatus").textContent=error.message; btn.disabled=false; return; }
        $("#adminManageStatus").textContent="Administrator access removed.";
        await loadAdminList();
      });
      item.append(btn);
    } else {
      const note=document.createElement("p"); note.className="hint"; note.textContent="Your current account";
      item.append(note);
    }
    list.append(item);
  });
}
$("#addAdminForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const status=$("#adminManageStatus"); const btn=$("#addAdminBtn");
  const email=$("#newAdminEmail").value.trim().toLowerCase();
  btn.disabled=true; status.textContent="Checking account…";
  try {
    const {data:userId,error:lookupError}=await supabaseClient.rpc("admin_find_user_id_by_email",{p_email:email});
    if(lookupError) throw lookupError;
    if(!userId) throw new Error("No matching account found. Ask the person to register and confirm their email first.");
    const {error:promoteError}=await supabaseClient.rpc("admin_set_admin",{p_user_id:userId,p_make_admin:true});
    if(promoteError) throw promoteError;
    status.textContent="Administrator access granted to "+email+".";
    $("#newAdminEmail").value="";
    await loadAdminList();
  } catch(err) { status.textContent=err.message||"Could not add administrator."; }
  finally { btn.disabled=false; }
});

async function loadAdminOverview() {
  const status=$("#adminStatus");
  status.textContent="Refreshing administrator overview…";
  const countRows=async (table,filters=[])=>{
    let q=supabaseClient.from(table).select("*",{count:"exact",head:true});
    for(const [column,value] of filters) q=q.eq(column,value);
    const {count,error}=await q;
    if(error) throw error;
    return count ?? 0;
  };
  try {
    const [users,providers,bookings,payments,payouts]=await Promise.all([
      countRows("profiles"),
      countRows("profiles",[["role","provider"],["is_active",false]]),
      countRows("bookings"),
      countRows("payment_submissions",[["status","pending"]]),
      countRows("provider_payouts",[["status","pending"]])
    ]);
    $("#statUsers").textContent=users;
    $("#statProviders").textContent=providers;
    $("#statBookings").textContent=bookings;
    $("#statPayments").textContent=payments;
    $("#statPayouts").textContent=payouts;
    status.textContent="Overview updated successfully.";
  } catch(err) {
    status.textContent="Could not load all totals: "+(err.message||"Please try again.");
  }
}
$("#refreshAdminBtn").addEventListener("click",loadAdminOverview);

async function loadProviderRegistration() {
  const formPanel=$("#providerRegistrationForm");
  const status=$("#providerRegistrationStatus");
  status.textContent="Checking your provider registration…";
  const {data,error}=await supabaseClient.from("provider_profiles")
    .select("service_category,available,credential_verified,registration_fee_status,monthly_subscription_status")
    .eq("user_id",currentProfile.id).maybeSingle();
  if(error) { status.textContent="Unable to check registration: "+error.message; return; }
  if(data) {
    formPanel.classList.add("hidden");
    status.textContent=data.credential_verified
      ? "Your professional credentials have been verified. Your profile remains unavailable until the registration fee and account activation checks are completed."
      : "Your registration has been received and is awaiting administrator verification. You cannot receive bookings yet.";
  } else {
    formPanel.classList.remove("hidden");
    status.textContent="Please complete all fields and submit your professional document.";
  }
}

$("#providerRegistrationForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!currentProfile || currentProfile.role!=="provider") return;
  const file=$("#providerCredential").files[0];
  const status=$("#providerRegistrationStatus");
  const button=$("#providerSubmit");
  if(!file) { status.textContent="Please upload your qualification or practising licence document."; return; }
  if(file.size>5*1024*1024) { status.textContent="The document must not exceed 5 MB."; return; }
  const allowed=["application/pdf","image/jpeg","image/png"];
  if(!allowed.includes(file.type)) { status.textContent="Upload a PDF, JPG or PNG document only."; return; }
  const category=$("#providerCategory").value;
  const qualification=$("#providerQualification").value.trim();
  const licence=$("#providerLicence").value.trim();
  const payoutPhone=$("#providerPayoutPhone").value.trim();
  if(!category || !qualification || !licence || !payoutPhone) {
    status.textContent="Complete all required fields before submitting."; return;
  }
  button.disabled=true;
  status.textContent="Uploading your document and submitting registration…";
  try {
    const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]/g,"_");
    const path=currentProfile.id+"/"+Date.now()+"_"+safeName;
    const {error:uploadError}=await supabaseClient.storage.from("provider-credentials").upload(path,file,{contentType:file.type,upsert:false});
    if(uploadError) throw uploadError;
    const {error:profileError}=await supabaseClient.from("provider_profiles").upsert({
      user_id:currentProfile.id,
      service_category:category,
      description:$("#providerDescription").value.trim(),
      available:false,
      registration_fee_status:"pending",
      monthly_subscription_status:"pending"
    },{onConflict:"user_id"});
    if(profileError) throw profileError;
    const {error:detailsError}=await supabaseClient.from("provider_private_details").upsert({
      user_id:currentProfile.id,
      qualification,
      licence_number:licence,
      affiliated_facility:$("#providerFacility").value.trim()||null,
      payout_network:$("#providerPayoutNetwork").value,
      payout_phone:payoutPhone,
      credential_file_path:path,
      updated_at:new Date().toISOString()
    },{onConflict:"user_id"});
    if(detailsError) throw detailsError;
    status.textContent="Registration submitted successfully. Your account is pending administrator verification.";
    $("#providerRegistrationForm").classList.add("hidden");
  } catch(err) {
    status.textContent="Could not complete registration: "+(err.message||"Please try again.");
  } finally { button.disabled=false; }
});

function showDashboard() {
  document.body.classList.add("logged-in");
  $("#authPanel").classList.add("hidden");
  $("#appPanel").classList.remove("hidden");
  $("#appPanel").classList.add("active");
  $("#welcomeTitle").textContent="Welcome, "+(currentProfile.full_name||currentProfile.username||"user");
  $("#roleText").textContent="Signed in as: "+currentProfile.role;
  const isAdmin=currentProfile.role==="admin";
  const isProvider=currentProfile.role==="provider";
  $("#gpsPanel").classList.toggle("hidden",isAdmin);
  if(isAdmin) { loadAdminList(); loadPendingProviders(); }
  $("#adminDashboard").classList.toggle("hidden",!isAdmin);
  $("#roleDashboard").classList.toggle("hidden",isAdmin || isProvider);
  $("#providerRegistration").classList.toggle("hidden",!isProvider);
  if(isAdmin) loadAdminOverview();
  if(isProvider) loadProviderRegistration();
}
$("#logoutBtn").addEventListener("click",async()=>{
  if(supabaseClient) await supabaseClient.auth.signOut();
  currentProfile=null;
  document.body.classList.remove("logged-in");
  $("#appPanel").classList.add("hidden");
  $("#appPanel").classList.remove("active");
  $("#authPanel").classList.remove("hidden");
  $("#authPanel").classList.add("active");
  $("#gpsStatus").textContent="Location not yet recorded.";
});
function getGPS() {
  return new Promise((resolve,reject)=>{
    if(!navigator.geolocation) return reject(new Error("GPS location is not supported by this browser."));
    navigator.geolocation.getCurrentPosition(
      p=>resolve({latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy_m:p.coords.accuracy}),
      e=>reject(new Error(e.code===1?"Location permission was denied. Allow location access in your phone settings.":e.message)),
      {enableHighAccuracy:true,timeout:20000,maximumAge:0}
    );
  });
}
$("#gpsBtn").addEventListener("click",async()=>{
  const b=$("#gpsBtn"); b.disabled=true; $("#gpsStatus").textContent="Getting your GPS location…";
  try {
    if(!currentProfile) throw new Error("Please log in first.");
    gpsPoint=await getGPS();
    const table=currentProfile.role==="provider"?"provider_locations":"client_locations";
    const idField=currentProfile.role==="provider"?"provider_id":"client_id";
    const {error}=await supabaseClient.from(table).insert({[idField]:currentProfile.id,...gpsPoint});
    if(error) throw error;
    $("#gpsStatus").textContent="GPS saved successfully. Accuracy: approximately "+Math.round(gpsPoint.accuracy_m)+" metres.";
  } catch(err) { $("#gpsStatus").textContent=err.message; }
  finally { b.disabled=false; }
});
(async()=>{
  if (!supabaseClient) return;
  const {data:{session}}=await supabaseClient.auth.getSession();
  if(session) {
    try { await loadProfile(); }
    catch(err) { message(err.message,true); }
  }
  supabaseClient.auth.onAuthStateChange((event)=>{
    if(event==="SIGNED_OUT") {
      currentProfile=null;
      document.body.classList.remove("logged-in");
      $("#appPanel").classList.add("hidden");
      $("#appPanel").classList.remove("active");
      $("#authPanel").classList.remove("hidden");
      $("#authPanel").classList.add("active");
    }
  });
})();
setMode("login");
