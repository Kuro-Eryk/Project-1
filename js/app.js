// File chính: đăng nhập, điều hướng, 5 màn nội bộ tuần 3.
// Tính năng bản full nằm ở js/full.js. Dữ liệu chỉ lưu trên Supabase.
let supabaseClient = null;
let currentUser = null;
let currentProfile = null;
let projects = [];
let assessments = [];
let evidenceGrades = [];
let myInvites = [];
let invitedProjects = [];
let portfolioData = null;
let myNotifications = [];
let notificationChannel = null;
let editingProjectId = null;
let recoveryMode = false;
let savingProject = false;
let pendingAvatarUrl = "";

function showMessage(text, type) {
  const box = document.getElementById("message");
  const messageType = type || (/^(Đã|Đăng ký xong)/.test(text) ? "success"
    : /(không|thất bại|thiếu|hãy|chưa|cần|vui lòng)/i.test(text) ? "error" : "info");
  box.textContent = text;
  box.classList.remove("hidden", "message-hide");
  box.className = "message message-" + messageType;
  box.setAttribute("role", messageType === "error" ? "alert" : "status");
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(function () {
    box.classList.add("message-hide");
    setTimeout(function () { box.classList.add("hidden"); }, 450);
  }, messageType === "error" ? 8000 : 4000);
}

