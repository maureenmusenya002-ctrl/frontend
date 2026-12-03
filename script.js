/* =========================================================
   Client Business – frontend logic (talks to the Spring Boot API)
   API base URL is set in config.js
   ========================================================= */

const API = window.API_BASE || "http://localhost:8080/api";
const SERVER_DOWN = "Failed to connect,an error occured";

/* ---------- helpers ---------- */

async function api(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    const token = getToken();
    if (token) headers["Authorization"] = "Bearer " + token;

    const response = await fetch(API + path, { ...options, headers });
    let data = null;
    try { data = await response.json(); } catch (e) { /* empty body */ }

    // Session expired / invalid on a protected call -> send the user back to log in.
    const isLoginCall = path.startsWith("/auth/login") || path.startsWith("/auth/admin-login");
    if (response.status === 401 && token && !isLoginCall) {
        clearSession();
        redirectToLogin();
    }
    return { ok: response.ok, status: response.status, data };
}

function getToken() {
    return localStorage.getItem("authToken") || sessionStorage.getItem("authToken");
}

function getUser() {
    try {
        return JSON.parse(localStorage.getItem("authUser") || sessionStorage.getItem("authUser"));
    } catch (e) { return null; }
}

function saveSession(token, user, remember) {
    clearSession();
    const store = remember ? localStorage : sessionStorage;
    store.setItem("authToken", token);
    store.setItem("authUser", JSON.stringify(user));
}

function clearSession() {
    ["authToken", "authUser"].forEach(k => {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
    });
}

function isAdmin(user) {
    return !!user && user.role === "ADMIN";
}

function currentPage() {
    return (location.pathname.split("/").pop() || "index.html") + location.search;
}

function redirectToLogin(adminPortal) {
    const target = adminPortal ? "admin-login.html" : "login.html";
    window.location.replace(target + "?next=" + encodeURIComponent(currentPage()));
}

/** Only allow redirects to our own pages (e.g. "binding.html" or "service.html?s=typing"). */
function safeNext() {
    const next = new URLSearchParams(location.search).get("next");
    return next && /^[a-z0-9-]+\.html(\?[\w=&%.-]*)?$/i.test(next) ? next : null;
}

function formatDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString();
}

function statusLabel(status) {
    return String(status || "").replace("_", " ").toLowerCase().replace(/^./, c => c.toUpperCase());
}

function toast(message, isError) {
    const t = document.createElement("div");
    t.className = "toast" + (isError ? " toast-error" : "");
    t.textContent = message;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("show"), 10);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 3200);
}

function escapeHtml(text) {
    const d = document.createElement("div");
    d.textContent = text == null ? "" : String(text);
    return d.innerHTML;
}


/* ---------- Page guard: login is mandatory for pages marked data-auth ---------- */

(function guardPage() {
    const need = document.body.dataset.auth;   // "user" or "admin"
    if (!need) return;

    const user = getUser();
    if (!user || !getToken()) {
        redirectToLogin(need === "admin");
        return;
    }
    if (need === "admin" && !isAdmin(user)) {
        redirectToLogin(true);
        return;
    }
    document.body.classList.add("auth-ok");     // reveals the page (see style.css)
})();


/* ---------- Mobile navigation (hamburger) ---------- */

