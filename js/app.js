import { getDashboardUser, loadApplicationsForUser, saveApplicationsForUser } from "./storage.js";

const signedInUser = getDashboardUser();
const signedInUserName = document.getElementById("signed-in-user-name");
signedInUserName.textContent = signedInUser.username;
document.getElementById("user-avatar").textContent = signedInUser.username.trim().charAt(0).toLocaleUpperCase() || "U";
document.getElementById("today-date").textContent = new Intl.DateTimeFormat(undefined, {
  weekday: "long", month: "long", day: "numeric", year: "numeric",
}).format(new Date());
document.getElementById("welcome-copy").textContent = `Welcome back, ${signedInUser.username}. Here is your search at a glance.`;
const applications = loadApplicationsForUser(signedInUser.id);
const applicationForm = document.getElementById("application-entry-form");
const applicationList = document.getElementById("applications-list");
const formMessage = document.getElementById("application-form-message");
const applicationSearchInput = document.getElementById("application-search");
const statusFilterInput = document.getElementById("status-filter");
const dateSortInput = document.getElementById("date-sort");
const applicationDialog = document.getElementById("application-dialog");
const companyNameInput = document.getElementById("company-name");
const jobRoleInput = document.getElementById("job-role");
const applicationDateInput = document.getElementById("application-date");
const statusInput = document.getElementById("application-status");
const companyWebsiteInput = document.getElementById("company-website");
const jobDescriptionInput = document.getElementById("job-description");
const notesInput = document.getElementById("application-notes");
const formTitle = document.getElementById("form-title");
const formStep = document.querySelector(".form-step");
const submitButton = document.getElementById("application-submit-button");
const cancelEditButton = document.getElementById("cancel-edit-button");
const statusNames = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"];
const themeColors = getComputedStyle(document.documentElement);
const statusColors = {
  Applied: themeColors.getPropertyValue("--status-applied").trim(),
  Shortlisted: themeColors.getPropertyValue("--status-shortlisted").trim(),
  Interview: themeColors.getPropertyValue("--status-interview").trim(),
  Selected: themeColors.getPropertyValue("--status-selected").trim(),
  Rejected: themeColors.getPropertyValue("--status-rejected").trim(),
};
let editingApplicationId = null;
let activeView = "all";

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createApplicationId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function showFormMessage(message, messageType) {
  formMessage.textContent = message;
  formMessage.classList.toggle("is-success", messageType === "success");
  formMessage.hidden = false;
}

function clearFormMessage() {
  formMessage.textContent = "";
  formMessage.hidden = true;
  formMessage.classList.remove("is-success");
  applicationForm.querySelectorAll('[aria-invalid="true"]').forEach((field) => field.removeAttribute("aria-invalid"));
}

function showToast(message, type = "success") {
  const region = document.getElementById("toast-region");
  const toast = document.createElement("div");
  toast.className = `toast${type === "error" ? " is-error" : ""}`;
  toast.setAttribute("role", type === "error" ? "alert" : "status");
  toast.textContent = message;
  region.append(toast);
  window.setTimeout(() => {
    toast.classList.add("is-leaving");
    toast.addEventListener("animationend", () => toast.remove(), { once: true });
    window.setTimeout(() => toast.remove(), 250);
  }, 3200);
}