function showProjectMessage(text) {
  const box = document.getElementById("projectFormMessage");
  box.textContent = text;
  box.classList.remove("hidden");
  box.scrollIntoView({ behavior: "smooth", block: "center" });
}

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(function (screen) {
    screen.classList.toggle("hidden", screen.id !== screenId);
  });
  updateTopbar();
}

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(function (page) {
    page.classList.toggle("hidden", page.id !== pageId);
  });
  document.querySelectorAll(".sidebar [data-page]").forEach(function (button) {
    const active = button.dataset.page === pageId;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function updateTopbar() {
  const loggedIn = Boolean(currentUser);
  document.getElementById("topLoginButton").classList.toggle("hidden", loggedIn);
  document.getElementById("topRegisterButton").classList.toggle("hidden", loggedIn);
  document.getElementById("topAppButton").classList.toggle("hidden", !loggedIn);
  document.getElementById("landingAccountButton").classList.toggle("hidden", !loggedIn);
  document.getElementById("landingCtaSection").classList.toggle("hidden", loggedIn);
  document.querySelectorAll(".landing-guest-button").forEach(function (button) {
    button.classList.toggle("hidden", loggedIn);
  });
  if (loggedIn && currentProfile) {
    const displayName = currentProfile.display_name || currentUser.email;
    document.getElementById("topAccountName").textContent = displayName;
    renderAvatarInto(document.getElementById("topAvatar"),
      displayName, currentProfile.avatar_url);
  }
}

// Sáng / tối, không lưu lựa chọn
const themeButton = document.getElementById("themeButton");
function syncThemeButton() {
  const isDark = document.body.classList.contains("dark");
  themeButton.setAttribute("aria-pressed", String(isDark));
  themeButton.setAttribute("aria-label", isDark
    ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối");
}
if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
  document.body.classList.add("dark");
}
syncThemeButton();
themeButton.onclick = function () {
  themeButton.classList.remove("theme-spin");
  void themeButton.offsetWidth;
  themeButton.classList.add("theme-spin");
  document.body.classList.toggle("dark");
  syncThemeButton();
};

function setAuthMode(mode) {
  const isRegister = mode === "register";
  document.getElementById("registerFields").classList.toggle("hidden", !isRegister);
  document.getElementById("authTitle").textContent = isRegister
    ? "Đăng ký Spider Web" : "Đăng nhập Spider Web";
  document.getElementById("authIntro").textContent = isRegister
    ? "Tạo tài khoản sinh viên hoặc giảng viên để bắt đầu với Spider Web."
    : "Đăng nhập để quản lý đồ án và xem mạng nhện kỹ năng.";
  document.getElementById("authTabs").dataset.mode = isRegister ? "register" : "login";
  document.getElementById("loginTabButton").classList.toggle("active", !isRegister);
  document.getElementById("registerTabButton").classList.toggle("active", isRegister);
  document.getElementById("loginTabButton").setAttribute("aria-selected", String(!isRegister));
  document.getElementById("registerTabButton").setAttribute("aria-selected", String(isRegister));
  document.getElementById("forgotRow").classList.toggle("hidden", isRegister);
  document.getElementById("loginButton").classList.toggle("hidden", isRegister);
  document.getElementById("registerButton").classList.toggle("hidden", !isRegister);
  const authScreen = document.getElementById("authScreen");
  authScreen.classList.remove("auth-slide-left", "auth-slide-right");
  void authScreen.offsetWidth;
  authScreen.classList.add(isRegister ? "auth-slide-right" : "auth-slide-left");
}

function homeHash() {
  if (!currentUser) return "#/";
  return isLecturer() ? "#/invited" : "#/dashboard";
}

// Supabase gửi type trong callback: recovery là quên mật khẩu,
// signup/email là xác nhận email đăng ký. Không suy ra recovery
// chỉ vì callback có access_token.
function authCallbackType() {
  const hashText = window.location.hash.replace(/^#\/?/, "");
  const hashParams = new URLSearchParams(hashText);
  const searchParams = new URLSearchParams(window.location.search);
  return hashParams.get("type") || searchParams.get("type") || "";
}

function isAuthCallback() {
  const callbackType = authCallbackType();
  return Boolean(callbackType)
    || window.location.hash.includes("access_token=")
    || new URLSearchParams(window.location.search).has("code");
}

// Điều hướng bằng hash để link hồ sơ/đồ án/portfolio mở trực tiếp
// trên hosting tĩnh như Vercel, không cần server framework.
function routeFromHash() {
  const hash = window.location.hash || "#/";

  // Chỉ callback type=recovery mới là link đặt lại mật khẩu.
  // Callback xác nhận email cũng có access_token nhưng phải vào app,
  // không được hiện ô nhập mật khẩu mới.
  if (authCallbackType() === "recovery") {
    recoveryMode = true;
    setAuthMode("login");
    showScreen("authScreen");
    document.getElementById("newPasswordBox").classList.remove("hidden");
    showMessage("Nhập mật khẩu mới rồi bấm Đặt mật khẩu mới.");
    return;
  }
  if (isAuthCallback()) {
    recoveryMode = false;
    document.getElementById("newPasswordBox").classList.add("hidden");
    if (currentUser) {
      showScreen("appScreen");
      showPage(isLecturer() ? "invitedPage" : "dashboardPage");
    } else {
      showScreen("landingScreen");
    }
    return;
  }

  if (!supabaseClient) {
    if (hash === "#/login" || hash === "#/register") {
      setAuthMode(hash === "#/register" ? "register" : "login");
      showScreen("authScreen");
    } else {
      showScreen("landingScreen");
    }
    return;
  }

  if (hash === "#/" || hash === "#") {
    // Đã đăng nhập vẫn xem được trang đầu; nút Tài khoản đưa về khu vực riêng.
    showScreen("landingScreen");
    return;
  }
  if (hash === "#/login" || hash === "#/register") {
    if (currentUser && !recoveryMode) {
      window.location.hash = homeHash();
      return;
    }
    setAuthMode(hash === "#/register" ? "register" : "login");
    showScreen("authScreen");
    return;
  }

  const profileMatch = hash.match(/^#\/profile\/([0-9a-fA-F-]{36})$/);
  if (profileMatch) {
    showScreen("publicProfileScreen");
    renderPublicProfile(profileMatch[1]);
    return;
  }
  const projectMatch = hash.match(/^#\/project\/([0-9a-fA-F-]{36})$/);
  if (projectMatch) {
    showScreen("projectDetailScreen");
    renderProjectDetail(projectMatch[1]);
    return;
  }
  const portfolioMatch = hash.match(/^#\/portfolio\/([A-Za-z0-9_-]+)$/);
  if (portfolioMatch) {
    showScreen("portfolioScreen");
    renderPortfolio(portfolioMatch[1]);
    return;
  }

  const internalPages = {
    "#/dashboard": "dashboardPage",
    "#/projects": "projectsPage",
    "#/add": "projectFormPage",
    "#/invited": "invitedPage",
    "#/search": "searchPage",
    "#/profile": "profilePage",
    "#/notifications": "notificationsPage",
    "#/admin": "adminPage",
  };
  const searchMatch = hash.match(/^#\/search\/(.+)$/);
  if (internalPages[hash] || searchMatch) {
    if (!currentUser) {
      setAuthMode("login");
      showScreen("authScreen");
      showMessage("Đăng nhập để vào khu vực này. Hồ sơ công khai, đồ án công khai và portfolio vẫn mở trực tiếp bằng link.");
      return;
    }
    const pageId = searchMatch ? "searchPage" : internalPages[hash];
    if (pageId === "adminPage" && !(currentProfile && currentProfile.is_admin)) {
      window.location.hash = homeHash();
      showMessage("Bạn không có quyền truy cập khu vực quản trị.");
      return;
    }
    if (isLecturer() && ["dashboardPage", "projectsPage", "projectFormPage"].includes(pageId)) {
      window.location.hash = "#/invited";
      return;
    }
    showScreen("appScreen");
    showPage(pageId);
    if (searchMatch) {
      const keyword = decodeURIComponent(searchMatch[1]);
      document.getElementById("searchInput").value = keyword;
      searchProfiles(keyword);
    }
    return;
  }

  showScreen("landingScreen");
}

function startApp() {
  buildSkillCheckboxes();
  addEvidenceRow();
  bindEvents();
  bindFullEvents();
  window.addEventListener("hashchange", routeFromHash);

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    const errorBox = document.getElementById("configError");
    errorBox.textContent = "Chưa cấu hình Supabase. Hãy điền SUPABASE_URL và SUPABASE_ANON_KEY trong js/config.js rồi tải lại trang.";
    errorBox.classList.remove("hidden");
    routeFromHash();
    return;
  }

  // Supabase Auth tự lưu phiên đăng nhập theo mặc định,
  // reload trang không bị đăng xuất. Code tự viết không lưu dữ liệu ở trình duyệt.
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  supabaseClient.auth.onAuthStateChange(function (event) {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      setAuthMode("login");
      showScreen("authScreen");
      document.getElementById("newPasswordBox").classList.remove("hidden");
      showMessage("Nhập mật khẩu mới rồi bấm Đặt mật khẩu mới.");
    }
  });

  supabaseClient.auth.getSession().then(async function (result) {
    const session = result.data.session;
    if (session && !recoveryMode && authCallbackType() !== "recovery") {
      await afterLogin(session.user);
    } else {
      if (session) currentUser = session.user;
      routeFromHash();
    }
  });
}

function buildSkillCheckboxes() {
  const box = document.getElementById("projectSkills");
  box.innerHTML = "";
  for (const skill of SKILLS) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = skill;
    checkbox.onchange = function () {
      const checked = document.querySelectorAll("#projectSkills input:checked");
      if (checked.length > 3) {
        checkbox.checked = false;
        showProjectMessage("Mỗi đồ án chỉ chọn tối đa 3 kỹ năng. Bỏ chọn một kỹ năng trước đã.");
      }
    };
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(skill));
    box.appendChild(label);
  }
}

function makeField(labelText, input) {
  const label = document.createElement("label");
  label.textContent = labelText;
  label.appendChild(input);
  return label;
}

function makeEvidenceId() {
  if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
  // Trình duyệt cũ: tự tạo chuỗi đúng dạng UUID để database nhận.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (letter) {
    const random = Math.floor(Math.random() * 16);
    const value = letter === "x" ? random : (random % 4) + 8;
    return value.toString(16);
  });
}

function addEvidenceRow(evidence) {
  const item = evidence || { url: "", description: "", skill: SKILLS[0], selfScore: 2 };
  const row = document.createElement("div");
  row.className = "evidence card";
  row.dataset.evidenceId = item.id || makeEvidenceId();

  const urlInput = document.createElement("input");
  urlInput.className = "evidence-url";
  urlInput.placeholder = "https://...";
  urlInput.value = item.url || "";

  const descriptionInput = document.createElement("textarea");
  descriptionInput.className = "evidence-description";
  descriptionInput.rows = 2;
  descriptionInput.value = item.description || "";

  const skillSelect = document.createElement("select");
  skillSelect.className = "evidence-skill";
  for (const skill of SKILLS) {
    const option = document.createElement("option");
    option.textContent = skill;
    option.selected = skill === item.skill;
    skillSelect.appendChild(option);
  }

  const scoreSelect = document.createElement("select");
  scoreSelect.className = "evidence-score";
  for (const score of [0, 1, 2, 3]) {
    const option = document.createElement("option");
    option.value = score;
    option.textContent = score + " - Tự khai";
    option.selected = score === Number(item.selfScore);
    scoreSelect.appendChild(option);
  }

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "secondary";
  removeButton.textContent = "Xóa minh chứng";
  removeButton.onclick = function () { row.remove(); };

  row.appendChild(makeField("Link minh chứng", urlInput));
  row.appendChild(makeField("Bạn đã làm phần nào trong link này?", descriptionInput));
  row.appendChild(makeField("Kỹ năng", skillSelect));
  row.appendChild(makeField("Điểm Tự khai (0-3)", scoreSelect));
  row.appendChild(removeButton);
  document.getElementById("evidenceList").appendChild(row);
}

function readEvidenceRows() {
  const list = [];
  document.querySelectorAll(".evidence").forEach(function (row) {
    list.push({
      id: row.dataset.evidenceId || makeEvidenceId(),
      url: row.querySelector(".evidence-url").value.trim(),
      description: row.querySelector(".evidence-description").value.trim(),
      skill: row.querySelector(".evidence-skill").value,
      selfScore: Number(row.querySelector(".evidence-score").value),
    });
  });
  return list;
}

async function loadData() {
  const profileResult = await supabaseClient.from("profiles")
    .select("*").eq("id", currentUser.id).single();
  const projectResult = await supabaseClient.from("projects").select("*")
    .eq("user_id", currentUser.id).order("created_at", { ascending: false });
  const assessmentResult = await supabaseClient.from("skill_assessments").select("*")
    .eq("user_id", currentUser.id);
  const gradeResult = await supabaseClient.rpc("get_my_evidence_grades");
  const inviteResult = await supabaseClient.rpc("get_my_invites");
  const portfolioResult = await supabaseClient.rpc("get_my_portfolio");
  const notificationResult = await supabaseClient.rpc("get_my_notifications");

  let invitedResult = { data: [], error: null };
  const acceptedProjectIds = (inviteResult.data || [])
    .filter(function (invite) { return invite.status === "accepted"; })
    .map(function (invite) { return invite.project_id; });
  if (!inviteResult.error && acceptedProjectIds.length > 0) {
    invitedResult = await supabaseClient.from("projects").select("*")
      .in("id", acceptedProjectIds).order("created_at", { ascending: false });
  }

  const error = profileResult.error || projectResult.error || assessmentResult.error
    || gradeResult.error || inviteResult.error || portfolioResult.error
    || notificationResult.error || invitedResult.error;
  if (error) {
    showMessage("Tải dữ liệu thất bại: " + error.message
      + ". Dữ liệu đang hiển thị được giữ nguyên, hãy thử tải lại.");
    return false;
  }

  currentProfile = profileResult.data;
  projects = projectResult.data || [];
  assessments = assessmentResult.data || [];
  evidenceGrades = gradeResult.data || [];
  myInvites = inviteResult.data || [];
  invitedProjects = invitedResult.data || [];
  portfolioData = portfolioResult.data || null;
  myNotifications = notificationResult.data || [];

  document.getElementById("userName").textContent = currentProfile.display_name || currentUser.email;
  renderAvatarInto(document.getElementById("sidebarAvatar"),
    currentProfile.display_name || currentUser.email, currentProfile.avatar_url);
  document.getElementById("userRole").textContent = (isLecturer()
    ? (currentProfile.lecturer_verified ? "Giảng viên đã xác thực" : "Giảng viên chờ xác thực")
    : "Sinh viên") + (currentProfile.is_admin ? " · Quản trị viên" : "");
  document.querySelectorAll("[data-student-only]").forEach(function (element) {
    element.classList.toggle("hidden", isLecturer());
  });

  renderDashboard();
  renderProjects();
  renderProfile();
  renderInvited();
  renderNotifications();
  renderAdminPage();
  renderPortfolioManager();
  document.getElementById("adminNavButton").classList.toggle("hidden", !currentProfile.is_admin);
  const unreadCount = myNotifications.filter(function (item) { return !item.is_read; }).length;
  document.getElementById("notificationsNavButton").lastElementChild.textContent = unreadCount
    ? "Thông báo (" + unreadCount + ")" : "Thông báo";
  updateTopbar();
  return true;
}

function renderDashboard() {
  const results = calculateSkills(projects, evidenceGrades);
  drawSpiderChart(document.getElementById("spiderChart"), results);
  const list = document.getElementById("skillList");
  list.innerHTML = "";
  for (const item of results) {
    const saved = assessments.find(function (row) { return row.skill === item.skill; });
    const confirmedText = saved && saved.confirmed_level !== null
      ? "Đã xác nhận: " + LEVEL_NAMES[saved.confirmed_level] : "Chưa xác nhận";
    const card = document.createElement("div");
    card.className = "card row skill-card";
    const name = document.createElement("strong");
    name.textContent = item.skill;
    const proposed = document.createElement("span");
    proposed.textContent = "Đề xuất: " + LEVEL_NAMES[item.level];
    const badge = document.createElement("span");
    badge.className = "badge level-" + item.level;
    badge.textContent = LEVEL_NAMES[item.level];
    const confirmed = document.createElement("span");
    confirmed.textContent = confirmedText;
    const button = document.createElement("button");
    button.textContent = "Xác nhận mức đề xuất";
    button.onclick = async function () {
      const result = await supabaseClient.from("skill_assessments").upsert({
        user_id: currentUser.id,
        skill: item.skill,
        proposed_level: item.level,
        confirmed_level: item.level,
      }, { onConflict: "user_id,skill" });
      if (result.error) return showMessage(result.error.message);
      showMessage("Đã xác nhận mức cho " + item.skill);
      loadData();
    };
    card.appendChild(name);
    card.appendChild(proposed);
    card.appendChild(badge);
    card.appendChild(confirmed);
    card.appendChild(button);
    list.appendChild(card);
  }
  const weakest = results.slice().sort(function (a, b) { return a.score - b.score; })[0];
  document.getElementById("suggestionText").textContent =
    "Kỹ năng cần cải thiện nhất: " + weakest.skill + " (" + LEVEL_NAMES[weakest.level]
    + "). Hãy thêm đồ án Công khai + Hoàn chỉnh kèm minh chứng hợp lệ cho kỹ năng này.";
}

function renderProjects() {
  const list = document.getElementById("projectList");
  list.innerHTML = "";
  if (projects.length === 0) {
    list.appendChild(makeElement("p", "Chưa có đồ án nào.", "empty-state"));
  }
  for (const project of projects) {
    const card = makeProjectCard(project);
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "secondary";
    editButton.textContent = "Sửa";
    editButton.onclick = function () {
      fillProjectForm(project);
      window.location.hash = "#/add";
      showScreen("appScreen");
      showPage("projectFormPage");
    };
    card.appendChild(editButton);
    list.appendChild(card);
  }
}

function fillProjectForm(project) {
  editingProjectId = project.id;
  document.getElementById("formTitle").textContent = "Sửa đồ án";
  document.getElementById("projectName").value = project.name;
  document.getElementById("projectSubject").value = project.subject || "";
  document.getElementById("projectDescription").value = project.description || "";
  document.getElementById("projectRole").value = project.role || "";
  document.getElementById("projectStatus").value = project.status;
  document.getElementById("projectVisibility").value = project.visibility || "private";
  document.querySelectorAll("#projectSkills input").forEach(function (box) {
    box.checked = (project.skills || []).includes(box.value);
  });
  document.getElementById("evidenceList").innerHTML = "";
  (project.evidence || []).forEach(addEvidenceRow);
  if (!project.evidence || project.evidence.length === 0) addEvidenceRow();
  document.getElementById("deleteProjectButton").classList.remove("hidden");
}

function clearProjectForm() {
  editingProjectId = null;
  document.getElementById("formTitle").textContent = "Thêm đồ án";
  document.getElementById("projectForm").reset();
  document.getElementById("projectStatus").value = "draft";
  document.getElementById("projectVisibility").value = "private";
  document.getElementById("evidenceList").innerHTML = "";
  addEvidenceRow();
  document.getElementById("deleteProjectButton").classList.add("hidden");
}

function renderAvatarEditor() {
  const displayName = document.getElementById("profileName").value.trim()
    || (currentProfile && currentProfile.display_name) || "";
  renderAvatarInto(document.getElementById("profileAvatarPreview"),
    displayName, pendingAvatarUrl);
  document.getElementById("removeAvatarButton").disabled = !pendingAvatarUrl;
}

function renderProfile() {
  if (!currentProfile) return;
  pendingAvatarUrl = currentProfile.avatar_url || "";
  document.getElementById("profileAvatarUrl").value =
    pendingAvatarUrl.startsWith("https://") ? pendingAvatarUrl : "";
  document.getElementById("profileAvatarFile").value = "";
  document.getElementById("avatarEditorNote").textContent = pendingAvatarUrl
    ? "Ảnh hiện tại đang được dùng. Chọn ảnh khác hoặc xóa rồi bấm Lưu hồ sơ."
    : "Chưa có ảnh thì Spider Web hiện chữ cái đầu của tên.";
  document.getElementById("profileName").value = currentProfile.display_name || "";
  document.getElementById("profileEmail").value = currentUser.email;
  document.getElementById("profileGithub").value = currentProfile.github_url || "";
  document.getElementById("profileLinkedin").value = currentProfile.linkedin_url || "";
  document.getElementById("profilePortfolio").value = currentProfile.portfolio_url || "";
  document.getElementById("profileSchool").value = currentProfile.school_name || "";
  document.getElementById("profileLecturerCode").value = currentProfile.lecturer_code || "";
  document.getElementById("lecturerProfileFields").classList.toggle("hidden", !isLecturer());
  document.getElementById("profileRoleText").textContent = isLecturer()
    ? (currentProfile.lecturer_verified
      ? "Tài khoản giảng viên đã được quản trị viên xác thực."
      : "Tài khoản giảng viên đang chờ quản trị viên xác thực; chưa chấm điểm được.")
    : "Tài khoản sinh viên.";
  renderAvatarEditor();
}

// Cắt giữa ảnh thành hình vuông, thu về 256px và nén JPEG.
// Nhờ vậy avatar lưu trong profiles vẫn nhỏ, không cần Storage riêng.
async function makeSmallAvatarDataUrl(file) {
  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise(function (resolve, reject) {
      image.onload = resolve;
      image.onerror = reject;
      image.src = imageUrl;
    });
    const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
    if (!cropSize) throw new Error("Ảnh không đọc được.");
    let outputSize = 256;
    let quality = 0.86;
    let dataUrl = "";
    while (outputSize >= 128) {
      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const context = canvas.getContext("2d");
      context.drawImage(image,
        (image.naturalWidth - cropSize) / 2,
        (image.naturalHeight - cropSize) / 2,
        cropSize, cropSize, 0, 0, outputSize, outputSize);
      dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length <= AVATAR_MAX_LENGTH) return dataUrl;
      outputSize -= 64;
      quality -= 0.12;
    }
    throw new Error("Ảnh sau khi nén vẫn quá lớn, hãy chọn ảnh khác.");
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function bindAvatarEditor() {
  const fileInput = document.getElementById("profileAvatarFile");
  const urlInput = document.getElementById("profileAvatarUrl");
  const note = document.getElementById("avatarEditorNote");

  fileInput.onchange = async function () {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      fileInput.value = "";
      return showMessage("Ảnh đại diện chỉ nhận PNG, JPG hoặc WebP.");
    }
    if (file.size > 5 * 1024 * 1024) {
      fileInput.value = "";
      return showMessage("Ảnh đại diện tối đa 5 MB trước khi nén.");
    }
    try {
      pendingAvatarUrl = await makeSmallAvatarDataUrl(file);
      urlInput.value = "";
      note.textContent = "Đã xem trước ảnh mới. Bấm Lưu hồ sơ để áp dụng.";
      renderAvatarEditor();
    } catch (error) {
      fileInput.value = "";
      showMessage(error.message || "Không đọc được ảnh đại diện.");
    }
  };

  urlInput.oninput = function () {
    pendingAvatarUrl = urlInput.value.trim();
    note.textContent = pendingAvatarUrl
      ? "Đang xem trước link ảnh. Bấm Lưu hồ sơ để áp dụng."
      : "Chưa có ảnh thì Spider Web hiện chữ cái đầu của tên.";
    renderAvatarEditor();
  };

  document.getElementById("removeAvatarButton").onclick = function () {
    pendingAvatarUrl = "";
    fileInput.value = "";
    urlInput.value = "";
    note.textContent = "Đã bỏ ảnh trong bản xem trước. Bấm Lưu hồ sơ để xóa hẳn.";
    renderAvatarEditor();
  };
  document.getElementById("profileName").oninput = renderAvatarEditor;
}