(function setupMobileNav() {
    const nav = document.querySelector(".navbar");
    const links = nav && nav.querySelector(".nav-links");
    if (!nav || !links) return;

    links.id = links.id || "primaryNav";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "nav-toggle";
    toggle.setAttribute("aria-label", "Open menu");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", links.id);
    toggle.innerHTML = "<span></span>";
    nav.insertBefore(toggle, links);

    const backdrop = document.createElement("div");
    backdrop.className = "nav-backdrop";
    document.body.appendChild(backdrop);

    function setOpen(open) {
        nav.classList.toggle("nav-open", open);
        document.body.classList.toggle("menu-locked", open && window.innerWidth <= 900);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    toggle.addEventListener("click", () => setOpen(!nav.classList.contains("nav-open")));
    backdrop.addEventListener("click", () => setOpen(false));
    links.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
    window.addEventListener("resize", () => { if (window.innerWidth > 900) setOpen(false); });

    // Highlight the page the visitor is on
    const here = location.pathname.split("/").pop() || "index.html";
    links.querySelectorAll("a[href]").forEach(a => {
        if (a.classList.contains("login-btn")) return;
        const target = a.getAttribute("href").split("?")[0];
        if (target === here || (here === "service.html" && target === "services.html")) a.setAttribute("aria-current", "page");
    });
})();


/* ---------- Tables: add data-labels so rows can show as cards on phones ---------- */

(function setupResponsiveTables() {
    function label(table) {
        const heads = [...table.querySelectorAll("thead th")].map(th => th.textContent.trim());
        table.querySelectorAll("tbody tr").forEach(tr => {
            [...tr.children].forEach((td, i) => {
                if (td.hasAttribute("colspan")) return;
                if (!td.firstElementChild || !td.firstElementChild.classList.contains("cell-val")) {
                    const wrap = document.createElement("div");
                    wrap.className = "cell-val";
                    while (td.firstChild) wrap.appendChild(td.firstChild);
                    td.appendChild(wrap);
                }
                if (td.getAttribute("data-label") !== (heads[i] || "")) td.setAttribute("data-label", heads[i] || "");
            });
        });
    }
    document.querySelectorAll(".orders-table").forEach(table => {
        label(table);
        const body = table.tBodies[0];
        if (body) new MutationObserver(() => label(table)).observe(body, { childList: true });
    });
})();


/* ---------- Navbar: user links + logout when logged in ---------- */

(function setupNavbar() {
    const loginLink = document.querySelector(".nav-links .login-btn");
    if (!loginLink) return;

    const user = getUser();
    if (!user || !getToken()) return;

    const loginItem = loginLink.parentElement;
    const addLink = (href, text) => {
        const li = document.createElement("li");
        li.innerHTML = '<a href="' + href + '">' + text + "</a>";
        loginItem.parentElement.insertBefore(li, loginItem);
    };
    if (isAdmin(user)) addLink("admin.html", "Admin");
    else addLink("my-orders.html", "My Orders");

    loginLink.textContent = "Logout (" + user.fullName.split(" ")[0] + ")";
    loginLink.href = "#";
    loginLink.addEventListener("click", function (event) {
        event.preventDefault();
        clearSession();
        window.location.href = "index.html";
    });

    // Validate the stored token in the background; api() logs out on 401.
    api("/auth/me").catch(() => { /* backend offline - keep UI as is */ });
})();


/* ---------- Services list (services.html) ---------- */

const servicesList = document.getElementById("servicesList");

if (servicesList && document.body.classList.contains("auth-ok")) {
    api("/services").then(res => {
        if (!res.ok || !Array.isArray(res.data)) return;

        if (res.data.length === 0) {
            servicesList.innerHTML = '<p class="empty-note">No services are available right now.</p>';
            return;
        }
        servicesList.innerHTML = res.data.map(s => `
            <div class="service-card">
                <h2>${escapeHtml(s.name)}</h2>
                <p>${escapeHtml(s.summary)}</p>
                <a href="service.html?s=${encodeURIComponent(s.slug)}" class="btn">View &amp; Order</a>
            </div>
        `).join("");
    }).catch(() => { /* keep the static cards already in the page */ });
}


/* ---------- Service detail pages (service.html and the older printing.html, ...) ---------- */

const serviceSection = document.querySelector("[data-service], [data-service-dynamic]");

if (serviceSection && document.body.classList.contains("auth-ok")) {
    const slug = serviceSection.dataset.service || new URLSearchParams(location.search).get("s");
    const container = document.getElementById("serviceOfferings");
    const h1 = serviceSection.querySelector("h1");
    const intro = serviceSection.querySelector(".service-intro");

    if (!slug) {
        window.location.replace("services.html");
    } else {
        api("/services/" + encodeURIComponent(slug)).then(res => {
            if (res.status === 404) {
                if (h1) h1.textContent = "Service not available";
                if (intro) intro.textContent = "This service is no longer offered.";
                if (container) container.innerHTML = "";
                return;
            }
            if (!res.ok) return;
            const s = res.data;
            document.title = s.name;

            if (h1) h1.textContent = s.heading;
            if (intro) intro.textContent = s.intro;
            if (container) {
                if (!s.offerings.length) {
                    container.innerHTML = '<p class="empty-note">Nothing to order here yet.</p>';
                    return;
                }
                container.innerHTML = s.offerings.map((o, i) => `
                    <div class="detail-card">
                        <h2>${escapeHtml(o.title)}</h2>
                        <p>${escapeHtml(o.description)}</p>
                        <p><strong>Price: KSh ${Number(o.price || 0).toLocaleString()}</strong></p>
                        <button type="button" class="btn order-btn" data-index="${i}">Order Now</button>
                    </div>
                `).join("");

                container.addEventListener("click", function (event) {
                    const btn = event.target.closest(".order-btn");
                    if (btn) openOrderModal(s, s.offerings[Number(btn.dataset.index)]);
                });
            }
        }).catch(() => { /* keep the static content already in the page */ });
    }
}


/* ---------- Order modal ---------- */

async function openOrderModal(service, offering) {
    const settingsRes = await api("/booking-settings");
    if (!settingsRes.ok) { toast("Could not load booking settings.", true); return; }
    const cfg = settingsRes.data;
    const enabledDays = String(cfg.availableDays || "").split(",").filter(Boolean);
    const blocked = String(cfg.blockedDates || "").split(",").map(v => v.trim()).filter(Boolean);
    const documentServices = ["printing", "photocopy", "scanning", "binding", "lamination"];
    const needsDocuments = documentServices.includes(String(service.slug || "").toLowerCase());
    const overlay = document.createElement("div"); overlay.className = "modal-overlay";
    overlay.innerHTML = `
      <div class="modal modal-order" role="dialog" aria-modal="true">
        <h2>Book & Order</h2>
        <p class="modal-sub">${escapeHtml(service.name)} — <strong>${escapeHtml(offering.title)}</strong></p>
        <p><strong>Price:</strong> KSh ${Number(offering.price || 0).toLocaleString()} per item</p>
        <form id="orderForm">
          <div class="form-group"><label for="orderQty">Quantity</label><input type="number" id="orderQty" min="1" max="100000" value="1" required></div>
          <div class="form-group"><label for="bookingDate">Pick a day</label><select id="bookingDate" required><option value="">Choose an available date</option></select><small id="bookingDateHelp">Unavailable days are disabled.</small></div>
          <div class="form-group"><label for="bookingTime">Pick a time</label><select id="bookingTime" required><option value="">Choose date first</option></select></div>
          ${needsDocuments ? `<div class="form-group document-upload-group"><label for="orderFiles">Upload document(s) for printing</label><input type="file" id="orderFiles" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"><small>PDF, Word or image files. Up to 5 files, maximum 10 MB each.</small><div id="selectedFiles" class="selected-files">No files selected.</div></div>` : ""}
          <div class="form-group"><label for="orderNotes">Notes / instructions (optional)</label><textarea id="orderNotes" rows="3" maxlength="1000" placeholder="Paper size, colour, instructions..."></textarea></div>
          <button type="submit" class="submit-btn">Place Order & Pay</button><button type="button" class="btn-cancel">Cancel</button>
        </form>
      </div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
    overlay.querySelector(".btn-cancel").addEventListener("click", close);
    const dateInput=overlay.querySelector("#bookingDate"), timeSelect=overlay.querySelector("#bookingTime"), dateHelp=overlay.querySelector("#bookingDateHelp");
    const fileInput=overlay.querySelector("#orderFiles"), fileListLabel=overlay.querySelector("#selectedFiles");
    const maxFileSize=10*1024*1024, maxFiles=5, allowedExt=["pdf","doc","docx","jpg","jpeg","png"];
    if(fileInput){fileInput.addEventListener("change",()=>{const files=[...fileInput.files];if(files.length>maxFiles||files.some(f=>f.size>maxFileSize||!allowedExt.includes((f.name.split(".").pop()||"").toLowerCase()))){toast("Select up to 5 supported files (PDF, DOC, DOCX, JPG, JPEG or PNG), each 10 MB or smaller.", true);fileInput.value="";fileListLabel.textContent="No files selected.";return;}fileListLabel.textContent=files.length?files.map(f=>`${f.name} (${(f.size/1024/1024).toFixed(2)} MB)`).join("\n"):"No files selected.";});}
    const dateCursor=new Date(); dateCursor.setHours(0,0,0,0);
    for(let i=0;i<60;i++){const current=new Date(dateCursor);current.setDate(current.getDate()+i);const iso=current.getFullYear()+"-"+String(current.getMonth()+1).padStart(2,"0")+"-"+String(current.getDate()).padStart(2,"0");const dayName=["SUNDAY","MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"][current.getDay()];const available=enabledDays.includes(dayName)&&!blocked.includes(iso);const option=document.createElement("option");option.value=iso;option.disabled=!available;option.textContent=current.toLocaleDateString([], {weekday:"short",year:"numeric",month:"short",day:"numeric"})+(available?"":" (Unavailable)");dateInput.appendChild(option);}
    dateInput.addEventListener("change",()=>{const d=new Date(dateInput.value+"T12:00:00"),dayName=["SUNDAY","MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"][d.getDay()];if(!enabledDays.includes(dayName)||blocked.includes(dateInput.value)){dateInput.value="";timeSelect.innerHTML='<option value="">This date is unavailable</option>';dateHelp.textContent="That day is not available. Please choose another date.";return;}dateHelp.textContent="Available appointment times";timeSelect.innerHTML='<option value="">Select time</option>';const openParts=String(cfg.openingTime||"09:00").split(":"),closeParts=String(cfg.closingTime||"17:00").split(":");let minutes=Number(openParts[0])*60+Number(openParts[1]),closeMin=Number(closeParts[0])*60+Number(closeParts[1]),step=Math.max(5,Number(cfg.slotMinutes||30));for(;minutes<closeMin;minutes+=step){const hh=String(Math.floor(minutes/60)).padStart(2,"0"),mm=String(minutes%60).padStart(2,"0"),value=hh+":" +mm,label=new Date("2000-01-01T"+value).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}),op=document.createElement("option");op.value=value;op.textContent=label;timeSelect.appendChild(op);}});
    async function uploadOrderFiles(orderId, files){if(!files||!files.length)return{ok:true};const formData=new FormData();files.forEach(file=>formData.append("files",file));try{const token=getToken(),response=await fetch(API+`/orders/${orderId}/documents`,{method:"POST",headers:token?{Authorization:"Bearer "+token}:{},body:formData});let data=null;try{data=await response.json();}catch{}return{ok:response.ok,data,message:data?.message};}catch(e){return{ok:false,message:SERVER_DOWN};}}
    function showPaymentStep(order,date,time,qty,amount,files,uploadError){let instructions="";if(cfg.paymentType==="PAYBILL")instructions=`Paybill: ${cfg.paybillNumber||"Not configured"}\nAccount: ${cfg.accountNumber||"Not configured"}`;else if(cfg.paymentType==="POCHI")instructions=`Pochi number: ${cfg.pochiNumber||"Not configured"}`;else instructions=`Till number: ${cfg.tillNumber||"Not configured"}`;
      overlay.querySelector(".modal").innerHTML=`<h2>Order #${order.id} placed</h2><p>Booking: <strong>${escapeHtml(date)} at ${escapeHtml(time)}</strong></p><p>Service: ${escapeHtml(service.name)} - ${escapeHtml(offering.title)} x ${qty}</p><p><strong>Total: KSh ${amount.toLocaleString()}</strong></p>${uploadError?`<div class="upload-warning"><strong>Document upload failed.</strong><p>Your order is saved, but the files were not attached. Retry the upload before paying.</p><button type="button" class="submit-btn retry-upload">Retry file upload</button><button type="button" class="btn-cancel continue-without-files">Continue without files</button></div>`:""}<div class="payment-instructions"><h3>Pay via M-Pesa</h3><p>${escapeHtml(instructions).replace(/\n/g,"<br>")}</p>${cfg.paymentName?`<p>Recipient: ${escapeHtml(cfg.paymentName)}</p>`:""}<p>After payment, enter the transaction code below.</p></div><form id="transactionForm"><div class="form-group"><label for="transactionCode">M-Pesa transaction code</label><input id="transactionCode" required minlength="5" maxlength="50" placeholder="e.g. QAB12XYZ"></div><button type="submit" class="submit-btn">Submit Transaction Code</button><button type="button" class="btn-cancel">Close</button></form>`;
      overlay.querySelector(".btn-cancel").addEventListener("click",close);if(uploadError){overlay.querySelector(".retry-upload").addEventListener("click",async e=>{e.target.disabled=true;const result=await uploadOrderFiles(order.id,files);if(result.ok){toast("Documents uploaded successfully.");showPaymentStep(order,date,time,qty,amount,files,false);}else{toast(result.message||"Upload failed. Try again.",true);e.target.disabled=false;}});overlay.querySelector(".continue-without-files").addEventListener("click",()=>showPaymentStep(order,date,time,qty,amount,files,false));}
      overlay.querySelector("#transactionForm").addEventListener("submit",async ev=>{ev.preventDefault();const submit=ev.target.querySelector("button[type=submit]");submit.disabled=true;const code=overlay.querySelector("#transactionCode").value.trim(),tx=await api(`/orders/${order.id}/transaction`,{method:"PUT",body:JSON.stringify({transactionCode:code})});if(tx.ok){overlay.querySelector(".modal").innerHTML=`<h2>Payment code submitted</h2><p>Your order #${order.id} is awaiting payment verification. The admin will update your order after checking the payment.</p><button type="button" class="submit-btn close-final">Done</button>`;overlay.querySelector(".close-final").addEventListener("click",close);}else{toast((tx.data&&tx.data.message)||"Could not submit code.",true);submit.disabled=false;}});
    }
    overlay.querySelector("#orderForm").addEventListener("submit",async event=>{event.preventDefault();const button=event.target.querySelector("button[type=submit]");button.disabled=true;const qty=parseInt(overlay.querySelector("#orderQty").value,10)||1,date=dateInput.value,time=timeSelect.value,files=fileInput?[...fileInput.files]:[];try{const res=await api("/orders",{method:"POST",body:JSON.stringify({serviceSlug:service.slug,itemTitle:offering.title,quantity:qty,notes:overlay.querySelector("#orderNotes").value.trim(),bookingDate:date,bookingTime:time,paymentMethod:cfg.paymentType})});if(!res.ok){toast((res.data&&res.data.message)||"Could not place order.",true);button.disabled=false;return;}const order=res.data,amount=Number(offering.price||0)*qty;let uploadError=false;if(files.length){const up=await uploadOrderFiles(order.id,files);if(!up.ok){uploadError=true;toast(up.message||"Order placed, but file upload failed.",true);}}showPaymentStep(order,date,time,qty,amount,files,uploadError);}catch(err){toast(SERVER_DOWN,true);button.disabled=false;}});
}

