// Tính năng bản full: hồ sơ công khai, lời mời, chấm minh chứng,
// đánh giá giảng viên, bình luận ẩn danh và portfolio.
// File app.js lo đăng nhập + 5 màn nội bộ; file này lo phần mở rộng.

let currentDetail = null;
let anonymousTarget = null;

// Mỗi lần mở hồ sơ/đồ án/portfolio tăng số này. Request cũ trả về
// muộn sẽ thấy số không còn khớp và không ghi đè trang mới.
let publicPageRequestId = 0;
let searchRequestId = 0;

function beginPublicPageRequest(expectedHash) {
  publicPageRequestId += 1;
  return { id: publicPageRequestId, hash: expectedHash };
}

function isCurrentPublicPageRequest(request) {
  return request.id === publicPageRequestId
    && window.location.hash === request.hash;
}

// Khóa đúng nút đang ghi dữ liệu; lỗi hay thành công đều mở lại.
async function runWithButton(button, action) {
  if (!button || button.disabled) return;
  const oldText = button.textContent;
  button.disabled = true;
  button.classList.add("is-loading");
  button.setAttribute("aria-busy", "true");
  button.textContent = "Đang xử lý...";
  try {
    await action();
  } finally {
    button.disabled = false;
    button.classList.remove("is-loading");
    button.removeAttribute("aria-busy");
    button.textContent = oldText;
  }
}