function failAfterLogin() {
  // Hồ sơ/dữ liệu chưa tải được thì không coi như đã vào app.
  currentUser = null;
  currentProfile = null;
  recoveryMode = false;
  setAuthMode("login");
  showScreen("authScreen");
  return false;
}

async function afterLogin(user) {
  currentUser = user;
  // Chỉ tạo hồ sơ lần đầu. Đăng nhập lại không ghi đè tên/link đã sửa ở màn Hồ sơ.
  const oldProfile = await supabaseClient.from("profiles")
    .select("id").eq("id", user.id).maybeSingle();
  if (oldProfile.error) {
    showMessage(oldProfile.error.message);
    return failAfterLogin();
  }
  if (!oldProfile.data) {
    const metadata = user.user_metadata || {};
    const accountType = metadata.account_type === "lecturer" ? "lecturer" : "student";
    const insertResult = await supabaseClient.from("profiles").insert({
      id: user.id,
      email: user.email,
      display_name: metadata.display_name || user.email.split("@")[0],
      account_type: accountType,
      school_name: metadata.school_name || null,
      lecturer_code: metadata.lecturer_code || null,
    });
    if (insertResult.error) {
      showMessage(insertResult.error.message);
      return failAfterLogin();
    }
  }
  const loaded = await loadData();
  if (!loaded) return failAfterLogin();
  routeFromHash();
  startNotificationSubscription();
  return true;
}