/* ---------- My Orders (my-orders.html) ---------- */

const myOrders = document.getElementById("myOrders");

if (myOrders && document.body.classList.contains("auth-ok")) {
    const load = () => api("/orders/mine").then(res => {
        if (!res.ok) { myOrders.innerHTML = '<tr><td colspan="7">Could not load your orders.</td></tr>'; return; }
        if (res.data.length === 0) {
            myOrders.innerHTML = '<tr><td colspan="7">You have not placed any orders yet.</td></tr>';
            return;
        }
        myOrders.innerHTML = res.data.map(o => `
            <tr>
                <td>${o.id}</td>
                <td>${escapeHtml(formatDate(o.createdAt))}</td>
                <td>${escapeHtml(o.serviceName)}<br><small>${escapeHtml(o.itemTitle)}</small></td>
                <td>${o.quantity}</td>
                <td>${escapeHtml(o.bookingDate || "-")}<br>${escapeHtml(o.bookingTime || "-")}</td>
                <td>KSh ${Number(o.totalPrice||0).toLocaleString()}</td>
                <td>${escapeHtml(o.paymentStatus || "UNPAID")}</td>
                <td><span class="status status-${escapeHtml(o.status.toLowerCase())}">${statusLabel(o.status)}</span></td>
                <td>${o.status === "PENDING" ? '<button type="button" class="btn-small btn-danger cancel-order" data-id="' + o.id + '">Cancel</button>' : ""}</td>
            </tr>`).join("");
    }).catch(() => { myOrders.innerHTML = '<tr><td colspan="7">' + SERVER_DOWN + "</td></tr>"; });

    myOrders.addEventListener("click", async function (event) {
        const btn = event.target.closest(".cancel-order");
        if (!btn || !confirm("Cancel this order?")) return;
        const res = await api("/orders/" + btn.dataset.id + "/cancel", { method: "PUT" });
        toast(res.ok ? "Order cancelled." : ((res.data && res.data.message) || "Could not cancel."), !res.ok);
        load();
    });
    load();
}


