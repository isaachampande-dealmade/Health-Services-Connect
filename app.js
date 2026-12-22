const SUPABASE_URL = "https://rcazasbjjqbcymjtijyl.supabase.co";
const SUPABASE_KEY = "sb_publishable_Nyiho2cX9SJiJcpdJpk0Qw_mEiy-ptV";
const $ = (s) => document.querySelector(s);
let mode = "login";
let currentProfile = null;
let pendingClientSignup = null;
let gpsPoint = null;
let clientDetailsComplete = false;
const providerWhatsAppNumbers = new Map();

function normalizeZambianPhone(value) {
  let phone=String(value||"").replace(/[\s()-]/g,"");
  if(/^0[0-9]{9}$/.test(phone)) phone="+260"+phone.slice(1);
  if(/^260[0-9]{9}$/.test(phone)) phone="+"+phone;
  return /^\+260[0-9]{9}$/.test(phone)?phone:"";
}
function normalizeWhatsAppDigits(value) {
  const normalized=normalizeZambianPhone(value);
  return normalized ? normalized.replace(/\D/g,"") : "";
}
function message(text, error=false) {
  const el=$("#authMessage");
  if (!el) { alert(text); return; }
  el.textContent=text; el.classList.remove("hidden");
  el.style.background=error?"#fff0ed":"#e8f7f0";
  el.style.color=error?"#9c3025":"#075e54";
}
function refreshAuthFields() {
  const role=$("#accountRole").value, client=role==="client", signup=mode==="signup";
  $("#nameWrap").classList.toggle("hidden",!signup);
  $("#phoneWrap").classList.toggle("hidden",!signup);
  $("#nrcWrap").classList.toggle("hidden",!(signup&&client));
  $("#addressWrap").classList.toggle("hidden",!(signup&&client));
  $("#usernameWrap").classList.remove("hidden");
  $("#clientLoginPhoneWrap").classList.add("hidden");
  $("#emailWrap").classList.toggle("hidden",!(signup&&!client));
  $("#fullName").required=signup;
  $("#phone").required=signup;
  $("#nrcNumber").required=signup&&client;
  $("#residentialAddress").required=signup&&client;
  $("#username").required=true;
  $("#username").placeholder=role==="admin"?"Enter your administrator email address":"Enter your username";
  $("#clientLoginPhone").required=false;
  $("#email").required=signup&&!client;
  const resetButton=$("#resetPasswordBtn");
  if(resetButton) resetButton.classList.toggle("hidden",signup||role!=="admin");
}
function setMode(next) {
  mode=next;
  $("#showLogin").classList.toggle("selected",mode==="login");
  $("#showSignup").classList.toggle("selected",mode==="signup");
  $("#authSubmit").textContent=mode==="login"?"Log in":"Create account";
  $("#password").autocomplete=mode==="login"?"current-password":"new-password";
  refreshAuthFields();
  $("#authMessage").classList.add("hidden");
}
$("#resetPasswordBtn").addEventListener("click",async()=>{
  const role=$("#accountRole").value;
  const username=$("#username").value.trim();
  if(role!=="admin") return message("Password reset is currently available here for administrator accounts.",true);
  if(!username || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username)) return message("Enter your administrator email address in the username field first.",true);
  const button=$("#resetPasswordBtn"); button.disabled=true; button.textContent="Sending reset link…";
  try {
    const {error}=await supabaseClient.auth.resetPasswordForEmail(username,{redirectTo:"https://isaachampande-dealmade.github.io/Health-Services-Connect/"});
    if(error) throw error;
    message("If this administrator email is registered, a password-reset link has been sent. Check your inbox and spam folder.");
  } catch(err) { message(err.message||"Could not send the password-reset link. Please try again.",true); }
  finally { button.disabled=false; button.textContent="Reset password"; }
});