function bindEvents() {
  bindAvatarEditor();
  const pageHashes = {
    dashboardPage: "#/dashboard",
    projectsPage: "#/projects",
    projectFormPage: "#/add",
    invitedPage: "#/invited",
    searchPage: "#/search",
    profilePage: "#/profile",
    notificationsPage: "#/notifications",
    adminPage: "#/admin",
  };
  document.querySelectorAll("[data-page]").forEach(function (button) {
    button.onclick = function () {
      if (button.dataset.page === "projectFormPage") clearProjectForm();
      const hash = pageHashes[button.dataset.page];
      if (window.location.hash === hash) routeFromHash();
      else window.location.hash = hash;
    };
  });
  document.getElementById("addEvidenceButton").onclick = function () { addEvidenceRow(); };
  document.getElementById("accountTypeInput").onchange = function (event) {
    document.getElementById("lecturerRegisterFields")
      .classList.toggle("hidden", event.target.value !== "lecturer");
  };

  document.getElementById("registerButton").onclick = async function () {
    if (!supabaseClient) return showMessage("Chưa cấu hình Supabase trong js/config.js.");
    const email = document.getElementById("emailInput").value.trim();
    const password = document.getElementById("passwordInput").value;
    const displayName = document.getElementById("displayNameInput").value.trim();
    const accountType = document.getElementById("accountTypeInput").value;
    const schoolName = document.getElementById("schoolInput").value.trim();
    const lecturerCode = document.getElementById("lecturerCodeInput").value.trim();
    if (accountType === "lecturer" && !schoolName) {
      return showMessage("Giảng viên hãy nhập trường / khoa để quản trị viên xác thực.");
    }
    const result = await supabaseClient.auth.signUp({
      email: email,
      password: password,
      options: {
        data: {
          display_name: displayName,
          account_type: accountType,
          school_name: schoolName,
          lecturer_code: lecturerCode,
        },
      },
    });
    if (result.error) return showMessage(result.error.message);
    // Bật Confirm email thì có user nhưng chưa có phiên đăng nhập.
    // Chưa có phiên mà vào thẳng màn chính thì lưu dữ liệu sẽ bị RLS chặn.
    if (result.data.session) {
      const loggedIn = await afterLogin(result.data.session.user);
      if (!loggedIn) return;
      if (window.location.hash === "#/register" || window.location.hash === "#/login") {
        window.location.hash = homeHash();
      }
    } else {
      showMessage("Đăng ký xong. Hãy kiểm tra email để xác nhận tài khoản, rồi quay lại đăng nhập.");
    }
  };

  document.getElementById("loginButton").onclick = async function () {
    if (!supabaseClient) return showMessage("Chưa cấu hình Supabase trong js/config.js.");
    const result = await supabaseClient.auth.signInWithPassword({
      email: document.getElementById("emailInput").value.trim(),
      password: document.getElementById("passwordInput").value,
    });
    if (result.error) return showMessage("Email hoặc mật khẩu không đúng. Vui lòng thử lại.");
    const loggedIn = await afterLogin(result.data.user);
    if (!loggedIn) return;
    if (window.location.hash === "#/login" || window.location.hash === "#/register"
      || window.location.hash === "#/" || !window.location.hash) {
      window.location.hash = homeHash();
    }
  };

  document.getElementById("loginTabButton").onclick = function () {
    window.location.hash = "#/login";
    setAuthMode("login");
  };
  document.getElementById("registerTabButton").onclick = function () {
    window.location.hash = "#/register";
    setAuthMode("register");
  };
  document.getElementById("forgotButton").onclick = async function () {
    if (!supabaseClient) return showMessage("Chưa cấu hình Supabase trong js/config.js.");
    const email = document.getElementById("emailInput").value.trim();
    if (!email) return showMessage("Nhập email trước rồi bấm Quên mật khẩu.");
    const redirectTo = window.location.origin + window.location.pathname;
    const result = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo,
    });
    showMessage(result.error ? result.error.message
      : "Đã gửi email đặt lại mật khẩu. Mở link trong email để đặt mật khẩu mới.");
  };

  document.getElementById("newPasswordButton").onclick = async function () {
    if (!supabaseClient) return showMessage("Chưa cấu hình Supabase trong js/config.js.");
    const newPassword = document.getElementById("newPasswordInput").value;
    if (newPassword.length < 6) return showMessage("Mật khẩu mới cần ít nhất 6 ký tự.");
    const result = await supabaseClient.auth.updateUser({ password: newPassword });
    if (result.error) return showMessage(result.error.message);
    recoveryMode = false;
    document.getElementById("newPasswordBox").classList.add("hidden");
    showMessage("Đã đặt mật khẩu mới. Bạn đang đăng nhập, cứ dùng tiếp.");
    const sessionResult = await supabaseClient.auth.getSession();
    if (sessionResult.data.session) {
      const loggedIn = await afterLogin(sessionResult.data.session.user);
      if (loggedIn) window.location.hash = homeHash();
    }
  };

  document.getElementById("logoutButton").onclick = async function () {
    if (supabaseClient && notificationChannel) {
      await supabaseClient.removeChannel(notificationChannel);
      notificationChannel = null;
    }
    if (supabaseClient) await supabaseClient.auth.signOut();
    currentUser = null;
    currentProfile = null;
    projects = [];
    assessments = [];
    evidenceGrades = [];
    myInvites = [];
    myNotifications = [];
    invitedProjects = [];
    portfolioData = null;
    window.location.hash = "#/";
    routeFromHash();
  };

  document.getElementById("deleteProjectButton").classList.remove("hidden");
}