/* ---------- Admin dashboard (admin.html) ---------- */

const addServiceForm = document.getElementById("addServiceForm");

if (addServiceForm && document.body.classList.contains("auth-ok")) {
    const rows = document.getElementById("offeringRows");
    const list = document.getElementById("adminServiceList");
    const ordersBody = document.getElementById("adminOrders");
    const STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
    const notificationCountEl = document.getElementById("notificationCount");
    const newOrderBadge = document.getElementById("newOrderBadge");
    const newMessageBadge = document.getElementById("newMessageBadge");
    const enableNotificationsBtn = document.getElementById("enableNotificationsBtn");
    let knownOrderIds = null;
    let knownMessageIds = null;
    let unreadOrders = 0;
    let unreadMessages = 0;
    let pollBusy = false;

    function updateNotificationBadges() {
        if (notificationCountEl) notificationCountEl.textContent = unreadOrders + unreadMessages;
        if (newOrderBadge) newOrderBadge.textContent = unreadOrders;
        if (newMessageBadge) newMessageBadge.textContent = unreadMessages;
    }

    function browserAlert(title, body) {
        if ("Notification" in window && Notification.permission === "granted") {
            try { new Notification(title, { body }); } catch (e) { /* browser may block */ }
        }
    }

    if (enableNotificationsBtn) {
        enableNotificationsBtn.addEventListener("click", async () => {
            if (!("Notification" in window)) {
                toast("This browser does not support desktop notifications.", true);
                return;
            }
            const permission = await Notification.requestPermission();
            toast(permission === "granted" ? "Browser notifications enabled." : "Notification permission was not granted.", permission !== "granted");
            enableNotificationsBtn.textContent = permission === "granted" ? "Browser notifications enabled" : "Enable browser notifications";
        });
        if ("Notification" in window && Notification.permission === "granted") enableNotificationsBtn.textContent = "Browser notifications enabled";
    }

    // tabs
    document.querySelectorAll(".tab-btn").forEach(btn => btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn, .tab-panel").forEach(el => el.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");
        if (btn.dataset.tab === "tabOrders") { loadOrders(); unreadOrders = 0; updateNotificationBadges(); }
        if (btn.dataset.tab === "tabMessages") { loadMessages(); unreadMessages = 0; updateNotificationBadges(); }
        if (btn.dataset.tab === "tabUsers") loadUsers();
    }));

    function loadMessages() {
        const body = document.getElementById("adminMessages");
        api("/contact").then(res => {
            if (!res.ok) { body.innerHTML = '<tr><td colspan="5">Could not load messages.</td></tr>'; return; }
            if (res.data.length === 0) { body.innerHTML = '<tr><td colspan="5">No messages yet.</td></tr>'; return; }
            body.innerHTML = res.data.map(m => `
                <tr>
                    <td>${escapeHtml(formatDate(m.createdAt))}</td>
                    <td>${escapeHtml(m.name)}</td>
                    <td><a href="mailto:${escapeHtml(m.email)}">${escapeHtml(m.email)}</a></td>
                    <td>${escapeHtml(m.phone || "")}</td>
                    <td style="white-space:pre-wrap">${escapeHtml(m.message)}</td>
                </tr>`).join("");
        }).catch(() => { body.innerHTML = '<tr><td colspan="5">' + SERVER_DOWN + "</td></tr>"; });
    }

    function loadUsers() {
        const body = document.getElementById("adminUsers");
        api("/auth/users").then(res => {
            if (!res.ok) { body.innerHTML = '<tr><td colspan="6">Could not load customers.</td></tr>'; return; }
            body.innerHTML = res.data.map(u => `
                <tr>
                    <td>${u.id}</td>
                    <td>${escapeHtml(formatDate(u.createdAt))}</td>
                    <td>${escapeHtml(u.fullName)}</td>
                    <td>${escapeHtml(u.email)}</td>
                    <td>${escapeHtml(u.phone || "")}</td>
                    <td>${escapeHtml(u.role)}</td>
                </tr>`).join("");
        }).catch(() => { body.innerHTML = '<tr><td colspan="6">' + SERVER_DOWN + "</td></tr>"; });
    }

    // offering rows in the add form
    function addOfferingRow() {
        const row = document.createElement("div");
        row.className = "offering-row";
        row.innerHTML = `
            <input type="text" class="off-title" placeholder="Item title (e.g. CV Typing)" maxlength="255">
            <input type="text" class="off-desc" placeholder="Short description" maxlength="1000">
            <input type="number" class="off-price" placeholder="Price (KES)" min="0" step="0.01" value="0">
            <button type="button" class="btn-small btn-danger remove-row" title="Remove">&times;</button>`;
        rows.appendChild(row);
    }
    document.getElementById("addOfferingBtn").addEventListener("click", addOfferingRow);
    rows.addEventListener("click", e => { if (e.target.closest(".remove-row")) e.target.closest(".offering-row").remove(); });
    addOfferingRow();

    // services list with delete
    function loadServices() {
        api("/services").then(res => {
            if (!res.ok) { list.textContent = "Could not load services."; return; }
            if (res.data.length === 0) { list.textContent = "No services yet. Add one using the form."; return; }
            list.innerHTML = res.data.map(s => `
                <div class="admin-list-item service-admin-item">
                    <div class="svc-head">
                        <div><strong>${escapeHtml(s.name)}</strong><small>${s.offerings.length} item(s) · ${escapeHtml(s.summary)}</small></div>
                        <button type="button" class="btn-small btn-danger delete-service" data-id="${s.id}" data-name="${escapeHtml(s.name)}">Delete</button>
                    </div>
                    <div class="svc-offers">
                    ${s.offerings.map(o=>`<div class="admin-price-row"><span>${escapeHtml(o.title)}</span><input type="number" min="0" step="0.01" class="edit-offering-price" data-slug="${escapeHtml(s.slug)}" data-title="${escapeHtml(o.title)}" value="${Number(o.price||0)}" aria-label="Price for ${escapeHtml(o.title)}"><button type="button" class="btn-small save-offering-price" data-slug="${escapeHtml(s.slug)}" data-title="${escapeHtml(o.title)}">Save</button></div>`).join("")}
                    </div>
                </div>`).join("");
        }).catch(() => { list.textContent = SERVER_DOWN; });
    }

    list.addEventListener("click", async function (event) {
        const priceBtn=event.target.closest(".save-offering-price");
        if(priceBtn){const row=priceBtn.parentElement, input=row.querySelector(".edit-offering-price");const res=await api("/services/"+encodeURIComponent(priceBtn.dataset.slug)+"/offering-price",{method:"PUT",body:JSON.stringify({title:priceBtn.dataset.title,price:Number(input.value)})});toast(res.ok?"Offering price saved.":((res.data&&res.data.message)||"Could not save price."),!res.ok);if(res.ok)loadServices();return;}
        const btn = event.target.closest(".delete-service");
        if (!btn) return;
        if (!confirm('Delete the service "' + btn.dataset.name + '"? Customers will no longer see it.')) return;
        const res = await api("/services/" + btn.dataset.id, { method: "DELETE" });
        toast(res.ok ? "Service deleted." : ((res.data && res.data.message) || "Could not delete."), !res.ok);
        loadServices();
    });

    // add service
    addServiceForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const offerings = [...rows.querySelectorAll(".offering-row")]
            .map(r => ({ title: r.querySelector(".off-title").value.trim(), description: r.querySelector(".off-desc").value.trim(), price: Number(r.querySelector(".off-price").value || 0) }))
            .filter(o => o.title);

        const button = addServiceForm.querySelector("button[type=submit]");
        button.disabled = true;
        try {
            const res = await api("/services", {
                method: "POST",
                body: JSON.stringify({
                    name: document.getElementById("svcName").value.trim(),
                    summary: document.getElementById("svcSummary").value.trim(),
                    intro: document.getElementById("svcIntro").value.trim(),
                    offerings
                })
            });
            if (res.ok) {
                toast("Service added.");
                addServiceForm.reset();
                rows.innerHTML = "";
                addOfferingRow();
                loadServices();
            } else {
                toast((res.data && res.data.message) || "Could not add the service.", true);
            }
        } catch (error) {
            toast(SERVER_DOWN, true);
        } finally {
            button.disabled = false;
        }
    });

    // orders
    function loadOrders() {
        api("/orders").then(res => {
            if (!res.ok) { ordersBody.innerHTML = '<tr><td colspan="10">Could not load orders.</td></tr>'; return; }
            if (res.data.length === 0) { ordersBody.innerHTML = '<tr><td colspan="10">No orders yet.</td></tr>'; return; }
            ordersBody.innerHTML = res.data.map(o => `
                <tr>
                    <td>${o.id}</td><td>${escapeHtml(formatDate(o.createdAt))}</td>
                    <td>${escapeHtml(o.customerName)}<br><small>${escapeHtml(o.customerEmail)}<br>${escapeHtml(o.customerPhone || "")}</small></td>
                    <td>${escapeHtml(o.serviceName)}<br><small>${escapeHtml(o.itemTitle)} x ${o.quantity}</small></td>
                    <td>${escapeHtml(o.bookingDate || "-")}<br>${escapeHtml(o.bookingTime || "-")}</td>
                    <td>KSh ${Number(o.totalPrice||0).toLocaleString()}</td>
                    <td>${escapeHtml(o.transactionCode || "Not submitted")}</td>
                    <td><select class="payment-select" data-id="${o.id}">${["UNPAID","SUBMITTED","PAID","REJECTED"].map(p=>`<option value="${p}" ${p===o.paymentStatus?"selected":""}>${p}</option>`).join("")}</select></td>
                    <td><select class="status-select status-${escapeHtml(o.status.toLowerCase())}" data-id="${o.id}">${STATUSES.map(st=>`<option value="${st}" ${st===o.status?"selected":""}>${statusLabel(st)}</option>`).join("")}</select></td>
                    <td><button type="button" class="btn-small order-documents-btn" data-id="${o.id}">View files</button></td>
                </tr>`).join("");
        }).catch(() => { ordersBody.innerHTML = '<tr><td colspan="10">' + SERVER_DOWN + "</td></tr>"; });
    }

    ordersBody.addEventListener("change", async function (event) {
        const sel = event.target.closest(".status-select");
        if (!sel) return;
        const res = await api("/orders/" + sel.dataset.id + "/status", { method: "PUT", body: JSON.stringify({ status: sel.value }) });
        toast(res.ok ? "Order updated." : ((res.data && res.data.message) || "Could not update."), !res.ok);
        loadOrders();
    });
    ordersBody.addEventListener("change", async function(event){
        const sel=event.target.closest(".payment-select"); if(!sel)return;
        const res=await api("/orders/"+sel.dataset.id+"/payment-status",{method:"PUT",body:JSON.stringify({paymentStatus:sel.value})});
        toast(res.ok?"Payment status updated.":((res.data&&res.data.message)||"Could not update payment status."),!res.ok);loadOrders();
    });

    async function downloadOrderDocument(orderId, doc) {
        const token = getToken();
        const response = await fetch(API + `/orders/${orderId}/documents/${doc.id}/download`, { headers: token ? { Authorization: "Bearer " + token } : {} });
        if (!response.ok) { toast("Document download failed.", true); return; }
        const blob = await response.blob(), url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url; a.download = doc.originalFilename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // Tap-friendly file chooser (replaces the old typed-number prompt)
    function openDocumentChooser(orderId, docs) {
        const overlay = document.createElement("div");
        overlay.className = "modal-overlay";
        overlay.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
            <h2>Order #${escapeHtml(orderId)} files</h2>
            <p class="modal-sub">Tap a file to download it.</p>
            <ul class="file-pick-list">${docs.map((d, i) => `<li><button type="button" data-i="${i}"><span class="file-name">${escapeHtml(d.originalFilename)}</span><small>${(d.sizeBytes / 1024 / 1024).toFixed(2)} MB</small></button></li>`).join("")}</ul>
            <button type="button" class="btn-cancel">Close</button></div>`;
        document.body.appendChild(overlay);
        const close = () => overlay.remove();
        overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
        overlay.querySelector(".btn-cancel").addEventListener("click", close);
        overlay.querySelector(".file-pick-list").addEventListener("click", async e => {
            const b = e.target.closest("button[data-i]");
            if (!b) return;
            b.disabled = true;
            try { await downloadOrderDocument(orderId, docs[Number(b.dataset.i)]); } catch (err) { toast("Could not download the document.", true); }
            b.disabled = false;
        });
    }

    ordersBody.addEventListener("click", async function (event) {
        const btn = event.target.closest(".order-documents-btn");
        if (!btn) return;
        btn.disabled = true;
        try {
            const res = await api(`/orders/${btn.dataset.id}/documents`);
            if (!res.ok) { toast((res.data && res.data.message) || "Could not load order documents.", true); return; }
            if (!res.data.length) { toast(`Order #${btn.dataset.id} has no uploaded documents.`); return; }
            openDocumentChooser(btn.dataset.id, res.data);
        } catch (err) { toast("Could not load the documents.", true); }
        finally { btn.disabled = false; }
    });

    // Booking availability and payment settings (admin)
    const bookingForm=document.getElementById("bookingSettingsForm");
    if(bookingForm){
      api("/booking-settings").then(r=>{if(!r.ok)return;const c=r.data;
        document.querySelectorAll('input[name="bookingDay"]').forEach(cb=>cb.checked=String(c.availableDays||"").split(",").includes(cb.value));
        document.getElementById("bookingOpen").value=c.openingTime||"09:00";document.getElementById("bookingClose").value=c.closingTime||"17:00";document.getElementById("bookingSlot").value=c.slotMinutes||30;document.getElementById("bookingBlocked").value=c.blockedDates||"";
        document.getElementById("paymentType").value=c.paymentType||"TILL";document.getElementById("paymentTill").value=c.tillNumber||"";document.getElementById("paymentPaybill").value=c.paybillNumber||"";document.getElementById("paymentAccount").value=c.accountNumber||"";document.getElementById("paymentPochi").value=c.pochiNumber||"";document.getElementById("paymentName").value=c.paymentName||"";
      });
      bookingForm.addEventListener("submit",async e=>{e.preventDefault();const days=[...document.querySelectorAll('input[name="bookingDay"]:checked')].map(cb=>cb.value);if(!days.length){toast("Select at least one available day.",true);return;}
        const payload={availableDays:days.join(","),openingTime:document.getElementById("bookingOpen").value,closingTime:document.getElementById("bookingClose").value,slotMinutes:Number(document.getElementById("bookingSlot").value),blockedDates:document.getElementById("bookingBlocked").value.split(",").map(x=>x.trim()).filter(Boolean).join(","),paymentType:document.getElementById("paymentType").value,tillNumber:document.getElementById("paymentTill").value.trim(),paybillNumber:document.getElementById("paymentPaybill").value.trim(),accountNumber:document.getElementById("paymentAccount").value.trim(),pochiNumber:document.getElementById("paymentPochi").value.trim(),paymentName:document.getElementById("paymentName").value.trim()};
        const r=await api("/booking-settings",{method:"PUT",body:JSON.stringify(payload)});toast(r.ok?"Booking and payment settings saved.":((r.data&&r.data.message)||"Could not save settings."),!r.ok);
      });
    }

    loadServices();
    loadOrders();
    loadMessages();

    // Poll admin-only endpoints every 25 seconds. First poll creates a baseline,
    // so existing records are not announced as brand-new notifications.
    async function pollForNewActivity() {
        if (pollBusy || !document.body.classList.contains("auth-ok")) return;
        pollBusy = true;
        try {
            const [ordersRes, messagesRes] = await Promise.all([api("/orders"), api("/contact")]);
            if (ordersRes.ok) {
                const ids = ordersRes.data.map(o => String(o.id));
                if (knownOrderIds !== null) {
                    const fresh = ordersRes.data.filter(o => !knownOrderIds.has(String(o.id)));
                    if (fresh.length) {
                        unreadOrders += fresh.length;
                        updateNotificationBadges();
                        fresh.forEach(o => browserAlert("New service order", `${o.customerName || "Client"} ordered ${o.serviceName || "a service"} (${o.itemTitle || "item"})`));
                        toast(fresh.length === 1 ? "New customer order received!" : `${fresh.length} new orders received!`);
                        loadOrders();
                    }
                }
                knownOrderIds = new Set(ids);
            }
            if (messagesRes.ok) {
                const ids = messagesRes.data.map(m => String(m.id));
                if (knownMessageIds !== null) {
                    const fresh = messagesRes.data.filter(m => !knownMessageIds.has(String(m.id)));
                    if (fresh.length) {
                        unreadMessages += fresh.length;
                        updateNotificationBadges();
                        fresh.forEach(m => browserAlert("New customer message", `${m.name || "Client"}: ${(m.message || "").slice(0, 140)}`));
                        toast(fresh.length === 1 ? "New customer message received!" : `${fresh.length} new messages received!`);
                        loadMessages();
                    }
                }
                knownMessageIds = new Set(ids);
            }
        } catch (e) { /* silently retry on the next interval */ }
        finally { pollBusy = false; }
    }
    updateNotificationBadges();
    pollForNewActivity();
    const notificationPollTimer = window.setInterval(pollForNewActivity, 25000);
    window.addEventListener("beforeunload", () => window.clearInterval(notificationPollTimer));
}