$("#passwordResetForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const password=$("#newPassword").value, confirm=$("#confirmNewPassword").value;
  if(password.length<8) return message("Your new password must contain at least 8 characters.",true);
  if(password!==confirm) return message("The passwords do not match.",true);
  const button=$("#saveNewPasswordBtn"); button.disabled=true; button.textContent="Saving…";
  try {
    const {error}=await supabaseClient.auth.updateUser({password});
    if(error) throw error;
    $("#passwordResetPanel").classList.add("hidden");
    $("#authForm").classList.remove("hidden");
    $(".auth-switch").classList.remove("hidden");
    $(".role-pick").classList.remove("hidden");
    message("Your password has been changed successfully. You can now log in with your new password.");
    await supabaseClient.auth.signOut();
  } catch(err) { message(err.message||"Could not update your password. Open the reset link again and retry.",true); }
  finally { button.disabled=false; button.textContent="Save new password"; }
});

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
  refreshAuthFields();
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
  const role=$("#accountRole").value, client=role==="client";
  const username=$("#username").value.trim(), email=$("#email").value.trim().toLowerCase(), password=$("#password").value;
  const button=$("#authSubmit");
  const phone=normalizeZambianPhone($("#phone").value);
  if (mode==="signup") {
    if (role==="admin") return message("Administrator accounts cannot be self-registered.",true);
    if ($("#fullName").value.trim().length<2) return message("Please enter your full name.",true);
    if (!phone) return message("Enter a valid Zambian phone number, for example 097xxxxxxx or +26097xxxxxxx.",true);
    if (username.length<3) return message("Username must contain at least 3 characters.",true);
    if(client && $("#nrcNumber").value.trim().length<5) return message("Please enter your NRC number.",true);
    if(client && $("#residentialAddress").value.trim().length<3) return message("Please enter your residential address.",true);
  }
  if(username.length<3) return message("Enter your username.",true);
  if(mode==="signup" && !client && (!email || !$("#email").checkValidity())) return message("Please enter a valid email address for account verification.",true);
  if (password.length<8) return message("Your password must contain at least 8 characters.",true);
  button.disabled=true;
  button.textContent=mode==="signup"?"Creating account…":"Logging in…";
  try {
    if(mode==="signup") {
      const metadata={role,username,full_name:$("#fullName").value.trim()};
      if(!client) metadata.phone=phone;
      let data,error;
      if(client) {
        ({data,error}=await supabaseClient.auth.signUp({phone,password,options:{data:metadata,channel:"whatsapp"}}));
      } else {
        ({data,error}=await supabaseClient.auth.signUp({email,password,options:{data:metadata}}));
      }
      if(error) throw error;
      if(!data.session) {
        if(client) {
          pendingClientSignup={
            phone,
            nrc:$("#nrcNumber").value.trim(),
            address:$("#residentialAddress").value.trim()
          };
          $("#authForm").classList.add("hidden");
          $("#clientWhatsAppVerification").classList.remove("hidden");
          $("#clientVerificationPhone").textContent=phone;
          message("A six-digit WhatsApp verification code has been requested. Enter it below to activate your client account.");
        } else {
          message("Your registration was submitted. Check your email for a confirmation link, then log in using your username and password.");
          setMode("login");
        }
        return;
      }
      if(client && data.session && data.user) {
        const {error:detailsError}=await supabaseClient.from("client_private_details").insert({
          client_id:data.user.id,
          nrc_number:$("#nrcNumber").value.trim(),
          residential_address:$("#residentialAddress").value.trim()
        });
        if(detailsError) throw detailsError;
      }
      await loadProfile(role);
      message("Account created successfully.");
    } else {
      const {data,error}=await supabaseClient.functions.invoke("username-login",{body:{username,password,role}});
      if(error) throw new Error("Invalid username or password, or the account is not yet confirmed.");
      if(data?.error) throw new Error(data.error);
      if(!data?.access_token || !data?.refresh_token) throw new Error("The login service did not return a valid session. Please try again.");
      const {error:sessionError}=await supabaseClient.auth.setSession({
        access_token:data.access_token,
        refresh_token:data.refresh_token
      });
      if(sessionError) throw sessionError;
      await loadProfile(role);
    }
  } catch(err) {
    message(err.message || "Unable to complete account access. Please try again.",true);
  } finally {
    button.disabled=false;
    button.textContent=mode==="login"?"Log in":"Create account";
  }
});

$("#clientWhatsAppVerificationForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!pendingClientSignup) return message("Please start client registration again to request a new verification code.",true);
  const token=$("#clientWhatsAppCode").value.trim();
  if(!/^\\d{6}$/.test(token)) return message("Enter the six-digit code sent to your WhatsApp number.",true);
  const button=$("#verifyClientWhatsAppBtn");
  button.disabled=true; button.textContent="Verifying…";
  try {
    const {data,error}=await supabaseClient.auth.verifyOtp({
      phone:pendingClientSignup.phone,
      token,
      type:"sms"
    });
    if(error) throw error;
    if(!data.session || !data.user) throw new Error("The code was accepted but no login session was returned. Please try logging in.");
    const {error:detailsError}=await supabaseClient.from("client_private_details").insert({
      client_id:data.user.id,
      nrc_number:pendingClientSignup.nrc,
      residential_address:pendingClientSignup.address
    });
    if(detailsError) throw detailsError;
    pendingClientSignup=null;
    $("#clientWhatsAppVerification").classList.add("hidden");
    $("#clientWhatsAppVerificationForm").reset();
    await loadProfile("client");
    message("Your WhatsApp number is verified and your client account is active.");
  } catch(err) {
    message(err.message||"We could not verify that code. Check it and try again.",true);
  } finally {
    button.disabled=false; button.textContent="Verify WhatsApp number";
  }
});

async function loadProfile(expectedRole=null) {
  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user) throw new Error("Your login session could not be verified. Please log in again.");
  const {data,error}=await supabaseClient.from("profiles").select("id,full_name,username,role,is_active,phone,whatsapp_phone,whatsapp_notifications_enabled").eq("id",user.id).single();
  if(error) throw error;
  if(expectedRole && data.role!==expectedRole) {
    await supabaseClient.auth.signOut();
    throw new Error("This account is registered as "+data.role+". Select the correct account type and log in again.");
  }
  $("#accountRole").value=data.role;
  currentProfile=data;
  showDashboard();
}