function clearProjectForm() {
  editingProjectId = null;
  document.getElementById("formTitle").textContent = "Thêm đồ án";
  document.getElementById("projectForm").reset();
  document.getElementById("projectStatus").value = "draft";
  document.getElementById("projectVisibility").value = "private";
  document.getElementById("evidenceList").innerHTML = "";
  addEvidenceRow();
  document.getElementById("deleteProjectButton").classList.add("hidden");
}

function renderAvatarEditor() {
  const displayName = document.getElementById("profileName").value.trim()
    || (currentProfile && currentProfile.display_name) || "";
  renderAvatarInto(document.getElementById("profileAvatarPreview"),
    displayName, pendingAvatarUrl);
  document.getElementById("removeAvatarButton").disabled = !pendingAvatarUrl;
}

function renderProfile() {
  if (!currentProfile) return;
  pendingAvatarUrl = currentProfile.avatar_url || "";
  document.getElementById("profileAvatarUrl").value =
    pendingAvatarUrl.startsWith("https://") ? pendingAvatarUrl : "";
  document.getElementById("profileAvatarFile").value = "";
  document.getElementById("avatarEditorNote").textContent = pendingAvatarUrl
    ? "Ảnh hiện tại đang được dùng. Chọn ảnh khác hoặc xóa rồi bấm Lưu hồ sơ."
    : "Chưa có ảnh thì Spider Web hiện chữ cái đầu của tên.";
  document.getElementById("profileName").value = currentProfile.display_name || "";
  document.getElementById("profileEmail").value = currentUser.email;
  document.getElementById("profileGithub").value = currentProfile.github_url || "";
  document.getElementById("profileLinkedin").value = currentProfile.linkedin_url || "";
  document.getElementById("profilePortfolio").value = currentProfile.portfolio_url || "";
  document.getElementById("profileSchool").value = currentProfile.school_name || "";
  document.getElementById("profileLecturerCode").value = currentProfile.lecturer_code || "";
  document.getElementById("lecturerProfileFields").classList.toggle("hidden", !isLecturer());
  document.getElementById("profileRoleText").textContent = isLecturer()
    ? (currentProfile.lecturer_verified
      ? "Tài khoản giảng viên đã được quản trị viên xác thực."
      : "Tài khoản giảng viên đang chờ quản trị viên xác thực; chưa chấm điểm được.")
    : "Tài khoản sinh viên.";
  renderAvatarEditor();
}