/* ---------- Contact form ---------- */

const contactForm = document.getElementById("contactForm");

if (contactForm) {
    contactForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const button = contactForm.querySelector("button[type=submit]");
        button.disabled = true;

        try {
            const res = await api("/contact", {
                method: "POST",
                body: JSON.stringify({
                    name: document.getElementById("name").value.trim(),
                    email: document.getElementById("email").value.trim(),
                    phone: document.getElementById("phone").value.trim(),
                    message: document.getElementById("message").value.trim()
                })
            });

            if (res.ok) {
                toast((res.data && res.data.message) || "Thank you! Your message has been received.");
                contactForm.reset();
            } else {
                toast((res.data && res.data.message) || "Could not send your message.", true);
            }
        } catch (error) {
            toast(SERVER_DOWN, true);
            console.error(error);
        } finally {
            button.disabled = false;
        }
    });
}


/* ---------- Registration form ---------- */

const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const fullName = document.getElementById("fullName").value.trim();
        const email = document.getElementById("registerEmail").value.trim();
        const phone = document.getElementById("registerPhone").value.trim();
        const password = document.getElementById("registerPassword").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        if (password !== confirmPassword) {
            toast("Passwords do not match.", true);
            return;
        }

        if (password.length < 8) {
            toast("Password must be at least 8 characters.", true);
            return;
        }

        const button = registerForm.querySelector("button[type=submit]");
        button.disabled = true;

        try {
            const res = await api("/auth/register", {
                method: "POST",
                body: JSON.stringify({ fullName, email, password, phone })
            });

            if (res.ok) {
                toast((res.data && res.data.message) || "Registration successful! Redirecting to login...");
                setTimeout(() => { window.location.href = "login.html"; }, 1500);
            } else {
                toast((res.data && res.data.message) || "Registration failed.", true);
            }
        } catch (error) {
            toast(SERVER_DOWN, true);
            console.error(error);
        } finally {
            button.disabled = false;
        }
    });
}


