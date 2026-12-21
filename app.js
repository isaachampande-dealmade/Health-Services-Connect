const SUPABASE_URL = "https://rcazasbjjqbcymjtijyl.supabase.co";
const SUPABASE_KEY = "sb_publishable_Nyiho2cX9SJiJcpdJpk0Qw_mEiy-ptV";
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s) => document.querySelector(s);
let mode = "login";
let currentProfile = null;
let gpsPoint = null;

function message(text, error=false) {
  const el=$("#authMessage"); el.textContent=text; el.classList.remove("hidden");
  el.style.background=error?"#fff0ed":"#e8f7f0"; el.style.color=error?"#9c3025":"#075e54";
}
function setMode(next) {
  mode=next;
  $("#showLogin").classList.toggle("selected",mode==="login");
  $("#showSignup").classList.toggle("selected",mode==="signup");
  $("#nameWrap").classList.toggle("hidden",mode==="login");
  $("#phoneWrap").classList.toggle("hidden",mode==="login");
  $("#emailWrap").classList.remove("hidden");
  $("#authSubmit").textContent=mode==="login"?"Log in":"Create account";
  $("#password").autocomplete=mode==="login"?"current-password":"new-password";
  $("#fullName").required=mode==="signup"; $("#phone").required=mode==="signup";
  $("#username").required=mode==="signup";
  $("#email").required=true;
  $("#authMessage").classList.add("hidden");
}
$("#showLogin").addEventListener("click",()=>setMode("login"));
$("#showSignup").addEventListener("click",()=>setMode("signup"));
$("#accountRole").addEventListener("change",()=>{
  const admin=$("#accountRole").value==="admin";
  $("#showSignup").disabled=admin;
  if(admin && mode==="signup") setMode("login");
});
$("#authForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const role=$("#accountRole").value, email=$("#email").value.trim().toLowerCase(), password=$("#password").value;
  const button=$("#authSubmit"); button.disabled=true;
  try {
    if(mode==="signup") {
      if(role==="admin") throw new Error("Administrator accounts cannot be self-registered. Ask the system owner to authorise an administrator account.");
      const username=$("#username").value.trim();
      const {data,error}=await supabase.auth.signUp({email,password,options:{data:{
        role, username, full_name:$("#fullName").value.trim(), phone:$("#phone").value.trim()
      }}});
      if(error) throw error;
      if(!data.session) {
        message("Account created. Check your email for the confirmation link, then return here and log in. If confirmation is not enabled, you can log in immediately.");
        setMode("login");
        return;
      }
      await loadProfile();
      message("Account created successfully.");
    } else {
      const {error}=await supabase.auth.signInWithPassword({email,password});
      if(error) throw error;
      await loadProfile();
    }
  } catch(err) { message(err.message||"Unable to complete account access.",true); }
  finally { button.disabled=false; }
});
async function loadProfile() {
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) return;
  const {data,error}=await supabase.from("profiles").select("id,full_name,username,role,is_active").eq("id",user.id).single();
  if(error) throw error;
  if(data.role!==$("#accountRole").value) {
    await supabase.auth.signOut();
    throw new Error("This account is registered as "+data.role+". Select the correct account type and log in again.");
  }
  if(!data.is_active && data.role==="provider") {
    currentProfile=data; showDashboard();
    $("#roleDashboard").innerHTML="<h3>Provider account pending approval</h3><p>Your registration is awaiting administrator verification. You cannot receive service bookings until your professional credentials are checked and your account is activated.</p>";
  } else { currentProfile=data; showDashboard(); }
}
function showDashboard() {
  $("#authPanel").classList.add("hidden"); $("#appPanel").classList.remove("hidden");
  $("#welcomeTitle").textContent="Welcome, "+(currentProfile.full_name||currentProfile.username||"user");
  $("#roleText").textContent="Signed in as: "+currentProfile.role;
}
$("#logoutBtn").addEventListener("click",async()=>{
  await supabase.auth.signOut(); currentProfile=null; $("#appPanel").classList.add("hidden"); $("#authPanel").classList.remove("hidden"); $("#gpsStatus").textContent="Location not yet recorded.";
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
    const {error}=await supabase.from(table).insert({[idField]:currentProfile.id,...gpsPoint});
    if(error) throw error;
    $("#gpsStatus").textContent="GPS saved successfully. Accuracy: approximately "+Math.round(gpsPoint.accuracy_m)+" metres.";
  } catch(err) { $("#gpsStatus").textContent=err.message; }
  finally { b.disabled=false; }
});
(async()=>{
  const {data:{session}}=await supabase.auth.getSession();
  if(session) {
    try { await loadProfile(); }
    catch(err) { message(err.message,true); }
  }
  supabase.auth.onAuthStateChange(async(event,session)=>{
    if(event==="SIGNED_OUT") { currentProfile=null; $("#appPanel").classList.add("hidden"); $("#authPanel").classList.remove("hidden"); }
  });
})();
setMode("login");