// Cắt giữa ảnh thành hình vuông, thu về 256px và nén JPEG.
// Nhờ vậy avatar lưu trong profiles vẫn nhỏ, không cần Storage riêng.
async function makeSmallAvatarDataUrl(file) {
  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise(function (resolve, reject) {
      image.onload = resolve;
      image.onerror = reject;
      image.src = imageUrl;
    });
    const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
    if (!cropSize) throw new Error("Ảnh không đọc được.");
    let outputSize = 256;
    let quality = 0.86;
    let dataUrl = "";
    while (outputSize >= 128) {
      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const context = canvas.getContext("2d");
      context.drawImage(image,
        (image.naturalWidth - cropSize) / 2,
        (image.naturalHeight - cropSize) / 2,
        cropSize, cropSize, 0, 0, outputSize, outputSize);
      dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length <= AVATAR_MAX_LENGTH) return dataUrl;
      outputSize -= 64;
      quality -= 0.12;
    }
    throw new Error("Ảnh sau khi nén vẫn quá lớn, hãy chọn ảnh khác.");
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function bindAvatarEditor() {
  const fileInput = document.getElementById("profileAvatarFile");
  const urlInput = document.getElementById("profileAvatarUrl");
  const note = document.getElementById("avatarEditorNote");

  fileInput.onchange = async function () {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      fileInput.value = "";
      return showMessage("Ảnh đại diện chỉ nhận PNG, JPG hoặc WebP.");
    }
    if (file.size > 5 * 1024 * 1024) {
      fileInput.value = "";
      return showMessage("Ảnh đại diện tối đa 5 MB trước khi nén.");
    }
    try {
      pendingAvatarUrl = await makeSmallAvatarDataUrl(file);
      urlInput.value = "";
      note.textContent = "Đã xem trước ảnh mới. Bấm Lưu hồ sơ để áp dụng.";
      renderAvatarEditor();
    } catch (error) {
      fileInput.value = "";
      showMessage(error.message || "Không đọc được ảnh đại diện.");
    }
  };

  urlInput.oninput = function () {
    pendingAvatarUrl = urlInput.value.trim();
    note.textContent = pendingAvatarUrl
      ? "Đang xem trước link ảnh. Bấm Lưu hồ sơ để áp dụng."
      : "Chưa có ảnh thì Spider Web hiện chữ cái đầu của tên.";
    renderAvatarEditor();
  };

  document.getElementById("removeAvatarButton").onclick = function () {
    pendingAvatarUrl = "";
    fileInput.value = "";
    urlInput.value = "";
    note.textContent = "Đã bỏ ảnh trong bản xem trước. Bấm Lưu hồ sơ để xóa hẳn.";
    renderAvatarEditor();
  };
  document.getElementById("profileName").oninput = renderAvatarEditor;
}