/* ---------- Login form ---------- */

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const remember = document.getElementById("remember").checked;

        const button = loginForm.querySelector("button[type=submit]");
        button.disabled = true;

        try {
            const res = await api("/auth/login", {
                method: "POST",
                body: JSON.stringify({ email, password })
            });

            if (res.ok) {
                saveSession(res.data.token, res.data.user, remember);
                // Admins go to the dashboard; customers go back to where they were headed.
                window.location.href = isAdmin(res.data.user) ? "admin.html" : (safeNext() || "services.html");
            } else {
                toast((res.data && res.data.message) || "Login failed.", true);
            }
        } catch (error) {
            toast(SERVER_DOWN, true);
            console.error(error);
        } finally {
            button.disabled = false;
        }
    });
}


/* ---------- Admin login form (admin-login.html) ---------- */

const adminLoginForm = document.getElementById("adminLoginForm");

if (adminLoginForm) {
    adminLoginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const button = adminLoginForm.querySelector("button[type=submit]");
        button.disabled = true;

        try {
            const res = await api("/auth/admin-login", {
                method: "POST",
                body: JSON.stringify({
                    email: document.getElementById("adminEmail").value.trim(),
                    password: document.getElementById("adminPassword").value
                })
            });

            if (res.ok) {
                saveSession(res.data.token, res.data.user, false);
                window.location.href = "admin.html";
            } else {
                toast((res.data && res.data.message) || "Admin login failed.", true);
            }
        } catch (error) {
            toast(SERVER_DOWN, true);
            console.error(error);
        } finally {
            button.disabled = false;
        }
    });
}