function validateApplicationForm() {
  const today = getLocalDateString();
  applicationDateInput.max = today;
  const requiredFields = [
    { input: companyNameInput, message: "Enter a company name." },
    { input: jobRoleInput, message: "Enter a job role." },
    { input: applicationDateInput, message: "Choose the application date." },
    { input: statusInput, message: "Choose an application status." },
  ];
  const missingField = requiredFields.find(({ input }) => !input.value.trim());
  if (missingField) {
    missingField.input.setAttribute("aria-invalid", "true");
    showFormMessage(missingField.message, "error");
    missingField.input.focus();
    return false;
  }
  if (applicationDateInput.value > today) {
    applicationDateInput.setAttribute("aria-invalid", "true");
    showFormMessage("Application date cannot be later than today. Choose today or an earlier date.", "error");
    applicationDateInput.focus();
    return false;
  }
  if (companyWebsiteInput.value.trim() && (!companyWebsiteInput.validity.valid || !/^https?:\/\//i.test(companyWebsiteInput.value.trim()))) {
    companyWebsiteInput.setAttribute("aria-invalid", "true");
    showFormMessage("Enter a valid website address, or leave this field empty.", "error");
    companyWebsiteInput.focus();
    return false;
  }
  return true;
}

function createTableCell(value) {
  const cell = document.createElement("td");
  cell.textContent = value;
  return cell;
}

function createEmptyStateRow(isFiltered = false) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  const emptyState = document.createElement("div");
  const icon = document.createElement("span");
  const heading = document.createElement("h3");
  const description = document.createElement("p");
  const addButton = document.createElement("button");
  cell.colSpan = 6;
  emptyState.className = "empty-state";
  icon.className = "empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = isFiltered ? "⌕" : "+";
  heading.textContent = isFiltered ? "No matching applications" : "No applications yet";
  description.textContent = isFiltered ? "Try changing your search or filters." : "When you add an opportunity, it will appear here.";
  addButton.className = "button button-secondary";
  addButton.type = "button";
  addButton.textContent = "Add your first application";
  addButton.addEventListener("click", openNewApplicationDialog);
  emptyState.append(icon, heading, description, addButton);
  cell.append(emptyState);
  row.append(cell);
  return row;
}

function createApplicationActionButton(label, className, action, application) {
  const button = document.createElement("button");
  button.className = className;
  button.type = "button";
  button.textContent = label;
  button.setAttribute("aria-label", `${label} ${application.companyName}`);
  button.addEventListener("click", () => action === "edit" ? startEditingApplication(application.id) : deleteApplication(application.id));
  return button;
}

function getVisibleApplications() {
  const searchTerm = applicationSearchInput.value.trim().toLocaleLowerCase();
  const selectedStatus = activeView === "all" ? statusFilterInput.value : activeView;
  const sortNewestFirst = dateSortInput.value === "newest";
  return applications
    .filter((application) => (selectedStatus === "all" || application.status.toLowerCase() === selectedStatus)
      && (`${application.companyName} ${application.jobRole}`).toLocaleLowerCase().includes(searchTerm))
    .sort((first, second) => {
      const dateOrder = first.applicationDate.localeCompare(second.applicationDate);
      return sortNewestFirst ? -dateOrder : dateOrder;
    });
}