async function loadQualifiedProviders() {
  const list=$("#providerDirectory");
  const select=$("#bookingProvider");
  const status=$("#clientDirectoryStatus");
  list.innerHTML="<p class='empty'>Loading qualified providers…</p>";
  select.innerHTML="<option value=''>Select a provider</option>";
  const {data,error}=await supabaseClient.from("provider_profiles")
    .select("user_id,service_category,description,profiles!inner(full_name,is_active,phone,whatsapp_phone)")
    .eq("credential_verified",true)
    .eq("registration_fee_status","verified")
    .eq("monthly_subscription_status","paid")
    .gt("subscription_expires_at",new Date().toISOString())
    .eq("available",true)
    .eq("profiles.is_active",true)
    .order("created_at",{ascending:false});
  if(error) {
    list.textContent="Unable to load qualified providers: "+error.message;
    status.textContent="Please refresh or try again later.";
    return;
  }
  list.innerHTML="";
  if(!data || !data.length) {
    list.innerHTML="<p class='empty'>There are currently no qualified and activated providers available. Please check again later.</p>";
    status.textContent="Provider availability is updated by the platform administrator.";
    return;
  }
  providerWhatsAppNumbers.clear();
  for(const provider of data) {
    const name=provider.profiles?.full_name||"Qualified provider";
    providerWhatsAppNumbers.set(provider.user_id,normalizeWhatsAppDigits(provider.profiles?.whatsapp_phone||provider.profiles?.phone));
    const item=document.createElement("div"); item.className="record";
    const heading=document.createElement("strong"); heading.textContent=name;
    const category=document.createElement("p"); category.textContent="Service: "+(provider.service_category||"Healthcare services");
    const description=document.createElement("p"); description.textContent=provider.description||"Contact the provider through a service request for further details.";
    const request=document.createElement("button"); request.type="button"; request.className="primary"; request.textContent="💬 Choose provider & book via WhatsApp";
    request.addEventListener("click",()=>{
      select.value=provider.user_id;
      $("#clientBookingForm").scrollIntoView({behavior:"smooth",block:"center"});
    });
    item.append(heading,category,description,request);
    list.append(item);
    const option=document.createElement("option"); option.value=provider.user_id; option.textContent=name+" — "+(provider.service_category||"Healthcare");
    select.append(option);
  }
  status.textContent=data.length+" qualified provider(s) currently available.";
}
async function loadClientPrivateDetails() {
  if(!currentProfile || currentProfile.role!=="client") return;
  const panel=$("#clientPrivateProfilePanel"), status=$("#clientPrivateProfileStatus");
  const {data,error}=await supabaseClient.from("client_private_details")
    .select("nrc_number,residential_address").eq("client_id",currentProfile.id).maybeSingle();
  if(error) {
    panel.classList.remove("hidden");
    status.textContent="Your private details could not be checked: "+error.message;
    clientDetailsComplete=false;
    return;
  }
  clientDetailsComplete=!!data;
  panel.classList.toggle("hidden",clientDetailsComplete);
  if(data?.residential_address && !$("#bookingLocation").value) $("#bookingLocation").value=data.residential_address;
  if(!data) status.textContent="Please save your NRC number and residential address once before requesting a service.";
}
$("#clientPrivateProfileForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!currentProfile || currentProfile.role!=="client") return;
  const nrc=$("#clientProfileNrc").value.trim();
  const address=$("#clientProfileAddress").value.trim();
  const button=$("#saveClientDetailsBtn"), status=$("#clientPrivateProfileStatus");
  if(nrc.length<5 || address.length<3) { status.textContent="Enter a valid NRC number and residential address."; return; }
  button.disabled=true; status.textContent="Saving your private details…";
  const {error}=await supabaseClient.from("client_private_details").insert({
    client_id:currentProfile.id,nrc_number:nrc,residential_address:address
  });
  if(error) {
    status.textContent=error.code==="23505"?"This NRC number is already registered. Please check the number or contact support.":"Could not save your details: "+error.message;
    button.disabled=false;
    return;
  }
  clientDetailsComplete=true;
  $("#clientPrivateProfilePanel").classList.add("hidden");
  $("#bookingLocation").value=address;
  $("#bookingStatus").textContent="Your client details have been saved privately.";
  button.disabled=false;
});
async function loadClientBookings() {
  const list=$("#clientBookings");
  const status=$("#clientBookingListStatus");
  list.innerHTML="<p class='empty'>Loading your service requests…</p>";
  const {data,error}=await supabaseClient.from("bookings")
    .select("id,provider_id,service_description,status,service_fee,created_at,client_confirmed_at")
    .eq("client_id",currentProfile.id).order("created_at",{ascending:false});
  if(error) { list.textContent="Unable to load requests: "+error.message; return; }
  list.innerHTML="";
  if(!data || !data.length) {
    list.innerHTML="<p class='empty'>You have not made any service requests yet.</p>";
    return;
  }
  const providerIds=[...new Set(data.map(b=>b.provider_id))];
  const {data:providerRows}=await supabaseClient.from("profiles").select("id,full_name").in("id",providerIds);
  const names=new Map((providerRows||[]).map(p=>[p.id,p.full_name]));
  for(const booking of data) {
    const item=document.createElement("div"); item.className="record";
    const heading=document.createElement("strong"); heading.textContent="Request with "+(names.get(booking.provider_id)||"healthcare provider");
    const details=document.createElement("p"); details.textContent=booking.service_description;
    const state=document.createElement("p"); state.textContent="Status: "+booking.status.replaceAll("_"," ");
    const created=document.createElement("p"); created.textContent="Submitted: "+new Date(booking.created_at).toLocaleString();
    item.append(heading,details,state,created);
    if(["accepted","in_progress"].includes(booking.status)) {
      const confirm=document.createElement("button"); confirm.type="button"; confirm.className="primary"; confirm.textContent="Confirm service received";
      confirm.addEventListener("click",async()=>{
        if(!confirmDialog("Confirm only if the healthcare service has actually been provided. This will allow the platform to process the provider's payout.")) return;
        confirm.disabled=true;
        const {error:updateError}=await supabaseClient.from("bookings").update({status:"completed",client_confirmed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",booking.id).eq("client_id",currentProfile.id);
        if(updateError) { status.textContent="Could not confirm service: "+updateError.message; confirm.disabled=false; return; }
        status.textContent="Service receipt confirmed.";
        await loadClientBookings();
      });
      item.append(confirm);
    }
    if(booking.status==="requested") {
      const cancel=document.createElement("button"); cancel.type="button"; cancel.className="danger"; cancel.textContent="Cancel request";
      cancel.addEventListener("click",async()=>{
        if(!confirmDialog("Cancel this service request?")) return;
        cancel.disabled=true;
        const {error:updateError}=await supabaseClient.from("bookings").update({status:"cancelled",updated_at:new Date().toISOString()}).eq("id",booking.id).eq("client_id",currentProfile.id).eq("status","requested");
        if(updateError) { status.textContent="Could not cancel request: "+updateError.message; cancel.disabled=false; return; }
        await loadClientBookings();
      });
      item.append(cancel);
    }
    list.append(item);
  }
  status.textContent="Your requests are up to date.";
}
function confirmDialog(text) { return window.confirm(text); }
$("#refreshDirectoryBtn").addEventListener("click",loadQualifiedProviders);
$("#refreshBookingsBtn").addEventListener("click",loadClientBookings);
$("#clientBookingForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!currentProfile || currentProfile.role!=="client") return;
  if(!clientDetailsComplete) {
    $("#bookingStatus").textContent="Please save your NRC number and residential address above before requesting a service.";
    $("#clientPrivateProfilePanel").scrollIntoView({behavior:"smooth",block:"center"});
    return;
  }
  const providerId=$("#bookingProvider").value;
  const service=$("#bookingService").value;
  const date=$("#bookingDate").value;
  const time=$("#bookingTime").value;
  const location=$("#bookingLocation").value.trim();
  if(!providerId || !service || !date || !time || !location) {
    $("#bookingStatus").textContent="Complete all required fields before submitting.";
    return;
  }
  if(!gpsPoint) {
    $("#bookingStatus").textContent="Please share your GPS location first using the location button above.";
    return;
  }
  const providerWhatsApp=providerWhatsAppNumbers.get(providerId);
  if(!providerWhatsApp) {
    $("#bookingStatus").textContent="This provider has not saved a valid WhatsApp number yet. Please choose another provider or contact support.";
    return;
  }
  const waWindow=window.open("about:blank","_blank");
  const button=$("#submitBookingBtn");
  button.disabled=true; $("#bookingStatus").textContent="Saving your booking request…";
  try {
    const description=[ "Service: "+service, "Preferred date: "+date, "Preferred time: "+time, "Visit location: "+location, "Client GPS: "+gpsPoint.latitude+", "+gpsPoint.longitude, "Additional details: "+($("#bookingDetails").value.trim()||"None") ].join("\n");
    const {data:booking,error}=await supabaseClient.from("bookings").insert({
      client_id:currentProfile.id,provider_id:providerId,service_description:description,service_fee:0
    }).select("id").single();
    if(error) throw error;
    const reference=booking.id.slice(0,8).toUpperCase();
    const whatsappMessage="Hello. I have submitted a service booking through Health Services Connect. Booking reference: HSC-"+reference+". Please check your provider dashboard for the request details and respond through the platform. Thank you.";
    const whatsappUrl="https://wa.me/"+providerWhatsApp+"?text="+encodeURIComponent(whatsappMessage);
    if(waWindow) {
      waWindow.location.href=whatsappUrl;
      $("#bookingStatus").textContent="Booking HSC-"+reference+" saved. WhatsApp is opening so you can notify the provider. Your request is also listed under My service requests.";
    } else {
      $("#bookingStatus").textContent="Booking HSC-"+reference+" saved, but your browser blocked the WhatsApp window. Please allow pop-ups and try the WhatsApp link again from your booking record.";
    }
    $("#clientBookingForm").reset();
    await loadClientBookings();
  } catch(err) {
    if(waWindow) waWindow.close();
    $("#bookingStatus").textContent="Could not submit request: "+(err.message||"Please try again.");
  } finally { button.disabled=false; }
});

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


async function loadProvidersReadyForActivation() {
  const list=$("#providersReadyForActivation");
  const status=$("#providerActivationStatus");
  if(!list) return;
  list.innerHTML="<p class='empty'>Checking provider requirements…</p>";
  const {data,error}=await supabaseClient.from("provider_profiles")
    .select("user_id,service_category,subscription_expires_at,profiles!inner(full_name)")
    .eq("credential_verified",true)
    .eq("registration_fee_status","verified")
    .eq("monthly_subscription_status","paid")
    .gt("subscription_expires_at",new Date().toISOString())
    .eq("available",false)
    .eq("profiles.role","provider");
  if(error) { list.textContent="Unable to check providers: "+error.message; return; }
  list.innerHTML="";
  if(!data?.length) {
    list.innerHTML="<p class='empty'>No providers are currently waiting for activation. Providers appear here only after credentials and both payments are verified.</p>";
    return;
  }
  for(const provider of data) {
    const item=document.createElement("div"); item.className="record";
    const name=document.createElement("strong"); name.textContent=provider.profiles?.full_name||"Healthcare provider";
    const detail=document.createElement("p"); detail.textContent="Service: "+(provider.service_category||"Not specified")+" · K50 registration and K20 monthly subscription verified.";
    const activate=document.createElement("button"); activate.type="button"; activate.className="primary"; activate.textContent="Activate provider";
    activate.addEventListener("click",async()=>{
      if(!confirm("Activate this provider? They will become visible to clients.")) return;
      activate.disabled=true; status.textContent="Activating provider…";
      const {error:activationError}=await supabaseClient.rpc("admin_activate_provider",{p_provider_id:provider.user_id});
      if(activationError) {
        status.textContent="Activation failed: "+activationError.message;
        activate.disabled=false; return;
      }
      status.textContent="Provider activated and can now appear in the client directory.";
      await loadProvidersReadyForActivation();
      await loadAdminOverview();
    });
    item.append(name,detail,activate); list.append(item);
  }
}
$("#refreshProviderActivationBtn").addEventListener("click",loadProvidersReadyForActivation);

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

async function loadPendingPayments(){
 const list=$("#pendingPayments"),status=$("#paymentReviewStatus");
 list.innerHTML="<p class='empty'>Loading payments…</p>";
 const {data,error}=await supabaseClient.from("payment_submissions")
  .select("id,payer_id,payment_type,amount,payer_phone,proof_file_path,status,created_at")
  .eq("status","pending").order("created_at");
 if(error){list.textContent="Unable to load payments: "+error.message;return;}
 list.innerHTML="";
 if(!data?.length){list.innerHTML="<p class='empty'>No payments awaiting review.</p>";return;}
 const ids=[...new Set(data.map(p=>p.payer_id))];
 const {data:people,error:peopleError}=await supabaseClient.from("profiles")
  .select("id,full_name,username,phone").in("id",ids);
 if(peopleError){list.textContent="Unable to load payer details: "+peopleError.message;return;}
 const names=new Map((people||[]).map(x=>[x.id,x]));
 for(const p of data){
  const person=names.get(p.payer_id)||{};
  const item=document.createElement("div");item.className="record";
  const typeLabel=p.payment_type==="provider_registration"?"Provider registration fee":p.payment_type==="provider_subscription"?"Provider monthly subscription":"Client service payment";
  const title=document.createElement("strong");title.textContent=typeLabel+" — K"+Number(p.amount).toFixed(2);
  const info=document.createElement("p");info.textContent="Payer: "+(person.full_name||person.username||"Account")+
   " · "+(person.phone||p.payer_phone||"No phone")+" · "+new Date(p.created_at).toLocaleString();
  const view=document.createElement("button");view.type="button";view.className="secondary";view.textContent="View proof";
  view.onclick=async()=>{const {data:link,error:e}=await supabaseClient.storage.from("payment-proofs").createSignedUrl(p.proof_file_path,300);if(e){status.textContent=e.message;return;}window.open(link.signedUrl,"_blank","noopener");};
  const approve=document.createElement("button");approve.type="button";approve.className="primary";approve.textContent="Approve";
  const reject=document.createElement("button");reject.type="button";reject.className="danger";reject.textContent="Reject";
  const act=async(ok)=>{
   approve.disabled=reject.disabled=true;
   try{
    const {error:e}=await supabaseClient.rpc("admin_review_payment",{
     p_payment_id:p.id,p_approve:ok,
     p_note:ok?"Payment checked and approved.":"Payment proof rejected."
    });
    if(e)throw e;
    status.textContent=ok?"Payment approved and provider payment status updated.":"Payment rejected.";
    await loadPendingPayments();await loadAdminOverview();
   }catch(err){status.textContent="Could not complete review: "+(err.message||"Please try again.");approve.disabled=reject.disabled=false;}
  };
  approve.onclick=()=>act(true);reject.onclick=()=>act(false);
  item.append(title,info,view,approve,reject);list.append(item);
 }
}
$("#refreshPaymentsBtn").addEventListener("click",loadPendingPayments);
$("#providerPaymentForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const f=$("#providerPaymentProof").files[0],type=$("#providerPaymentType").value;
 const st=$("#providerPaymentStatus"),btn=$("#submitProviderPayment");
 if(!f){st.textContent="Choose a payment proof.";return;}
 if(f.size>5242880||!["application/pdf","image/jpeg","image/png"].includes(f.type)){st.textContent="Use PDF, JPG or PNG up to 5 MB.";return;}
 btn.disabled=true;st.textContent="Checking your payment…";
 try{
  const {data:provider,error:profileError}=await supabaseClient.from("provider_profiles")
   .select("registration_fee_status,monthly_subscription_status").eq("user_id",currentProfile.id).single();
  if(profileError)throw profileError;
  if(type==="provider_registration" && provider.registration_fee_status==="verified")throw new Error("Your one-time K50 registration fee has already been approved.");
  if(type==="provider_subscription" && provider.registration_fee_status!=="verified")throw new Error("Pay and receive approval for the K50 registration fee before submitting the K20 subscription.");
  const {data:existing,error:existingError}=await supabaseClient.from("payment_submissions")
   .select("id").eq("payer_id",currentProfile.id).eq("payment_type",type).eq("status","pending").limit(1);
  if(existingError)throw existingError;
  if(existing?.length)throw new Error("You already have a payment of this type awaiting administrator review.");
  st.textContent="Uploading payment proof…";
  const safeName=f.name.replace(/[^a-z0-9._-]/gi,"_");
  const path=currentProfile.id+"/payment_"+Date.now()+"_"+safeName;
  const {error:uploadError}=await supabaseClient.storage.from("payment-proofs").upload(path,f,{contentType:f.type,upsert:false});
  if(uploadError)throw uploadError;
  const {error}=await supabaseClient.from("payment_submissions").insert({
   payer_id:currentProfile.id,payment_type:type,
   amount:type==="provider_registration"?50:20,
   payer_phone:$("#providerPaymentPhone").value.trim(),proof_file_path:path
  });
  if(error)throw error;
  st.textContent="Payment proof submitted. Your payment is awaiting administrator review.";
  $("#providerPaymentForm").reset();
 }catch(err){st.textContent="Submission failed: "+(err.message||"Please try again.");}
 finally{btn.disabled=false;}
});
async function loadProviderRegistration() {
  const formPanel=$("#providerRegistrationForm");
  const paymentPanel=$("#providerPaymentPanel");
  const status=$("#providerRegistrationStatus");
  status.textContent="Checking your provider registration…";
  const {data,error}=await supabaseClient.from("provider_profiles")
    .select("service_category,available,credential_verified,registration_fee_status,monthly_subscription_status,subscription_started_at,subscription_last_paid_at,subscription_expires_at")
    .eq("user_id",currentProfile.id).maybeSingle();
  if(error) { status.textContent="Unable to check registration: "+error.message; return; }
  paymentPanel.classList.toggle("hidden",!data);
  if(data) {
    formPanel.classList.add("hidden");
    const subscriptionOption=$("#providerPaymentType").querySelector('option[value="provider_subscription"]');
    subscriptionOption.disabled=data.registration_fee_status!=="verified";
    const registrationText=data.registration_fee_status==="verified"?"K50 registration fee: approved.":"K50 registration fee: awaiting payment approval.";
    const expiry=data.subscription_expires_at?new Date(data.subscription_expires_at):null;
    const daysLeft=expiry?Math.ceil((expiry.getTime()-Date.now())/86400000):null;
    let subscriptionText=data.monthly_subscription_status==="paid"?"K20 monthly subscription: active.":data.monthly_subscription_status==="expired"?"K20 monthly subscription: EXPIRED — renew now.":"K20 monthly subscription: payment due after registration approval.";
    if(expiry && daysLeft>=0) subscriptionText+=" Expires "+expiry.toLocaleDateString()+" ("+daysLeft+" day"+(daysLeft===1?"":"s")+" remaining).";
    if(expiry && daysLeft>=0 && daysLeft<=7) subscriptionText+=" Renewal is due soon.";
    status.textContent=(data.credential_verified
      ?"Your professional credentials have been verified. "
      :"Your professional credentials are awaiting administrator verification. ")+registrationText+" "+subscriptionText+
      (data.available?" Your provider profile is active.":" Your profile is not yet available to clients; an administrator must complete activation.");
  } else {
    formPanel.classList.remove("hidden");
    status.textContent="Please complete all fields and submit your professional document. Payment submission becomes available after registration is received.";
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

async function loadWhatsAppPreferences(role) {
  const prefix=role==="client"?"client":"provider";
  const input=$("#"+prefix+"WhatsAppPhone");
  const checkbox=$("#"+prefix+"WhatsAppOptIn");
  const status=$("#"+prefix+"WhatsAppStatus");
  if(!input || !checkbox || !currentProfile) return;
  input.value=currentProfile.whatsapp_phone||currentProfile.phone||"";
  if(!currentProfile.whatsapp_phone && currentProfile.phone) {
    const defaultNumber=normalizeZambianPhone(currentProfile.phone);
    if(defaultNumber) {
      input.value=defaultNumber;
      const {error}=await supabaseClient.from("profiles").update({whatsapp_phone:defaultNumber}).eq("id",currentProfile.id);
      if(!error) currentProfile.whatsapp_phone=defaultNumber;
    }
  }
  checkbox.checked=!!currentProfile.whatsapp_notifications_enabled;
  status.textContent="Your registration phone number is saved as your default WhatsApp number. You can change it here. Automatic WhatsApp notifications will start after the official WhatsApp service is connected.";
}
async function saveWhatsAppPreferences(role) {
  const prefix=role==="client"?"client":"provider";
  const input=$("#"+prefix+"WhatsAppPhone");
  const checkbox=$("#"+prefix+"WhatsAppOptIn");
  const status=$("#"+prefix+"WhatsAppStatus");
  const phone=normalizeZambianPhone(input.value);
  if(input.value.trim() && !phone) { status.textContent="Enter a valid Zambian WhatsApp number, e.g. 097xxxxxxx or +26097xxxxxxx."; return; }
  const button=$("#"+prefix+"WhatsAppSave");
  button.disabled=true; status.textContent="Saving WhatsApp preferences…";
  const {data,error}=await supabaseClient.from("profiles")
    .update({whatsapp_phone:phone||null,whatsapp_notifications_enabled:checkbox.checked})
    .eq("id",currentProfile.id)
    .select("phone,whatsapp_phone,whatsapp_notifications_enabled").single();
  if(error) status.textContent="Could not save WhatsApp preferences: "+error.message;
  else {
    currentProfile.phone=data.phone;
    currentProfile.whatsapp_phone=data.whatsapp_phone;
    currentProfile.whatsapp_notifications_enabled=data.whatsapp_notifications_enabled;
    input.value=data.whatsapp_phone||data.phone||"";
    status.textContent="WhatsApp number and notification preference saved.";
    if(role==="provider") await loadQualifiedProviders();
  }
  button.disabled=false;
}
$("#clientWhatsAppForm").addEventListener("submit",e=>{e.preventDefault();saveWhatsAppPreferences("client");});
$("#providerWhatsAppForm").addEventListener("submit",e=>{e.preventDefault();saveWhatsAppPreferences("provider");});

function showDashboard() {
  document.body.classList.add("logged-in");
  $("#authPanel").classList.add("hidden");
  $("#appPanel").classList.remove("hidden");
  $("#appPanel").classList.add("active");
  $("#welcomeTitle").textContent="Welcome, "+(currentProfile.full_name||currentProfile.username||"user");
  $("#roleText").textContent="Signed in as: "+currentProfile.role;
  const isAdmin=currentProfile.role==="admin";
  const isProvider=currentProfile.role==="provider";
  const isClient=currentProfile.role==="client";
  $("#gpsPanel").classList.toggle("hidden",isAdmin);
  if(isAdmin) { loadAdminList(); loadPendingProviders(); loadPendingPayments(); loadProvidersReadyForActivation(); }
  $("#adminDashboard").classList.toggle("hidden",!isAdmin);
  $("#roleDashboard").classList.toggle("hidden",true);
  $("#clientDashboard").classList.toggle("hidden",!isClient);
  if(isClient) { loadQualifiedProviders(); loadClientBookings(); loadClientPrivateDetails(); loadWhatsAppPreferences("client"); }
  $("#providerRegistration").classList.toggle("hidden",!isProvider);
  if(isAdmin) loadAdminOverview();
  if(isProvider) { loadProviderRegistration(); loadWhatsAppPreferences("provider"); }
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
    if(currentProfile.role==="client") $("#bookingStatus").textContent="GPS is ready. You can now submit a service request.";
  } catch(err) { $("#gpsStatus").textContent=err.message; }
  finally { b.disabled=false; }
});
(async()=>{
  if (!supabaseClient) return;
  supabaseClient.auth.onAuthStateChange((event)=>{
    if(event==="PASSWORD_RECOVERY") {
      $("#authForm").classList.add("hidden");
      $(".auth-switch").classList.add("hidden");
      $(".role-pick").classList.add("hidden");
      $("#resetPasswordBtn").classList.add("hidden");
      $("#passwordResetPanel").classList.remove("hidden");
      $("#authMessage").classList.add("hidden");
    }
    if(event==="SIGNED_OUT") {
      currentProfile=null;
      document.body.classList.remove("logged-in");
      $("#appPanel").classList.add("hidden");
      $("#appPanel").classList.remove("active");
      $("#authPanel").classList.remove("hidden");
      $("#authPanel").classList.add("active");
    }
  });
  const {data:{session}}=await supabaseClient.auth.getSession();
  if(session) {
    try { await loadProfile(null); }
    catch(err) { message(err.message,true); }
  }
})();
setMode("login");