function makeElement(tagName, text, className) {
  const element = document.createElement(tagName);
  if (text !== undefined && text !== null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function safeHttpUrl(value) {
  try {
    const url = new URL((value || "").trim());
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch (error) {
    return "";
  }
  return "";
}

// Avatar chỉ nhận link HTTPS hoặc ảnh nhỏ đã nén thành data URL.
// Giới hạn này khớp guard trong supabase/schema.sql.
const AVATAR_MAX_LENGTH = 180000;
function safeAvatarUrl(value) {
  const cleanValue = (value || "").trim();
  if (!cleanValue || cleanValue.length > AVATAR_MAX_LENGTH) return "";
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(cleanValue)) {
    return cleanValue;
  }
  if (cleanValue.length > 2048) return "";
  try {
    const url = new URL(cleanValue);
    if (url.protocol === "https:" && url.hostname && !url.username && !url.password) {
      return url.href;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function avatarInitials(displayName) {
  const words = (displayName || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SW";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toLocaleUpperCase("vi-VN");
}

// Vẽ ảnh vào một ô avatar có sẵn; lỗi tải ảnh thì quay về chữ cái đầu.
function renderAvatarInto(box, displayName, avatarUrl) {
  if (!box) return;
  box.innerHTML = "";
  box.textContent = avatarInitials(displayName);
  const safeUrl = safeAvatarUrl(avatarUrl);
  if (!safeUrl) return;
  const image = document.createElement("img");
  image.alt = "";
  image.referrerPolicy = "no-referrer";
  image.onerror = function () { image.remove(); };
  image.src = safeUrl;
  box.appendChild(image);
}

function makeAvatar(displayName, avatarUrl, sizeClass) {
  const box = makeElement("span", null, "avatar " + (sizeClass || "avatar-medium"));
  box.setAttribute("aria-hidden", "true");
  renderAvatarInto(box, displayName, avatarUrl);
  return box;
}

function makeExternalLink(text, value) {
  const href = safeHttpUrl(value);
  if (!href) return null;
  const link = document.createElement("a");
  link.textContent = text;
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function formatScore(score) {
  return Number(score || 0).toFixed(2).replace(/\.?0+$/, "");
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("vi-VN");
}

function statusText(project) {
  return project.status === "completed" ? "Hoàn chỉnh" : "Nháp";
}

function visibilityText(project) {
  return project.visibility === "public" ? "Công khai" : "Riêng tư";
}

function addBadge(container, text, className) {
  container.appendChild(makeElement("span", text, "badge " + (className || "")));
}

function renderProfileLinks(container, profile) {
  container.innerHTML = "";
  const links = [
    ["GitHub", profile.github_url],
    ["LinkedIn", profile.linkedin_url],
    ["Portfolio", profile.portfolio_url],
  ];
  for (const item of links) {
    const link = makeExternalLink(item[0], item[1]);
    if (link) container.appendChild(link);
  }
}

function makeProjectCard(project, extraText) {
  const card = makeElement("article", null, "card project-card");
  card.dataset.status = project.status || "";
  card.dataset.visibility = project.visibility || "";
  card.appendChild(makeElement("h3", project.name, "project-title"));
  const meta = makeElement("p", null, "project-meta");
  meta.textContent = [project.subject, project.role, extraText].filter(Boolean).join(" · ");
  card.appendChild(meta);
  const badges = makeElement("p", null, "row project-badges");
  addBadge(badges, statusText(project), project.status === "draft" ? "draft" : "completed");
  addBadge(badges, visibilityText(project), project.visibility === "private" ? "private" : "public");
  card.appendChild(badges);
  if (project.description) card.appendChild(makeElement("p", project.description, "project-description"));
  card.appendChild(makeElement("p", (project.skills || []).join(" · "), "project-skills"));
  const button = makeElement("button", "Xem chi tiết", "secondary project-detail-button");
  button.type = "button";
  button.onclick = function () {
    window.location.hash = "#/project/" + project.id;
  };
  card.appendChild(button);
  return card;
}

function startNotificationSubscription() {
  if (!supabaseClient || !currentUser) return;
  if (notificationChannel) supabaseClient.removeChannel(notificationChannel);
  notificationChannel = supabaseClient
    .channel("spider-notifications-" + currentUser.id)
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "user_notifications",
      filter: "user_id=eq." + currentUser.id,
    }, async function () {
      const result = await supabaseClient.rpc("get_my_notifications");
      if (result.error) return showMessage(result.error.message);
      myNotifications = result.data || [];
      renderNotifications();
      const unreadCount = myNotifications.filter(function (item) { return !item.is_read; }).length;
      document.getElementById("notificationsNavButton").lastElementChild.textContent = unreadCount
        ? "Thông báo (" + unreadCount + ")" : "Thông báo";
    })
    .subscribe();
}

function renderNotifications() {
  const box = document.getElementById("notificationList");
  if (!box) return;
  box.innerHTML = "";
  if (!myNotifications || myNotifications.length === 0) {
    box.appendChild(makeElement("p", "Chưa có thông báo mới.", "empty-state"));
    return;
  }
  for (const item of myNotifications) {
    const card = makeElement("article", null, item.is_read
      ? "card project-card" : "card project-card notification-unread");
    card.appendChild(makeElement("h3", item.title || "Thông báo mới"));
    card.appendChild(makeElement("p", item.body || ""));
    card.appendChild(makeElement("p", formatDate(item.created_at) + (item.is_read ? " · Đã đọc" : " · Chưa đọc"), "note"));
    const button = makeElement("button", "Mở nội dung", item.is_read ? "secondary" : "");
    button.type = "button";
    button.onclick = async function () {
      if (!item.is_read) {
        const result = await supabaseClient.rpc("mark_notification_read", { p_notification_id: item.id });
        if (result.error) showMessage(result.error.message);
        else {
          item.is_read = true;
          const unreadCount = myNotifications.filter(function (notice) { return !notice.is_read; }).length;
          document.getElementById("notificationsNavButton").lastElementChild.textContent = unreadCount
            ? "Thông báo (" + unreadCount + ")" : "Thông báo";
        }
      }
      if (item.type === "invite") window.location.hash = "#/invited";
      else if (item.project_id) window.location.hash = "#/project/" + item.project_id;
      else window.location.hash = "#/notifications";
    };
    card.appendChild(button);
    box.appendChild(card);
  }
}

async function renderAdminPage() {
  const box = document.getElementById("pendingLecturerList");
  if (!box || !currentProfile || !currentProfile.is_admin) return;
  box.innerHTML = "";
  const result = await supabaseClient.rpc("admin_list_pending_lecturers");
  if (result.error) {
    box.appendChild(makeElement("p", "Không tải được danh sách: " + result.error.message, "error"));
    return;
  }
  const lecturers = result.data || [];
  if (lecturers.length === 0) {
    box.appendChild(makeElement("p", "Không có giảng viên đang chờ xác thực."));
    return;
  }
  for (const lecturer of lecturers) {
    const card = makeElement("article", null, "card project-card");
    card.appendChild(makeElement("h3", lecturer.display_name || "Chưa có tên"));
    card.appendChild(makeElement("p", lecturer.email || "Không có email"));
    card.appendChild(makeElement("p", [lecturer.school_name, lecturer.lecturer_code].filter(Boolean).join(" · ") || "Chưa cung cấp thông tin trường/mã giảng viên"));
    const row = makeElement("div", null, "row");
    const approve = makeElement("button", "Duyệt giảng viên");
    approve.type = "button";
    approve.onclick = function () { reviewLecturer(lecturer.id, true, approve); };
    const reject = makeElement("button", "Từ chối", "danger");
    reject.type = "button";
    reject.onclick = function () { reviewLecturer(lecturer.id, false, reject); };
    row.appendChild(approve);
    row.appendChild(reject);
    card.appendChild(row);
    box.appendChild(card);
  }
}

async function reviewLecturer(lecturerId, approve, button) {
  await runWithButton(button, async function () {
    const result = await supabaseClient.rpc("admin_review_lecturer", {
      p_lecturer_id: lecturerId,
      p_approve: approve,
    });
    if (result.error) return showMessage(result.error.message);
    showMessage(approve ? "Đã xác thực giảng viên." : "Đã từ chối xác thực giảng viên.");
    await loadData();
  });
}

function bindFullEvents() {
  document.querySelectorAll("[data-go-auth]").forEach(function (button) {
    button.onclick = function () {
      window.location.hash = button.dataset.goAuth === "register" ? "#/register" : "#/login";
    };
  });
  document.getElementById("topLoginButton").onclick = function () {
    window.location.hash = "#/login";
  };
  document.getElementById("topRegisterButton").onclick = function () {
    window.location.hash = "#/register";
  };
  document.getElementById("topAppButton").onclick = function (event) {
    event.preventDefault();
    window.location.hash = currentUser ? "#/profile" : "#/login";
  };
  function goHome() {
    if (window.location.hash === "#/") routeFromHash();
    else window.location.hash = "#/";
  }
  document.getElementById("logoButton").onclick = goHome;
  document.getElementById("topHomeButton").onclick = goHome;
  document.getElementById("sidebarHomeButton").onclick = goHome;
  document.querySelectorAll("[data-home]").forEach(function (button) {
    button.onclick = goHome;
  });
  document.querySelectorAll("[data-account]").forEach(function (button) {
    button.onclick = function () {
      window.location.hash = currentUser ? homeHash() : "#/login";
    };
  });
  function goSearch() {
    // Khách bấm Tìm hồ sơ sẽ được route đưa sang đăng nhập; đã đăng nhập mở thẳng trang tìm.
    if (window.location.hash === "#/search") routeFromHash();
    else window.location.hash = "#/search";
  }
  document.querySelectorAll("[data-search-profiles]").forEach(function (button) {
    button.onclick = goSearch;
  });
  document.getElementById("portfolioCodeForm").onsubmit = function (event) {
    event.preventDefault();
    const code = document.getElementById("portfolioCodeInput").value.trim();
    if (code) window.location.hash = "#/portfolio/" + encodeURIComponent(code);
  };
  document.querySelectorAll("[data-back]").forEach(function (button) {
    button.onclick = function () {
      if (window.history.length > 1) window.history.back();
      else window.location.hash = "#/";
    };
  });

  document.getElementById("searchForm").onsubmit = async function (event) {
    event.preventDefault();
    const keyword = document.getElementById("searchInput").value.trim();
    await searchProfiles(keyword);
  };
  document.getElementById("searchInput").oninput = function (event) {
    // Xóa hoặc đổi từ khóa thì request cũ không còn được hiện kết quả.
    searchRequestId += 1;
    if (event.currentTarget.value.trim().length < 2) {
      const box = document.getElementById("searchResults");
      box.innerHTML = "";
      box.appendChild(makeElement("p", "Nhập ít nhất 2 ký tự trong tên sinh viên."));
    }
  };

  document.getElementById("savePortfolioButton").onclick = function (event) {
    savePortfolio(event.currentTarget);
  };
  document.getElementById("copyPortfolioButton").onclick = copyPortfolioLink;
  document.getElementById("openMyPublicProfileButton").onclick = function () {
    if (currentUser) window.location.hash = "#/profile/" + currentUser.id;
  };

  document.getElementById("skipAnonymousCommentButton").onclick = function () {
    document.getElementById("anonymousPrompt").classList.add("hidden");
    anonymousTarget = null;
  };
  document.getElementById("saveAnonymousCommentButton").onclick = function (event) {
    saveAnonymousComment(event.currentTarget);
  };
}

function isLecturer() {
  return currentProfile && currentProfile.account_type === "lecturer";
}

function renderInvited() {
  const pendingBox = document.getElementById("pendingInviteList");
  const projectBox = document.getElementById("invitedProjectList");
  pendingBox.innerHTML = "";
  projectBox.innerHTML = "";

  if (isLecturer() && !currentProfile.lecturer_verified) {
    const note = makeElement("div", null, "card");
    note.appendChild(makeElement("strong", "Tài khoản giảng viên đang chờ xác thực. "));
    note.appendChild(makeElement("span", "Bạn xem được đồ án được mời sau khi chấp nhận, nhưng chỉ chấm điểm được khi quản trị viên đã xác thực vai trò giảng viên trên Supabase."));
    pendingBox.appendChild(note);
  }

  const pendingInvites = myInvites.filter(function (invite) { return invite.status === "pending"; });
  if (pendingInvites.length === 0) {
    pendingBox.appendChild(makeElement("p", "Không có lời mời nào đang chờ."));
  }
  for (const invite of pendingInvites) {
    const card = makeElement("article", null, "card project-card");
    card.appendChild(makeElement("h3", invite.project_name));
    card.appendChild(makeElement("p",
      "Chủ đồ án: " + invite.owner_name + " · Vai trò được mời: "
      + (invite.invited_role === "lecturer" ? "Giảng viên" : "Thành viên")));
    const row = makeElement("div", null, "row");
    const acceptButton = makeElement("button", "Chấp nhận");
    acceptButton.type = "button";
    acceptButton.onclick = function () { respondInvite(invite.id, true, acceptButton); };
    const rejectButton = makeElement("button", "Từ chối", "secondary");
    rejectButton.type = "button";
    rejectButton.onclick = function () { respondInvite(invite.id, false, rejectButton); };
    row.appendChild(acceptButton);
    row.appendChild(rejectButton);
    card.appendChild(row);
    pendingBox.appendChild(card);
  }

  if (invitedProjects.length === 0) {
    projectBox.appendChild(makeElement("p", "Chưa tham gia đồ án được mời nào."));
  }
  for (const project of invitedProjects) {
    const invite = myInvites.find(function (item) {
      return item.project_id === project.id && item.status === "accepted";
    });
    const roleText = invite && invite.invited_role === "lecturer" ? "Giảng viên được mời" : "Thành viên";
    projectBox.appendChild(makeProjectCard(project, roleText));
  }
}

async function respondInvite(inviteId, accept, button) {
  await runWithButton(button, async function () {
    const result = await supabaseClient.rpc("respond_project_invite", {
      p_invite_id: inviteId,
      p_accept: accept,
    });
    if (result.error) return showMessage(result.error.message);
    showMessage(accept ? "Đã chấp nhận lời mời." : "Đã từ chối lời mời.");
    await loadData();
    showPage("invitedPage");
  });
}

async function searchProfiles(keyword) {
  searchRequestId += 1;
  const requestId = searchRequestId;
  const box = document.getElementById("searchResults");
  box.innerHTML = "";
  if (!keyword || keyword.length < 2) {
    box.appendChild(makeElement("p", "Nhập ít nhất 2 ký tự trong tên sinh viên."));
    return;
  }
  const result = await supabaseClient.rpc("search_public_profiles", {
    p_search_text: keyword,
  });
  if (requestId !== searchRequestId) return;
  if (result.error) return showMessage(result.error.message);
  const profiles = result.data || [];
  if (profiles.length === 0) {
    box.appendChild(makeElement("p", "Không tìm thấy hồ sơ sinh viên nào với tên này.", "empty-state"));
    return;
  }
  for (const profile of profiles) {
    const card = makeElement("article", null, "card project-card");
    const head = makeElement("div", null, "search-profile-head");
    head.appendChild(makeAvatar(profile.display_name, profile.avatar_url, "avatar-medium"));
    head.appendChild(makeElement("h3", profile.display_name));
    card.appendChild(head);
    const button = makeElement("button", "Xem hồ sơ công khai");
    button.type = "button";
    button.onclick = function () {
      window.location.hash = "#/profile/" + profile.id;
    };
    card.appendChild(button);
    box.appendChild(card);
  }
}

async function renderPublicProfile(userId) {
  const request = beginPublicPageRequest("#/profile/" + userId);
  const nameBox = document.getElementById("publicProfileName");
  const linksBox = document.getElementById("publicProfileLinks");
  const skillBox = document.getElementById("publicSkillList");
  const projectBox = document.getElementById("publicProjectList");
  const commentBox = document.getElementById("anonymousCommentList");
  nameBox.textContent = "Đang tải hồ sơ...";
  renderAvatarInto(document.getElementById("publicProfileAvatar"), "", "");
  linksBox.innerHTML = "";
  skillBox.innerHTML = "";
  projectBox.innerHTML = "";
  commentBox.innerHTML = "";

  const result = await supabaseClient.rpc("get_public_profile", {
    p_user_id: userId,
  });
  if (!isCurrentPublicPageRequest(request)) return;
  if (result.error || !result.data) {
    nameBox.textContent = "Không tìm thấy hồ sơ";
    renderAvatarInto(document.getElementById("publicProfileAvatar"), "", "");
    projectBox.appendChild(makeElement("p", result.error ? result.error.message : "Hồ sơ không tồn tại."));
    drawSpiderChart(document.getElementById("publicSpiderChart"),
      SKILLS.map(function (skill) { return { skill: skill, score: 0, level: 0 }; }));
    return;
  }

  const profile = result.data.profile;
  nameBox.textContent = profile.display_name;
  renderAvatarInto(document.getElementById("publicProfileAvatar"),
    profile.display_name, profile.avatar_url);
  renderProfileLinks(linksBox, profile);

  const skillScores = SKILLS.map(function (skill) {
    const found = (result.data.skill_scores || []).find(function (item) { return item.skill === skill; });
    return found || { skill: skill, score: 0, level: 0 };
  });
  drawSpiderChart(document.getElementById("publicSpiderChart"), skillScores);
  for (const item of skillScores) {
    const card = makeElement("div", null, "card row skill-card");
    card.appendChild(makeElement("strong", item.skill));
    const badge = makeElement("span", LEVEL_NAMES[item.level], "badge level-" + item.level);
    card.appendChild(badge);
    skillBox.appendChild(card);
  }

  const publicProjects = result.data.projects || [];
  if (publicProjects.length === 0) {
    projectBox.appendChild(makeElement("p", "Chưa có đồ án Công khai + Hoàn chỉnh nào."));
  }
  for (const project of publicProjects) {
    projectBox.appendChild(makeProjectCard(project));
  }

  if (!currentUser) {
    commentBox.appendChild(makeElement("p", "Đăng nhập để xem bình luận ẩn danh trên hồ sơ này."));
    return;
  }
  const commentResult = await supabaseClient.rpc("get_anonymous_profile_comments", {
    p_target_user_id: userId,
  });
  if (!isCurrentPublicPageRequest(request)) return;
  if (commentResult.error) {
    commentBox.appendChild(makeElement("p", commentResult.error.message));
    return;
  }
  const comments = commentResult.data || [];
  if (comments.length === 0) {
    commentBox.appendChild(makeElement("p", "Chưa có bình luận ẩn danh nào."));
  }
  for (const comment of comments) {
    const card = makeElement("article", null, "card");
    card.appendChild(makeElement("strong", "Ẩn danh"));
    card.appendChild(makeElement("span", " · " + formatDate(comment.updated_at || comment.created_at)));
    card.appendChild(makeElement("p", comment.comment));
    commentBox.appendChild(card);
  }
}

async function renderPortfolio(shareCode) {
  const request = beginPublicPageRequest("#/portfolio/" + shareCode);
  const ownerBox = document.getElementById("portfolioOwnerName");
  const linksBox = document.getElementById("portfolioOwnerLinks");
  const projectBox = document.getElementById("portfolioProjectList");
  ownerBox.textContent = "Đang tải portfolio...";
  renderAvatarInto(document.getElementById("portfolioOwnerAvatar"), "", "");
  linksBox.innerHTML = "";
  projectBox.innerHTML = "";

  const result = await supabaseClient.rpc("get_portfolio", {
    p_share_code: shareCode,
  });
  if (!isCurrentPublicPageRequest(request)) return;
  if (result.error || !result.data) {
    ownerBox.textContent = "Không tìm thấy portfolio";
    renderAvatarInto(document.getElementById("portfolioOwnerAvatar"), "", "");
    projectBox.appendChild(makeElement("p", result.error ? result.error.message : "Link portfolio không đúng."));
    return;
  }
  ownerBox.textContent = "Portfolio của " + result.data.owner.display_name;
  renderAvatarInto(document.getElementById("portfolioOwnerAvatar"),
    result.data.owner.display_name, result.data.owner.avatar_url);
  renderProfileLinks(linksBox, result.data.owner);
  const selectedProjects = result.data.projects || [];
  if (selectedProjects.length === 0) {
    projectBox.appendChild(makeElement("p", "Portfolio chưa có đồ án Công khai + Hoàn chỉnh nào đang được chọn."));
  }
  for (const project of selectedProjects) {
    projectBox.appendChild(makeProjectCard(project));
  }
}

function renderPortfolioManager() {
  const box = document.getElementById("portfolioProjectChoices");
  const linkInput = document.getElementById("portfolioShareLink");
  if (!box || !linkInput) return;
  box.innerHTML = "";
  const eligibleProjects = projects.filter(function (project) {
    return project.visibility === "public" && project.status === "completed";
  });
  const selectedIds = portfolioData && portfolioData.selected_project_ids
    ? portfolioData.selected_project_ids : [];
  if (eligibleProjects.length === 0) {
    box.appendChild(makeElement("p", "Chưa có đồ án Công khai + Hoàn chỉnh để chọn vào portfolio."));
  }
  for (const project of eligibleProjects) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "portfolio-choice";
    checkbox.value = project.id;
    checkbox.checked = selectedIds.includes(project.id);
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(project.name));
    box.appendChild(label);
  }
  linkInput.value = portfolioData && portfolioData.share_code
    ? window.location.href.split("#")[0] + "#/portfolio/" + portfolioData.share_code
    : "";
}

async function savePortfolio(button) {
  await runWithButton(button, async function () {
    const selectedIds = [];
    document.querySelectorAll(".portfolio-choice:checked").forEach(function (box) {
      selectedIds.push(box.value);
    });
    const result = await supabaseClient.rpc("save_my_portfolio", {
      p_project_ids: selectedIds,
    });
    if (result.error) return showMessage(result.error.message);
    portfolioData = {
      share_code: result.data,
      selected_project_ids: selectedIds,
    };
    renderPortfolioManager();
    showMessage("Đã lưu portfolio. Bạn có thể sao chép link để chia sẻ.");
  });
}

async function copyPortfolioLink() {
  const linkInput = document.getElementById("portfolioShareLink");
  if (!linkInput.value) return showMessage("Hãy lưu portfolio trước để tạo link.");
  try {
    await navigator.clipboard.writeText(linkInput.value);
    showMessage("Đã sao chép link portfolio.");
  } catch (error) {
    linkInput.select();
    showMessage("Link đã được chọn, bạn bấm Ctrl+C để sao chép.");
  }
}

async function renderProjectDetail(projectId) {
  const request = beginPublicPageRequest("#/project/" + projectId);
  const box = document.getElementById("projectDetailContent");
  box.innerHTML = "";
  box.appendChild(makeElement("p", "Đang tải đồ án..."));

  const result = await supabaseClient.rpc("get_project_detail", {
    p_project_id: projectId,
  });
  if (!isCurrentPublicPageRequest(request)) return;
  box.innerHTML = "";
  if (result.error || !result.data) {
    const card = makeElement("section", null, "card");
    card.appendChild(makeElement("h1", "Không mở được đồ án"));
    card.appendChild(makeElement("p", result.error ? result.error.message
      : "Đồ án không tồn tại, đang Riêng tư/Nháp, hoặc bạn chưa được mời vào đồ án này."));
    box.appendChild(card);
    return;
  }

  currentDetail = result.data;
  const project = currentDetail.project;
  const owner = currentDetail.owner;

  const head = makeElement("section", null, "card project-card");
  head.appendChild(makeElement("h1", project.name));
  const ownerLine = makeElement("p", null, "owner-identity");
  ownerLine.appendChild(makeAvatar(owner.display_name, owner.avatar_url, "avatar-small"));
  ownerLine.appendChild(document.createTextNode("Chủ đồ án: "));
  const ownerLink = document.createElement("a");
  ownerLink.textContent = owner.display_name;
  ownerLink.href = "#/profile/" + owner.id;
  ownerLine.appendChild(ownerLink);
  head.appendChild(ownerLine);
  head.appendChild(makeElement("p", [project.subject, project.role].filter(Boolean).join(" · ")));
  const badges = makeElement("p", null, "row project-badges");
  addBadge(badges, statusText(project), project.status === "draft" ? "draft" : "completed");
  addBadge(badges, visibilityText(project), project.visibility === "private" ? "private" : "public");
  if (currentDetail.my_invite_role) {
    addBadge(badges, currentDetail.my_invite_role === "lecturer" ? "Giảng viên được mời" : "Thành viên");
  }
  head.appendChild(badges);
  if (project.description) head.appendChild(makeElement("p", project.description));
  head.appendChild(makeElement("p", "Kỹ năng: " + (project.skills || []).join(", ")));
  if (currentDetail.is_owner) {
    const editButton = makeElement("button", "Sửa đồ án");
    editButton.type = "button";
    editButton.onclick = function () {
      fillProjectForm(project);
      window.location.hash = "#/add";
      showScreen("appScreen");
      showPage("projectFormPage");
    };
    head.appendChild(editButton);
  }
  box.appendChild(head);

  const evidenceSection = makeElement("section", null, "card");
  evidenceSection.appendChild(makeElement("h2", "Minh chứng"));
  const evidenceList = currentDetail.evidence || [];
  if (evidenceList.length === 0) {
    evidenceSection.appendChild(makeElement("p", "Đồ án chưa có minh chứng."));
  }
  for (const evidence of evidenceList) {
    evidenceSection.appendChild(makeEvidenceDetailCard(evidence));
  }
  box.appendChild(evidenceSection);

  box.appendChild(makeOverallReviewSection());

  if (currentDetail.is_owner) {
    const inviteManager = await makeInviteManager(project.id);
    if (!isCurrentPublicPageRequest(request)) return;
    box.appendChild(inviteManager);
  }

  if (currentDetail.can_view_scoreboard) {
    await loadScoreboard(project.id, request);
  }
}

function makeEvidenceDetailCard(evidence) {
  const card = makeElement("article", null, "card evidence-card");
  card.dataset.evidenceId = evidence.id || "";
  const title = makeElement("h3", evidence.skill);
  card.appendChild(title);
  card.appendChild(makeElement("p", evidence.description || ""));
  const link = makeExternalLink("Mở link minh chứng", evidence.url);
  if (link) card.appendChild(link);
  else card.appendChild(makeElement("p", evidence.url || ""));
  card.appendChild(makeElement("p",
    "Tự khai: " + evidence.selfScore + " · Điểm minh chứng hiện tại: "
    + formatScore(evidence.final_score)));

  const scoreboard = makeElement("div", null, "scoreboard");
  scoreboard.dataset.scoreboardFor = evidence.id || "";
  if (currentDetail.can_view_scoreboard) {
    scoreboard.appendChild(makeElement("p", "Đang tải bảng chấm..."));
  } else {
    scoreboard.appendChild(makeElement("p", "Bảng chấm có tên chỉ hiện với chủ đồ án và người được mời đã chấp nhận."));
  }
  card.appendChild(scoreboard);

  if (currentDetail.can_grade) {
    const gradeBox = makeElement("div", null, "row");
    const label = document.createElement("label");
    label.textContent = "Chấm minh chứng này";
    const select = document.createElement("select");
    select.className = "grade-select";
    select.dataset.evidenceId = evidence.id || "";
    const emptyOption = document.createElement("option");
    emptyOption.value = "";
    emptyOption.textContent = "Chọn mức chấm";
    select.appendChild(emptyOption);
    const levelLabels = ["0 - Chưa đạt", "1 - Đang hình thành", "2 - Đã thể hiện rõ", "3 - Nổi bật"];
    levelLabels.forEach(function (text, score) {
      const option = document.createElement("option");
      option.value = score;
      option.textContent = text;
      select.appendChild(option);
    });
    label.appendChild(select);
    const button = makeElement("button", "Lưu điểm chấm");
    button.type = "button";
    button.onclick = function () {
      if (select.value === "") return showMessage("Hãy chọn mức chấm minh chứng.");
      saveEvidenceGrade(evidence.id, Number(select.value), button);
    };
    gradeBox.appendChild(label);
    gradeBox.appendChild(button);
    card.appendChild(gradeBox);
  } else if (currentDetail.my_invite_role === "lecturer" && !currentDetail.lecturer_verified) {
    card.appendChild(makeElement("p", "Tài khoản giảng viên chưa được xác thực nên chưa chấm điểm được.", "note"));
  }
  return card;
}

async function loadScoreboard(projectId, request) {
  const result = await supabaseClient.rpc("get_evidence_scoreboard", {
    p_project_id: projectId,
  });
  if (request && !isCurrentPublicPageRequest(request)) return;
  document.querySelectorAll("[data-scoreboard-for]").forEach(function (box) {
    box.innerHTML = "";
    box.appendChild(makeElement("strong", "Bảng chấm công khai tên"));
    if (result.error) {
      box.appendChild(makeElement("p", result.error.message));
      return;
    }
    const grades = (result.data || []).filter(function (grade) {
      return grade.evidence_id === box.dataset.scoreboardFor;
    });
    if (grades.length === 0) {
      box.appendChild(makeElement("p", "Chưa có thành viên hoặc giảng viên nào chấm minh chứng này."));
    }
    for (const grade of grades) {
      const roleText = grade.evaluator_role === "lecturer" ? "Giảng viên" : "Thành viên";
      const gradeLabels = ["Chưa đạt", "Đang hình thành", "Đã thể hiện rõ", "Nổi bật"];
      box.appendChild(makeElement("p",
        roleText + " " + grade.evaluator_name + " chấm: " + grade.score
        + " (" + gradeLabels[grade.score] + ")"));
      if (currentUser && grade.evaluator_id === currentUser.id) {
        const select = document.querySelector(
          '.grade-select[data-evidence-id="' + grade.evidence_id + '"]');
        if (select) select.value = String(grade.score);
      }
    }
  });
}

async function saveEvidenceGrade(evidenceId, score, button) {
  await runWithButton(button, async function () {
    const result = await supabaseClient.from("evidence_grades").upsert({
      project_id: currentDetail.project.id,
      evidence_id: evidenceId,
      evaluator_id: currentUser.id,
      evaluator_role: currentDetail.my_invite_role,
      score: score,
    }, { onConflict: "evidence_id,evaluator_id" });
    if (result.error) return showMessage(result.error.message);
    showMessage("Đã lưu điểm chấm. Bảng chấm hiện rõ tên người chấm.");
    const owner = currentDetail.owner;
    const projectId = currentDetail.project.id;
    await renderProjectDetail(projectId);
    await promptAnonymousComment(owner);
  });
}

function makeOverallReviewSection() {
  const section = makeElement("section", null, "card");
  section.appendChild(makeElement("h2", "Đánh giá tổng thể của giảng viên"));
  section.appendChild(makeElement("p",
    "Đánh giá tổng thể chỉ để tham khảo, không tính thêm vào mạng nhện.", "note"));
  const reviews = currentDetail.overall_reviews || [];
  if (reviews.length === 0) {
    section.appendChild(makeElement("p", "Chưa có giảng viên nào đánh giá tổng thể đồ án này."));
  }
  for (const review of reviews) {
    const card = makeElement("article", null, "card evidence-card");
    const title = makeElement("h3", "Giảng viên " + review.lecturer_name);
    card.appendChild(title);
    const reviewLabels = ["Chưa đạt", "Đang hình thành", "Đã thể hiện rõ", "Nổi bật"];
    const badge = makeElement("span",
      review.level + " - " + reviewLabels[review.level], "badge level-" + review.level);
    card.appendChild(badge);
    card.appendChild(makeElement("p", review.comment));
    card.appendChild(makeElement("p", formatDate(review.updated_at || review.created_at), "note"));
    section.appendChild(card);
  }

  if (currentDetail.can_overall_review) {
    const ownReview = reviews.find(function (review) {
      return currentUser && review.lecturer_id === currentUser.id;
    });
    const formBox = makeElement("div", null, "invite-box");
    formBox.appendChild(makeElement("h3", ownReview ? "Sửa đánh giá tổng thể của bạn" : "Đánh giá tổng thể của bạn"));
    const levelLabel = document.createElement("label");
    levelLabel.textContent = "Mức đánh giá (bắt buộc)";
    const levelSelect = document.createElement("select");
    levelSelect.id = "overallLevelSelect";
    const emptyOption = document.createElement("option");
    emptyOption.value = "";
    emptyOption.textContent = "Chọn mức đánh giá";
    levelSelect.appendChild(emptyOption);
    ["0 - Chưa đạt", "1 - Đang hình thành", "2 - Đã thể hiện rõ", "3 - Nổi bật"]
      .forEach(function (text, level) {
        const option = document.createElement("option");
        option.value = level;
        option.textContent = text;
        option.selected = ownReview && ownReview.level === level;
        levelSelect.appendChild(option);
      });
    levelLabel.appendChild(levelSelect);
    const commentLabel = document.createElement("label");
    commentLabel.textContent = "Bình luận (bắt buộc)";
    const commentInput = document.createElement("textarea");
    commentInput.id = "overallCommentInput";
    commentInput.rows = 4;
    commentInput.maxLength = 1000;
    commentInput.value = ownReview ? ownReview.comment : "";
    commentLabel.appendChild(commentInput);
    const button = makeElement("button", "Lưu đánh giá tổng thể");
    button.type = "button";
    button.onclick = function () {
      saveOverallReview(levelSelect.value, commentInput.value, button);
    };
    formBox.appendChild(levelLabel);
    formBox.appendChild(commentLabel);
    formBox.appendChild(button);
    section.appendChild(formBox);
  }
  return section;
}

async function saveOverallReview(levelValue, comment, button) {
  await runWithButton(button, async function () {
    if (levelValue === "") return showMessage("Hãy chọn mức đánh giá tổng thể.");
    if (!comment.trim()) return showMessage("Hãy viết bình luận cho đánh giá tổng thể.");
    const result = await supabaseClient.from("lecturer_project_reviews").upsert({
      project_id: currentDetail.project.id,
      lecturer_id: currentUser.id,
      level: Number(levelValue),
      comment: comment.trim(),
    }, { onConflict: "project_id,lecturer_id" });
    if (result.error) return showMessage(result.error.message);
    showMessage("Đã lưu đánh giá tổng thể của giảng viên.");
    const owner = currentDetail.owner;
    const projectId = currentDetail.project.id;
    await renderProjectDetail(projectId);
    await promptAnonymousComment(owner);
  });
}

async function makeInviteManager(projectId) {
  const section = makeElement("section", null, "card");
  section.appendChild(makeElement("h2", "Thành viên đồ án"));
  section.appendChild(makeElement("p",
    "Mời bằng email kiểu GitHub. Người được mời phải đăng nhập đúng email đó và bấm chấp nhận mới vào được đồ án. Spider Web không tự gửi email lời mời.", "note"));

  section.appendChild(makeInviteForm(projectId, "member", "Mời thành viên"));
  const lecturerBox = makeElement("div", null, "invite-box");
  lecturerBox.appendChild(makeElement("h3", "Mời giảng viên (nếu có)"));
  lecturerBox.appendChild(makeElement("p",
    "Không bắt buộc. Giảng viên phải có tài khoản giảng viên đã được quản trị viên xác thực mới chấm điểm được.", "note"));
  lecturerBox.appendChild(makeInviteForm(projectId, "lecturer", "Mời giảng viên"));
  section.appendChild(lecturerBox);

  const listBox = makeElement("div", null, "invite-box");
  listBox.appendChild(makeElement("h3", "Lời mời đã gửi"));
  const result = await supabaseClient.rpc("get_project_invites", {
    p_project_id: projectId,
  });
  if (result.error) {
    listBox.appendChild(makeElement("p", result.error.message));
  } else if (!result.data || result.data.length === 0) {
    listBox.appendChild(makeElement("p", "Chưa gửi lời mời nào."));
  } else {
    for (const invite of result.data) {
      const row = makeElement("div", null, "row");
      const roleText = invite.invited_role === "lecturer" ? "Giảng viên" : "Thành viên";
      const statusMap = {
        pending: "Đang chờ",
        accepted: "Đã chấp nhận",
        rejected: "Đã từ chối",
        revoked: "Đã thu hồi",
      };
      row.appendChild(makeElement("span",
        invite.invited_email + " · " + roleText + " · " + (statusMap[invite.status] || invite.status)));
      if (invite.status === "pending" || invite.status === "accepted") {
        const revokeButton = makeElement("button", "Thu hồi", "danger");
        revokeButton.type = "button";
        revokeButton.onclick = function () { revokeInvite(invite.id, projectId, revokeButton); };
        row.appendChild(revokeButton);
      }
      listBox.appendChild(row);
    }
  }
  section.appendChild(listBox);
  return section;
}

function makeInviteForm(projectId, role, buttonText) {
  const row = makeElement("div", null, "row");
  const label = document.createElement("label");
  label.textContent = role === "lecturer" ? "Email giảng viên" : "Email thành viên";
  const input = document.createElement("input");
  input.type = "email";
  input.placeholder = "Email";
  label.appendChild(input);
  const button = makeElement("button", buttonText);
  button.type = "button";
  button.onclick = function () {
    runWithButton(button, async function () {
      const email = input.value.trim();
      if (!email) return showMessage("Nhập email người được mời trước.");
      const result = await supabaseClient.rpc("create_project_invite", {
        p_project_id: projectId,
        p_invited_email: email,
        p_invited_role: role,
      });
      if (result.error) return showMessage(result.error.message);
      let emailSent = false;
      try {
        const emailResult = await supabaseClient.functions.invoke("send-invite-email", {
          body: { invite_id: result.data },
        });
        emailSent = !emailResult.error && emailResult.data && emailResult.data.sent === true;
      } catch (error) {
        emailSent = false;
      }
      showMessage(emailSent
        ? "Đã tạo lời mời và gửi email. Người được mời vẫn cần đăng nhập đúng email để chấp nhận."
        : "Đã tạo lời mời. Thông báo trong web vẫn hoạt động; email chưa gửi vì Edge Function chưa được triển khai hoặc cấu hình.");
      await renderProjectDetail(projectId);
    });
  };
  row.appendChild(label);
  row.appendChild(button);
  return row;
}

async function revokeInvite(inviteId, projectId, button) {
  await runWithButton(button, async function () {
    const result = await supabaseClient.rpc("revoke_project_invite", {
      p_invite_id: inviteId,
    });
    if (result.error) return showMessage(result.error.message);
    showMessage("Đã thu hồi lời mời.");
    await renderProjectDetail(projectId);
  });
}

async function promptAnonymousComment(owner) {
  if (!currentUser || !owner || currentUser.id === owner.id) return;
  anonymousTarget = owner;
  document.getElementById("anonymousPromptTitle").textContent =
    "Liệu bạn có muốn để lại một lời đánh giá ẩn danh về " + owner.display_name + " không?";
  const input = document.getElementById("anonymousCommentInput");
  input.value = "";
  const result = await supabaseClient.rpc("get_my_anonymous_profile_comment", {
    p_target_user_id: owner.id,
  });
  if (!result.error && result.data && result.data.comment) {
    input.value = result.data.comment;
  }
  document.getElementById("anonymousPrompt").classList.remove("hidden");
  input.focus();
}

async function saveAnonymousComment(button) {
  await runWithButton(button, async function () {
    if (!anonymousTarget) return;
    const comment = document.getElementById("anonymousCommentInput").value.trim();
    if (!comment) return showMessage("Hãy viết nội dung bình luận ẩn danh hoặc bấm Bỏ qua.");
    const result = await supabaseClient.rpc("upsert_anonymous_profile_comment", {
      p_target_user_id: anonymousTarget.id,
      p_comment: comment,
    });
    if (result.error) return showMessage(result.error.message);
    document.getElementById("anonymousPrompt").classList.add("hidden");
    showMessage("Đã lưu bình luận ẩn danh. Hồ sơ người nhận không hiện tên người viết.");
    anonymousTarget = null;
  });
}