function failAfterLogin() {
  // Hồ sơ/dữ liệu chưa tải được thì không coi như đã vào app.
  currentUser = null;
  currentProfile = null;
  recoveryMode = false;
  setAuthMode("login");
  showScreen("authScreen");
  return false;
}

async function afterLogin(user) {
  currentUser = user;
  // Chỉ tạo hồ sơ lần đầu. Đăng nhập lại không ghi đè tên/link đã sửa ở màn Hồ sơ.
  const oldProfile = await supabaseClient.from("profiles")
    .select("id").eq("id", user.id).maybeSingle();
  if (oldProfile.error) {
    showMessage(oldProfile.error.message);
    return failAfterLogin();
  }
  if (!oldProfile.data) {
    const metadata = user.user_metadata || {};
    const accountType = metadata.account_type === "lecturer" ? "lecturer" : "student";
    const insertResult = await supabaseClient.from("profiles").insert({
      id: user.id,
      email: user.email,
      display_name: metadata.display_name || user.email.split("@")[0],
      account_type: accountType,
      school_name: metadata.school_name || null,
      lecturer_code: metadata.lecturer_code || null,
    });
    if (insertResult.error) {
      showMessage(insertResult.error.message);
      return failAfterLogin();
    }
  }
  const loaded = await loadData();
  if (!loaded) return failAfterLogin();
  routeFromHash();
  startNotificationSubscription();
  return true;
}