/* ---------- Forgot password form (forgot-password.html) ---------- */

const forgotForm = document.getElementById("forgotForm");

if (forgotForm) {
    forgotForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const note = document.getElementById("forgotNote");
        const button = forgotForm.querySelector("button[type=submit]");
        button.disabled = true;
        note.hidden = true;
        note.classList.remove("form-note-error");

        try {
            const res = await api("/auth/forgot-password", {
                method: "POST",
                body: JSON.stringify({ email: document.getElementById("forgotEmail").value.trim() })
            });
            note.textContent = (res.data && res.data.message) || "Something went wrong. Please try again.";
            if (!res.ok) note.classList.add("form-note-error");
            note.hidden = false;
        } catch (error) {
            note.textContent = SERVER_DOWN;
            note.classList.add("form-note-error");
            note.hidden = false;
            console.error(error);
        } finally {
            button.disabled = false;
        }
    });
}


/* ---------- Reset password form (reset-password.html) ---------- */

const resetForm = document.getElementById("resetForm");

if (resetForm) {
    const resetToken = new URLSearchParams(location.search).get("token");
    const resetNote = document.getElementById("resetNote");
    const showResetNote = (text, isError) => {
        resetNote.textContent = text;
        resetNote.classList.toggle("form-note-error", !!isError);
        resetNote.hidden = false;
    };

    if (!resetToken) {
        showResetNote("This reset link is incomplete. Please request a new one.", true);
        resetForm.querySelector("button[type=submit]").disabled = true;
    }

    resetForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const password = document.getElementById("newPassword").value;
        const confirm = document.getElementById("confirmNewPassword").value;

        if (password !== confirm) { showResetNote("Passwords do not match.", true); return; }
        if (password.length < 8) { showResetNote("Password must be at least 8 characters.", true); return; }

        const button = resetForm.querySelector("button[type=submit]");
        button.disabled = true;

        try {
            const res = await api("/auth/reset-password", {
                method: "POST",
                body: JSON.stringify({ token: resetToken, password })
            });
            if (res.ok) {
                clearSession();
                showResetNote((res.data && res.data.message) || "Password reset. Redirecting to login...", false);
                setTimeout(() => { window.location.href = "login.html"; }, 2000);
                return;
            }
            showResetNote((res.data && res.data.message) || "Could not reset your password.", true);
        } catch (error) {
            showResetNote(SERVER_DOWN, true);
            console.error(error);
        }
        button.disabled = false;
    });
}

   