function renderApplications() {
  applicationList.replaceChildren();
  const visibleApplications = getVisibleApplications();
  if (visibleApplications.length === 0) {
    const hasActiveFilters = Boolean(applicationSearchInput.value.trim()) || statusFilterInput.value !== "all" || activeView !== "all";
    applicationList.append(createEmptyStateRow(applications.length > 0 || hasActiveFilters));
    return;
  }
  visibleApplications.forEach((application) => {
    const row = document.createElement("tr");
    const statusCell = document.createElement("td");
    const statusBadge = document.createElement("span");
    const formattedDate = new Date(`${application.applicationDate}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    row.append(createTableCell(application.companyName), createTableCell(application.jobRole), createTableCell(formattedDate));
    statusBadge.className = `status-badge status-${application.status.toLowerCase()}`;
    statusBadge.textContent = application.status;
    statusCell.append(statusBadge);
    row.append(statusCell);
    const websiteCell = document.createElement("td");
    const website = (application.companyWebsite || "").trim();
    if (website && /^https?:\/\//i.test(website)) {
      const link = document.createElement("a");
      link.className = "company-link";
      link.href = website;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = website.replace(/^https?:\/\//i, "").replace(/\/$/, "");
      link.setAttribute("aria-label", `Visit ${application.companyName} website (opens in a new tab)`);
      websiteCell.append(link);
    } else {
      websiteCell.textContent = "—";
      websiteCell.className = "company-link is-empty";
    }
    row.append(websiteCell);
    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(createApplicationActionButton("Edit", "row-action-button", "edit", application), createApplicationActionButton("Delete", "row-action-button row-action-delete", "delete", application));
    actionsCell.append(actions);
    row.append(actionsCell);
    applicationList.append(row);
  });
}

function openNewApplicationDialog() {
  editingApplicationId = null;
  resetApplicationForm();
  clearFormMessage();
  applicationDialog.showModal();
  window.setTimeout(() => companyNameInput.focus(), 50);
}

function startEditingApplication(applicationId) {
  const application = applications.find((savedApplication) => savedApplication.id === applicationId);
  if (!application) return;
  editingApplicationId = application.id;
  companyNameInput.value = application.companyName;
  jobRoleInput.value = application.jobRole;
  applicationDateInput.value = application.applicationDate;
  statusInput.value = application.status;
  companyWebsiteInput.value = application.companyWebsite || "";
  jobDescriptionInput.value = application.jobDescription || "";
  notesInput.value = application.notes || "";
  formTitle.textContent = "Edit application details";
  formStep.textContent = "EDITING ENTRY";
  submitButton.textContent = "Update Application";
  cancelEditButton.textContent = "Cancel edit";
  clearFormMessage();
  applicationDialog.showModal();
  window.setTimeout(() => companyNameInput.focus(), 50);
}

function resetApplicationForm() {
  applicationForm.reset();
  editingApplicationId = null;
  formTitle.textContent = "Application details";
  formStep.textContent = "NEW ENTRY";
  submitButton.textContent = "Save Application";
  cancelEditButton.textContent = "Cancel";
  cancelEditButton.hidden = false;
}

function closeApplicationDialog() {
  applicationDialog.close();
  resetApplicationForm();
  clearFormMessage();
}

function closeMobileNavigation() {
  document.getElementById("sidebar").classList.remove("is-open");
  const menuButton = document.getElementById("menu-toggle");
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open navigation");
}

function deleteApplication(applicationId) {
  const application = applications.find((savedApplication) => savedApplication.id === applicationId);
  if (!application || !window.confirm(`Delete the application for ${application.companyName}?`)) return;
  const updatedApplications = applications.filter((savedApplication) => savedApplication.id !== applicationId);
  if (!saveApplicationsForUser(signedInUser.id, updatedApplications)) {
    showToast("Could not save this change. Check available browser storage and try again.", "error");
    return;
  }
  applications.splice(0, applications.length, ...updatedApplications);
  if (editingApplicationId === applicationId) closeApplicationDialog();
  renderApplications();
  updateStatistics();
  showToast("Application deleted.");
}

function updateStatistics() {
  const statistics = {
    total: applications.length,
    applied: applications.filter((application) => application.status === "Applied").length,
    shortlisted: applications.filter((application) => application.status === "Shortlisted").length,
    interview: applications.filter((application) => application.status === "Interview").length,
    rejected: applications.filter((application) => application.status === "Rejected").length,
    selected: applications.filter((application) => application.status === "Selected").length,
  };
  statistics.active = statistics.applied + statistics.shortlisted + statistics.interview;
  Object.entries(statistics).forEach(([status, count]) => {
    document.querySelectorAll(`[data-stat="${status}"]`).forEach((statistic) => {
      const previous = Number(statistic.textContent) || 0;
      statistic.textContent = count;
      if (statistic.classList.contains("stat-value") && previous !== count && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        statistic.animate([{ transform: "translateY(4px)", opacity: 0.45 }, { transform: "translateY(0)", opacity: 1 }], { duration: 240, easing: "ease-out" });
      }
    });
  });
  document.querySelector(".record-count").textContent = `${statistics.total} ${statistics.total === 1 ? "application" : "applications"}`;
  renderAnalytics(statistics);
}

function renderAnalytics(statistics) {
  document.getElementById("donut-total").textContent = statistics.total;
  renderStatusDonut(statistics);
  renderMonthlyChart();
  renderJourney(statistics);
}

function renderStatusDonut(statistics) {
  const segments = document.getElementById("status-donut-segments");
  const legend = document.getElementById("status-legend");
  segments.replaceChildren();
  legend.replaceChildren();
  let offset = 0;

  statusNames.forEach((status) => {
    const count = statistics[status.toLowerCase()] || 0;
    const percentage = statistics.total ? (count / statistics.total) * 100 : 0;
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "72");
    circle.setAttribute("cy", "72");
    circle.setAttribute("r", "54");
    circle.setAttribute("pathLength", "100");
    circle.setAttribute("stroke", statusColors[status]);
    circle.setAttribute("stroke-dasharray", "0 100");
    circle.setAttribute("stroke-dashoffset", `${-offset}`);
    circle.setAttribute("class", "donut-segment");
    circle.setAttribute("aria-hidden", "true");
    segments.append(circle);
    window.requestAnimationFrame(() => circle.setAttribute("stroke-dasharray", `${percentage} ${100 - percentage}`));
    offset += percentage;

    const item = document.createElement("li");
    const marker = document.createElement("span");
    const label = document.createElement("span");
    const value = document.createElement("strong");
    marker.className = "legend-marker";
    marker.style.backgroundColor = statusColors[status];
    marker.setAttribute("aria-hidden", "true");
    label.className = "legend-label";
    label.textContent = status;
    value.textContent = `${count} (${Math.round(percentage)}%)`;
    item.append(marker, label, value);
    legend.append(item);
  });
}

function getRecentMonths() {
  const current = new Date();
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(current.getFullYear(), current.getMonth() - (5 - index), 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return {
      key,
      label: date.toLocaleDateString(undefined, { month: "short" }),
      year: date.getFullYear(),
    };
  });
}

function renderMonthlyChart() {
  const chart = document.getElementById("monthly-chart");
  const months = getRecentMonths();
  const counts = new Map(months.map(({ key }) => [key, 0]));
  applications.forEach((application) => {
    const date = new Date(`${application.applicationDate}T00:00:00`);
    if (Number.isNaN(date.getTime())) return;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    if (counts.has(key)) counts.set(key, counts.get(key) + 1);
  });
  const maxCount = Math.max(1, ...counts.values());
  chart.replaceChildren();
  months.forEach(({ key, label, year }) => {
    const count = counts.get(key);
    const column = document.createElement("div");
    const value = document.createElement("span");
    const track = document.createElement("div");
    const fill = document.createElement("div");
    const monthLabel = document.createElement("span");
    column.className = "bar-column";
    column.setAttribute("aria-label", `${label} ${year}: ${count} ${count === 1 ? "application" : "applications"}`);
    value.className = "bar-value";
    value.textContent = count;
    track.className = "bar-track";
    fill.className = "bar-fill";
    const fillHeight = count ? `${Math.max(8, (count / maxCount) * 100)}%` : "0%";
    fill.style.height = "0%";
    window.requestAnimationFrame(() => fill.style.height = fillHeight);
    track.title = `${label} ${year}: ${count} ${count === 1 ? "application" : "applications"}`;
    track.append(fill);
    monthLabel.className = "bar-label";
    monthLabel.textContent = label;
    column.append(value, track, monthLabel);
    chart.append(column);
  });
  chart.setAttribute("aria-label", `Monthly applications for the past six months: ${months.map(({ key, label }) => `${label} ${counts.get(key)}`).join(", ")}`);
}

function renderJourney(statistics) {
  const journey = document.getElementById("journey-list");
  journey.replaceChildren();
  const journeyStatuses = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"];
  journeyStatuses.forEach((status) => {
    const count = statistics[status.toLowerCase()] || 0;
    const row = document.createElement("div");
    const heading = document.createElement("div");
    const label = document.createElement("span");
    const value = document.createElement("strong");
    const track = document.createElement("div");
    const fill = document.createElement("span");
    row.className = `journey-row journey-${status.toLowerCase()}`;
    heading.className = "journey-heading";
    label.textContent = status === "Rejected" ? "Rejected separately" : status;
    value.textContent = `${count} / ${statistics.total}`;
    track.className = "journey-track";
    track.setAttribute("aria-hidden", "true");
    const fillWidth = statistics.total ? `${(count / statistics.total) * 100}%` : "0%";
    fill.style.width = "0%";
    window.requestAnimationFrame(() => fill.style.width = fillWidth);
    track.append(fill);
    heading.append(label, value);
    row.append(heading, track);
    journey.append(row);
  });
}

applicationForm.addEventListener("submit", (event) => {
  event.preventDefault();
  clearFormMessage();
  if (!validateApplicationForm()) return;
  const wasEditing = Boolean(editingApplicationId);
  const updatedApplication = {
    id: editingApplicationId || createApplicationId(),
    companyName: companyNameInput.value.trim(),
    jobRole: jobRoleInput.value.trim(),
    applicationDate: applicationDateInput.value,
    status: statusInput.value,
    companyWebsite: companyWebsiteInput.value.trim(),
    jobDescription: jobDescriptionInput.value.trim(),
    notes: notesInput.value.trim(),
  };
  const applicationIndex = applications.findIndex((application) => application.id === editingApplicationId);
  const updatedApplications = [...applications];
  if (wasEditing && applicationIndex !== -1) updatedApplications[applicationIndex] = updatedApplication;
  else updatedApplications.push(updatedApplication);
  if (!saveApplicationsForUser(signedInUser.id, updatedApplications)) {
    showFormMessage("This browser could not save your application. Check available storage and try again.", "error");
    return;
  }
  applications.splice(0, applications.length, ...updatedApplications);
  renderApplications();
  updateStatistics();
  closeApplicationDialog();
  showToast(wasEditing ? "Application updated successfully." : "Application added successfully.");
});

applicationSearchInput.addEventListener("input", renderApplications);
statusFilterInput.addEventListener("change", renderApplications);
dateSortInput.addEventListener("change", renderApplications);
document.getElementById("add-application-button").addEventListener("click", openNewApplicationDialog);
document.getElementById("close-dialog-button").addEventListener("click", closeApplicationDialog);
cancelEditButton.addEventListener("click", closeApplicationDialog);
applicationDialog.addEventListener("click", (event) => {
  if (event.target === applicationDialog) closeApplicationDialog();
});
applicationDialog.addEventListener("close", () => {
  resetApplicationForm();
  clearFormMessage();
});
applicationForm.addEventListener("input", clearFormMessage);
applicationForm.addEventListener("change", clearFormMessage);

document.querySelectorAll(".nav-link[data-view]").forEach((link) => {
  link.addEventListener("click", () => {
    activeView = link.dataset.view;
    document.querySelectorAll(".nav-link[data-view]").forEach((navLink) => {
      navLink.classList.toggle("is-active", navLink === link);
      if (navLink === link) navLink.setAttribute("aria-current", "page");
      else navLink.removeAttribute("aria-current");
    });
    statusFilterInput.value = "all";
    const title = activeView === "all" ? (link.textContent.trim().startsWith("Dashboard") ? "Dashboard" : "All Applications") : `${activeView.charAt(0).toUpperCase()}${activeView.slice(1)} Applications`;
    document.getElementById("applications-title").textContent = title === "Dashboard" ? "All Applications" : title;
    document.getElementById("breadcrumb-title").textContent = title;
    document.getElementById("page-title").textContent = title;
    document.getElementById("applications-subtitle").textContent = activeView === "all" ? "Track every opportunity in one place." : `Applications with ${activeView} status.`;
    renderApplications();
    closeMobileNavigation();
  });
});

document.getElementById("menu-toggle").addEventListener("click", (event) => {
  const isOpen = document.getElementById("sidebar").classList.toggle("is-open");
  event.currentTarget.setAttribute("aria-expanded", String(isOpen));
  event.currentTarget.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
});
document.addEventListener("click", (event) => {
  const sidebar = document.getElementById("sidebar");
  const menu = document.getElementById("menu-toggle");
  if (sidebar.classList.contains("is-open") && !sidebar.contains(event.target) && !menu.contains(event.target)) {
    closeMobileNavigation();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.getElementById("sidebar").classList.contains("is-open")) {
    closeMobileNavigation();
    document.getElementById("menu-toggle").focus();
  }
});

applicationDateInput.max = getLocalDateString();
renderApplications();
updateStatistics();