function bindEvents() {
  bindAvatarEditor();
  const pageHashes = {
    dashboardPage: "#/dashboard",
    projectsPage: "#/projects",
    projectFormPage: "#/add",
    invitedPage: "#/invited",
    searchPage: "#/search",
    profilePage: "#/profile",
    notificationsPage: "#/notifications",
    adminPage: "#/admin",
  };
  document.querySelectorAll("[data-page]").forEach(function (button) {
    button.onclick = function () {
      if (button.dataset.page === "projectFormPage") clearProjectForm();
      const hash = pageHashes[button.dataset.page];
      if (window.location.hash === hash) routeFromHash();
      else window.location.hash = hash;
    };
  });
  document.getElementById("addEvidenceButton").onclick = function () { addEvidenceRow(); };
  document.getElementById("accountTypeInput").onchange = function (event) {
    document.getElementById("lecturerRegisterFields")
      .classList.toggle("hidden", event.target.value !== "lecturer");
  };

  document.getElementById("registerButton").onclick = async function () {
    if (!supabaseClient) return showMessage("Chưa cấu hình Supabase trong js/config.js.");
    const email = document.getElementById("emailInput").value.trim();
    const password = document.getElementById("passwordInput").value;
    const displayName = document.getElementById("displayNameInput").value.trim();
    const accountType = document.getElementById("accountTypeInput").value;
    const schoolName = document.getElementById("schoolInput").value.trim();
    const lecturerCode = document.getElementById("lecturerCodeInput").value.trim();
    if (accountType === "lecturer" && !schoolName) {
      return showMessage("Giảng viên hãy nhập trường / khoa để quản trị viên xác thực.");
    }
    const result = await supabaseClient.auth.signUp({
      email: email,
      password: password,
      options: {
        data: {
          display_name: displayName,
          account_type: accountType,
          school_name: schoolName,
          lecturer_code: lecturerCode,
        },
      },
    });
    if (result.error) return showMessage(result.error.message);
    // Bật Confirm email thì có user nhưng chưa có phiên đăng nhập.
    // Chưa có phiên mà vào thẳng màn chính thì lưu dữ liệu sẽ bị RLS chặn.
    if (result.data.session) {
      const loggedIn = await afterLogin(result.data.session.user);
      if (!loggedIn) return;
      if (window.location.hash === "#/register" || window.location.hash === "#/login") {
        window.location.hash = homeHash();
      }
    } else {
      showMessage("Đăng ký xong. Hãy kiểm tra email để xác nhận tài khoản, rồi quay lại đăng nhập.");
    }
  };

  document.getElementById("loginButton").onclick = async function () {
    if (!supabaseClient) return showMessage("Chưa cấu hình Supabase trong js/config.js.");
    const result = await supabaseClient.auth.signInWithPassword({
      email: document.getElementById("emailInput").value.trim(),
      password: document.getElementById("passwordInput").value,
    });
    if (result.error) return showMessage("Email hoặc mật khẩu không đúng. Vui lòng thử lại.");
    const loggedIn = await afterLogin(result.data.user);
    if (!loggedIn) return;
    if (window.location.hash === "#/login" || window.location.hash === "#/register"
      || window.location.hash === "#/" || !window.location.hash) {
      window.location.hash = homeHash();
    }
  };

  document.getElementById("loginTabButton").onclick = function () {
    window.location.hash = "#/login";
    setAuthMode("login");
  };
  document.getElementById("registerTabButton").onclick = function () {
    window.location.hash = "#/register";
    setAuthMode("register");
  };
  document.getElementById("forgotButton").onclick = async function () {
    if (!supabaseClient) return showMessage("Chưa cấu hình Supabase trong js/config.js.");
    const email = document.getElementById("emailInput").value.trim();
    if (!email) return showMessage("Nhập email trước rồi bấm Quên mật khẩu.");
    const redirectTo = window.location.origin + window.location.pathname;
    const result = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo,
    });
    showMessage(result.error ? result.error.message
      : "Đã gửi email đặt lại mật khẩu. Mở link trong email để đặt mật khẩu mới.");
  };

  document.getElementById("newPasswordButton").onclick = async function () {
    if (!supabaseClient) return showMessage("Chưa cấu hình Supabase trong js/config.js.");
    const newPassword = document.getElementById("newPasswordInput").value;
    if (newPassword.length < 6) return showMessage("Mật khẩu mới cần ít nhất 6 ký tự.");
    const result = await supabaseClient.auth.updateUser({ password: newPassword });
    if (result.error) return showMessage(result.error.message);
    recoveryMode = false;
    document.getElementById("newPasswordBox").classList.add("hidden");
    showMessage("Đã đặt mật khẩu mới. Bạn đang đăng nhập, cứ dùng tiếp.");
    const sessionResult = await supabaseClient.auth.getSession();
    if (sessionResult.data.session) {
      const loggedIn = await afterLogin(sessionResult.data.session.user);
      if (loggedIn) window.location.hash = homeHash();
    }
  };

  document.getElementById("logoutButton").onclick = async function () {
    if (supabaseClient && notificationChannel) {
      await supabaseClient.removeChannel(notificationChannel);
      notificationChannel = null;
    }
    if (supabaseClient) await supabaseClient.auth.signOut();
    currentUser = null;
    currentProfile = null;
    projects = [];
    assessments = [];
    evidenceGrades = [];
    myInvites = [];
    myNotifications = [];
    invitedProjects = [];
    portfolioData = null;
    window.location.hash = "#/";
    routeFromHash();
  };

  document.getElementById("projectForm").onsubmit = async function (event) {
    event.preventDefault();
    if (savingProject) return;
    savingProject = true;
    const saveButton = document.getElementById("saveProjectButton");
    saveButton.disabled = true;
    saveButton.classList.add("is-loading");
    saveButton.setAttribute("aria-busy", "true");
    saveButton.textContent = "Đang lưu...";
    try {
    const skills = [];
    document.querySelectorAll("#projectSkills input:checked").forEach(function (box) {
      skills.push(box.value);
    });
    if (skills.length < 2) return showProjectMessage("Mỗi đồ án cần chọn 2–3 kỹ năng.");
    if (skills.length > 3) return showProjectMessage("Mỗi đồ án gắn tối đa 3 kỹ năng.");

    // Bỏ dòng minh chứng trống hoàn toàn trước khi kiểm tra/lưu.
    const evidence = readEvidenceRows().filter(function (item) {
      return item.url || item.description;
    });
    // Mọi minh chứng có dữ liệu đều phải gắn kỹ năng đã chọn,
    // kể cả minh chứng còn thiếu URL hoặc mô tả.
    for (const item of evidence) {
      if (!skills.includes(item.skill)) {
        return showProjectMessage("Minh chứng đang gắn kỹ năng " + item.skill
          + " nhưng đồ án chưa chọn kỹ năng đó. Chọn thêm ở trên hoặc đổi kỹ năng minh chứng.");
      }
      if (item.url && !isValidEvidenceUrl(item.url)) {
        return showProjectMessage("Link minh chứng không hợp lệ: " + item.url
          + ". Chỉ chấp nhận link http:// hoặc https:// có tên miền đúng định dạng.");
      }
    }
    const duplicateUrl = hasDuplicateEvidenceUrl(evidence);
    if (duplicateUrl) {
      return showProjectMessage("Link minh chứng bị trùng trong cùng đồ án: " + duplicateUrl);
    }
    const counts = {};
    for (const item of evidence) {
      counts[item.skill] = (counts[item.skill] || 0) + 1;
      if (counts[item.skill] > 2) return showProjectMessage("Mỗi đồ án/kỹ năng tối đa 2 minh chứng.");
    }

    let status = document.getElementById("projectStatus").value;
    const hasValidEvidence = evidence.some(isValidEvidence);
    if (status === "completed" && !hasValidEvidence) {
      status = "draft";
      showProjectMessage("Thiếu link hoặc mô tả minh chứng nên đồ án được lưu là Nháp, chưa tính mạng nhện.");
    }
    const data = {
      user_id: currentUser.id,
      name: document.getElementById("projectName").value.trim(),
      subject: document.getElementById("projectSubject").value.trim(),
      description: document.getElementById("projectDescription").value.trim(),
      role: document.getElementById("projectRole").value.trim(),
      status: status,
      visibility: document.getElementById("projectVisibility").value,
      skills: skills,
      evidence: evidence,
    };
    let result;
    if (editingProjectId) {
      result = await supabaseClient.from("projects").update(data).eq("id", editingProjectId);
    } else {
      result = await supabaseClient.from("projects").insert(data);
    }
    if (result.error) return showProjectMessage(result.error.message);
    showMessage("Đã lưu đồ án.");
    await loadData();
    window.location.hash = "#/projects";
    routeFromHash();
    } finally {
      savingProject = false;
      saveButton.disabled = false;
      saveButton.classList.remove("is-loading");
      saveButton.removeAttribute("aria-busy");
      saveButton.textContent = "Lưu đồ án";
    }
  };

  document.getElementById("deleteProjectButton").onclick = function (event) {
    if (!editingProjectId) return;
    runWithButton(event.currentTarget, async function () {
      const result = await supabaseClient.from("projects").delete().eq("id", editingProjectId);
      if (result.error) return showMessage(result.error.message);
      showMessage("Đã xóa đồ án.");
      await loadData();
      window.location.hash = "#/projects";
      routeFromHash();
    });
  };

  document.getElementById("profileForm").onsubmit = function (event) {
    event.preventDefault();
    runWithButton(document.getElementById("saveProfileButton"), async function () {
    const githubUrl = document.getElementById("profileGithub").value.trim();
    const linkedinUrl = document.getElementById("profileLinkedin").value.trim();
    const portfolioUrl = document.getElementById("profilePortfolio").value.trim();
    for (const value of [githubUrl, linkedinUrl, portfolioUrl]) {
      if (value && !safeHttpUrl(value)) {
        return showMessage("Link hồ sơ chỉ nhận địa chỉ bắt đầu bằng http:// hoặc https://.");
      }
    }
    if (pendingAvatarUrl && !safeAvatarUrl(pendingAvatarUrl)) {
      return showMessage("Ảnh đại diện chỉ nhận file PNG/JPG/WebP đã chọn hoặc link HTTPS hợp lệ.");
    }
    const data = {
      display_name: document.getElementById("profileName").value.trim(),
      github_url: githubUrl,
      linkedin_url: linkedinUrl,
      portfolio_url: portfolioUrl,
      avatar_url: pendingAvatarUrl ? safeAvatarUrl(pendingAvatarUrl) : null,
    };
    if (isLecturer()) {
      data.school_name = document.getElementById("profileSchool").value.trim();
      data.lecturer_code = document.getElementById("profileLecturerCode").value.trim();
    }
    const result = await supabaseClient.from("profiles").update(data).eq("id", currentUser.id);
    if (result.error) return showMessage(result.error.message);
    showMessage("Đã lưu hồ sơ.");
    await loadData();
    });
  };
}

startApp();
