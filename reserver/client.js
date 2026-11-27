const DEFAULT_SERVICES = [
  {
    id: "cil-classique-complete",
    family: "Cil a cil",
    title: "Classique - pose complete",
    durationMinutes: 150,
    price: 85,
    description: "Une pose classique naturelle et elegante, ideale pour sublimer le regard."
  },
  {
    id: "cil-classique-3sem",
    family: "Cil a cil",
    title: "Classique - remplissage 3 semaines",
    durationMinutes: 90,
    price: 45,
    description: "Entretien a 3 semaines pour conserver un rendu harmonieux."
  },
  {
    id: "cil-classique-4sem",
    family: "Cil a cil",
    title: "Classique - remplissage 4 semaines",
    durationMinutes: 105,
    price: 55,
    description: "Remplissage plus complet pour entretenir la pose apres 4 semaines."
  },
  {
    id: "volume-leger-complete",
    family: "2D",
    title: "Volume leger - pose complete",
    durationMinutes: 150,
    price: 95,
    description: "Un volume leger, aerien et raffine pour intensifier le regard."
  },
  {
    id: "volume-leger-3sem",
    family: "2D",
    title: "Volume leger - remplissage 3 semaines",
    durationMinutes: 105,
    price: 55,
    description: "Entretien 3 semaines pour conserver la densite du volume leger."
  },
  {
    id: "volume-leger-4sem",
    family: "2D",
    title: "Volume leger - remplissage 4 semaines",
    durationMinutes: 120,
    price: 65,
    description: "Remplissage 4 semaines adapte au volume leger."
  },
  {
    id: "volume-russe-complete",
    family: "3D",
    title: "Volume russe - pose complete",
    durationMinutes: 150,
    price: 105,
    description: "Une pose glamour et intense pour un effet volume plus marque."
  },
  {
    id: "volume-russe-3sem",
    family: "3D",
    title: "Volume russe - remplissage 3 semaines",
    durationMinutes: 105,
    price: 60,
    description: "Entretien a 3 semaines pour preserver le volume du regard."
  },
  {
    id: "volume-russe-4sem",
    family: "3D",
    title: "Volume russe - remplissage 4 semaines",
    durationMinutes: 120,
    price: 70,
    description: "Remplissage plus long pour conserver l'effet volume russe."
  },
  {
    id: "rehaussement-sans-teinture",
    family: "Rehaussement",
    title: "Rehaussement de cils - sans teinture",
    durationMinutes: 75,
    price: 45,
    description: "Courbure elegante et naturelle sans ajout de teinture."
  },
  {
    id: "rehaussement-avec-teinture",
    family: "Rehaussement",
    title: "Rehaussement de cils - avec teinture",
    durationMinutes: 90,
    price: 50,
    description: "Rehaussement accompagne d'une teinture pour un regard plus soutenu."
  },
  {
    id: "depose",
    family: "Depose",
    title: "Depose",
    durationMinutes: 30,
    price: 15,
    description: "Depose douce des extensions. Offerte si une nouvelle pose est realisee."
  }
];

const DEFAULT_CONFIG = {
  mode: "local",
  apiBaseUrl: "",
  timezone: "Europe/Paris"
};

const STORAGE_KEY = "salon-audrey-bookings";
const MAX_WEEKS_AHEAD = 4;
const MIN_DAYS_AHEAD = 3;
const SLOT_STEP_MINUTES = 30;
const DAYS_PER_PAGE = 6;
const CLEANUP_BUFFER_MINUTES = 30;
const REMOTE_REFRESH_INTERVAL_MS = 5000;

const runtimeConfig = {
  ...DEFAULT_CONFIG,
  ...(window.SALON_AS_CONFIG || {})
};

const state = {
  services: [...DEFAULT_SERVICES],
  selectedServiceId: null,
  selectedSlot: null,
  bookings: [],
  occupiedRanges: [],
  beforeAfterItems: [],
  weekOffset: 0,
  provider: null,
  providerMode: "local",
  refreshTimerId: null,
  visibleTabs: ["beforeafter", "reviews", "faq", "about"]
};

const servicesListEl = document.getElementById("servicesList");
const serviceSelectEl = document.getElementById("serviceSelect");
const selectedServiceNameEl = document.getElementById("selectedServiceName");
const selectedServiceDurationEl = document.getElementById("selectedServiceDuration");
const selectedServicePriceEl = document.getElementById("selectedServicePrice");
const selectedSlotInputEl = document.getElementById("selectedSlotInput");
const calendarGridEl = document.getElementById("calendarGrid");
const calendarTitleEl = document.getElementById("calendarTitle");
const bookingFormEl = document.getElementById("bookingForm");
const clientLastNameEl = document.getElementById("clientLastName");
const clientFirstNameEl = document.getElementById("clientFirstName");
const clientPhoneEl = document.getElementById("clientPhone");
const bookingFormPanelEl = document.querySelector(".panel--form");
const feedbackEl = document.getElementById("formFeedback");
const bookingSubmitBtnEl = bookingFormEl ? bookingFormEl.querySelector(".primary-btn") : null;
const prevWeekBtnEl = document.getElementById("prevWeekBtn");
const nextWeekBtnEl = document.getElementById("nextWeekBtn");
const dataModeNoticeEl = document.getElementById("dataModeNotice");
const beforeAfterListEl = document.getElementById("beforeAfterList");
const sectionNavButtons = Array.from(document.querySelectorAll(".hero__section-btn"));
const clientSections = {
  prestations: document.getElementById("clientSectionPrestations"),
  beforeafter: document.getElementById("clientSectionBeforeafter"),
  reviews: document.getElementById("clientSectionReviews"),
  faq: document.getElementById("clientSectionFaq"),
  about: document.getElementById("clientSectionAbout")
};

void init();

async function init() {
  state.provider = createProvider();
  state.providerMode = state.provider.mode;
  renderDataModeNotice();
  attachEvents();

  try {
    const bootstrap = await state.provider.bootstrap();
    state.services = bootstrap.services?.length ? bootstrap.services : [...DEFAULT_SERVICES];
    state.bookings = normalizeBookings(bootstrap.bookings || []);
    state.occupiedRanges = bootstrap.occupiedRanges || deriveOccupiedRangesFromBookings(state.bookings);
    state.beforeAfterItems = normalizeBeforeAfterItems(bootstrap.beforeAfterItems || []);
    state.visibleTabs = normalizeVisibleTabs(bootstrap.visibleTabs);
    state.selectedServiceId = null;
    recordVisitEvent("visit");
  } catch (error) {
    setFeedback("Connexion indisponible. Reservation impossible pour le moment. Merci de reessayer plus tard.", true);
    bookingFormEl.querySelector("button[type=submit]").disabled = true;
    return;
  }

  renderServices();
  populateServiceSelect();
  syncSelectedService();
  renderCalendar();
  renderBeforeAfterItems();
  syncClientSectionVisibility();
  showClientSection("prestations");
  startAutoRefresh();
}

function attachEvents() {
  sectionNavButtons.forEach((button) => {
    button.addEventListener("click", () => {
      showClientSection(button.dataset.section || "prestations");
    });
  });

  serviceSelectEl.addEventListener("change", (event) => {
    updateSelectedService(event.target.value);
  });

  if (clientLastNameEl) {
    clientLastNameEl.addEventListener("input", () => {
      clientLastNameEl.value = formatUppercaseName(clientLastNameEl.value);
    });
  }

  if (clientFirstNameEl) {
    clientFirstNameEl.addEventListener("input", () => {
      clientFirstNameEl.value = formatUppercaseName(clientFirstNameEl.value);
    });
  }

  if (clientPhoneEl) {
    clientPhoneEl.addEventListener("input", () => {
      clientPhoneEl.value = formatPhoneDisplay(clientPhoneEl.value);
    });
  }

  bookingFormEl.addEventListener("submit", handleFormSubmit);
  prevWeekBtnEl.addEventListener("click", () => changeWeek(-1));
  nextWeekBtnEl.addEventListener("click", () => changeWeek(1));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      void refreshRemoteAvailability(false);
    }
  });
  window.addEventListener("focus", () => {
    void refreshRemoteAvailability(false);
  });
}

function showClientSection(sectionKey) {
  if (sectionKey !== "prestations" && !state.visibleTabs.includes(sectionKey)) {
    sectionKey = "prestations";
  }

  Object.entries(clientSections).forEach(([key, sectionEl]) => {
    if (!sectionEl) {
      return;
    }

    const isActive = key === sectionKey;
    sectionEl.classList.toggle("is-active", isActive);
    sectionEl.setAttribute("aria-hidden", String(!isActive));
  });

  sectionNavButtons.forEach((button) => {
    const isActive = button.dataset.section === sectionKey;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  const activeSection = clientSections[sectionKey];
  if (activeSection) {
    activeSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function startAutoRefresh() {
  if (state.providerMode !== "remote") {
    return;
  }

  if (state.refreshTimerId) {
    clearInterval(state.refreshTimerId);
  }

  state.refreshTimerId = window.setInterval(() => {
    void refreshRemoteAvailability(false);
  }, REMOTE_REFRESH_INTERVAL_MS);
}

async function refreshRemoteAvailability(showFeedback) {
  if (state.providerMode !== "remote" || !state.provider?.bootstrap) {
    return;
  }

  try {
    const bootstrap = await state.provider.bootstrap();
    applyRemoteBootstrap(bootstrap, showFeedback);
  } catch (error) {
    if (showFeedback) {
      setFeedback("Impossible d'actualiser les disponibilites pour le moment.", true);
    }
  }
}

function applyRemoteBootstrap(bootstrap, showFeedback) {
  const previousServiceId = state.selectedServiceId;
  const previousSlot = state.selectedSlot;
  const nextServices = bootstrap.services?.length ? bootstrap.services : [...DEFAULT_SERVICES];

  state.services = nextServices;
  state.bookings = normalizeBookings(bootstrap.bookings || []);
  state.occupiedRanges = bootstrap.occupiedRanges || deriveOccupiedRangesFromBookings(state.bookings);
  state.beforeAfterItems = normalizeBeforeAfterItems(bootstrap.beforeAfterItems || []);
  state.visibleTabs = normalizeVisibleTabs(bootstrap.visibleTabs);

  renderServices();
  populateServiceSelect();
  renderBeforeAfterItems();
  syncClientSectionVisibility();

  const selectedServiceStillExists = previousServiceId && state.services.some((service) => service.id === previousServiceId);
  if (selectedServiceStillExists) {
    state.selectedServiceId = previousServiceId;
    serviceSelectEl.value = previousServiceId;
  } else {
    state.selectedServiceId = null;
    state.selectedSlot = null;
    selectedSlotInputEl.value = "";
    if (previousServiceId && showFeedback) {
      setFeedback("La prestation selectionnee n'est plus disponible pour le moment.", true);
    }
  }

  if (state.selectedServiceId && previousSlot) {
    const selectedService = getSelectedService();
    if (selectedService && !isSlotBooked(previousSlot, selectedService.durationMinutes)) {
      state.selectedSlot = previousSlot;
      selectedSlotInputEl.value = formatSlotLabel(previousSlot);
    } else {
      state.selectedSlot = null;
      selectedSlotInputEl.value = "";
      if (showFeedback) {
        setFeedback("Le creneau selectionne n'est plus disponible. Merci d'en choisir un autre.", true);
      }
    }
  }

  syncSelectedService();
  renderCalendar();
}

function createProvider() {
  if (runtimeConfig.mode === "remote" && runtimeConfig.apiBaseUrl) {
    return createRemoteProvider(runtimeConfig.apiBaseUrl);
  }

  return createLocalProvider();
}

function createLocalProvider() {
  return {
    mode: "local",
    async bootstrap() {
      const bookings = normalizeBookings(loadLocalBookings());
      return {
        services: [...DEFAULT_SERVICES],
        bookings,
        occupiedRanges: deriveOccupiedRangesFromBookings(bookings),
        beforeAfterItems: [],
        visibleTabs: ["beforeafter", "reviews", "faq", "about"]
      };
    },
    async createBooking(bookingInput) {
      const bookings = normalizeBookings(loadLocalBookings());
      const booking = {
        ...bookingInput,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        status: "confirmed",
        calendarEventId: null
      };

      bookings.push(booking);
      saveLocalBookings(bookings);

      return {
        booking,
        bookings,
        occupiedRanges: deriveOccupiedRangesFromBookings(bookings)
      };
    }
  };
}

function normalizeVisibleTabs(visibleTabs) {
  if (!Array.isArray(visibleTabs) || visibleTabs.length === 0) {
    return ["beforeafter", "reviews", "faq", "about"];
  }

  return visibleTabs.filter((tabId) => Object.prototype.hasOwnProperty.call(clientSections, tabId) && tabId !== "prestations");
}

function normalizeBeforeAfterItems(items) {
  return (Array.isArray(items) ? items : []).map((item) => ({
    id: item.id || "",
    title: item.title || "Realisation cliente",
    comment: item.comment || "",
    beforeImageUrl: item.beforeImageUrl || "",
    afterImageUrl: item.afterImageUrl || ""
  }));
}

function syncClientSectionVisibility() {
  const activeButton = sectionNavButtons.find((button) => button.classList.contains("is-active"));
  const activeSectionKey = activeButton?.dataset.section || "prestations";

  sectionNavButtons.forEach((button) => {
    const sectionKey = button.dataset.section || "";
    const isAlwaysVisible = sectionKey === "prestations";
    const isVisible = isAlwaysVisible || state.visibleTabs.includes(sectionKey);
    button.hidden = !isVisible;
    button.setAttribute("aria-hidden", String(!isVisible));
  });

  Object.entries(clientSections).forEach(([key, sectionEl]) => {
    if (!sectionEl || key === "prestations") {
      return;
    }

    const isVisible = state.visibleTabs.includes(key);
    sectionEl.hidden = !isVisible;

    if (!isVisible) {
      sectionEl.classList.remove("is-active");
      sectionEl.setAttribute("aria-hidden", "true");
    }
  });

  if (activeSectionKey !== "prestations" && !state.visibleTabs.includes(activeSectionKey)) {
    showClientSection("prestations");
  }
}

function createRemoteProvider(apiBaseUrl) {
  return {
    mode: "remote",
    async bootstrap() {
      return requestApi("bootstrapPublic", {});
    },
    async createBooking(bookingInput) {
      return requestApi("createBooking", {
        booking: bookingInput
      });
    }
  };

  async function requestApi(action, payload) {
    const response = await fetch(apiBaseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({ action, ...payload })
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const result = await response.json();

    if (!result.ok) {
      throw new Error(result.message || "Erreur API");
    }

    return result.data;
  }
}

function renderDataModeNotice() {
  dataModeNoticeEl.textContent = "";
  dataModeNoticeEl.classList.add("is-hidden");
}

function renderBeforeAfterItems() {
  if (!beforeAfterListEl) {
    return;
  }

  beforeAfterListEl.innerHTML = "";

  if (!state.beforeAfterItems.length) {
    beforeAfterListEl.innerHTML = `
      <article class="content-card">
        <p class="content-card__text">Les realisations clientes seront bientot visibles ici.</p>
      </article>
    `;
    return;
  }

  state.beforeAfterItems.forEach((item) => {
    const articleEl = document.createElement("article");
    articleEl.className = "content-card content-card--beforeafter";
    articleEl.innerHTML = `
      <div class="beforeafter-card__media">
        <figure class="beforeafter-card__figure">
          ${item.beforeImageUrl ? `<img src="${escapeHtml(item.beforeImageUrl)}" alt="Avant ${escapeHtml(item.title)}">` : `<div class="beforeafter-card__placeholder">Avant</div>`}
          <figcaption>Avant</figcaption>
        </figure>
        <figure class="beforeafter-card__figure">
          ${item.afterImageUrl ? `<img src="${escapeHtml(item.afterImageUrl)}" alt="Apres ${escapeHtml(item.title)}">` : `<div class="beforeafter-card__placeholder">Apres</div>`}
          <figcaption>Apres</figcaption>
        </figure>
      </div>
      <div class="beforeafter-card__copy">
        <h3>${escapeHtml(item.title)}</h3>
        <p class="content-card__text">${escapeHtml(item.comment)}</p>
      </div>
    `;
    beforeAfterListEl.appendChild(articleEl);
  });
}

function renderServices() {
  const template = document.getElementById("serviceCardTemplate");
  servicesListEl.innerHTML = "";

  state.services.forEach((service) => {
    const fragment = template.content.cloneNode(true);
    fragment.querySelector(".service-card__family").textContent = service.family;
    fragment.querySelector(".service-card__title").textContent = service.title;
    fragment.querySelector(".service-card__duration").textContent = formatDuration(service.durationMinutes);
    fragment.querySelector(".service-card__price").textContent = `${service.price} EUR`;
    fragment.querySelector(".service-card__description").textContent = service.description;
    fragment.querySelector(".secondary-btn").addEventListener("click", () => {
      updateSelectedService(service.id);
      document.querySelector(".panel--booking").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    servicesListEl.appendChild(fragment);
  });
}


function populateServiceSelect() {
  serviceSelectEl.innerHTML = "";

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choisissez une prestation";
  placeholder.disabled = true;
  placeholder.selected = true;
  serviceSelectEl.appendChild(placeholder);

  state.services.forEach((service) => {
    const option = document.createElement("option");
    option.value = service.id;
    option.textContent = `${service.title} - ${service.price} EUR`;
    serviceSelectEl.appendChild(option);
  });
}

function updateSelectedService(serviceId) {
  if (serviceId && serviceId !== state.selectedServiceId) recordVisitEvent("service", serviceId);
  state.selectedServiceId = serviceId;
  state.selectedSlot = null;
  serviceSelectEl.value = serviceId || "";
  selectedSlotInputEl.value = "";
  syncSelectedService();
  renderCalendar();
}

function recordVisitEvent(eventType, serviceId = "") {
  if (runtimeConfig.mode !== "remote" || !runtimeConfig.apiBaseUrl) return;
  fetch(runtimeConfig.apiBaseUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "recordVisitEvent", eventType, serviceId }) }).catch(() => {});
}

function syncSelectedService() {
  const service = getSelectedService();
  if (!service) {
    selectedServiceNameEl.textContent = "Aucune prestation selectionnee";
    selectedServiceDurationEl.textContent = "-";
    selectedServicePriceEl.textContent = "-";
    return;
  }

  selectedServiceNameEl.textContent = service.title;
  selectedServiceDurationEl.textContent = formatDuration(service.durationMinutes);
  selectedServicePriceEl.textContent = `${service.price} EUR`;
}

function renderCalendar() {
  const selectedService = getSelectedService();
  const visibleDays = getVisibleBookingDays();
  calendarGridEl.innerHTML = "";

  if (!selectedService) {
    calendarTitleEl.textContent = "Selectionnez une prestation";
    calendarGridEl.innerHTML = "<p class='empty-state'>Choisissez d'abord une prestation pour voir les creneaux compatibles.</p>";
    prevWeekBtnEl.disabled = true;
    nextWeekBtnEl.disabled = true;
    return;
  }

  if (visibleDays.length === 0) {
    calendarGridEl.innerHTML = "<p class='empty-state'>Aucun jour disponible dans cette fenetre.</p>";
    return;
  }

  const firstDay = visibleDays[0];
  const lastDay = visibleDays[visibleDays.length - 1];
  calendarTitleEl.textContent = `${formatLongDate(firstDay)} au ${formatLongDate(lastDay)}`;

  visibleDays.forEach((day) => {
    const column = document.createElement("article");
    column.className = "day-column";
    column.innerHTML = `
      <h3>${formatDayName(day)}</h3>
      <p class="day-column__date">${formatShortDate(day)}</p>
      <div class="slot-list"></div>
    `;

    const slotList = column.querySelector(".slot-list");
    const slots = getAvailableSlotsForDay(day, selectedService);

    if (slots.length === 0) {
      column.classList.add("day-column--disabled");
      slotList.innerHTML = "<p class='empty-state'>Complet</p>";
    } else {
      slots.forEach((slotIso) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "slot-btn";
        button.textContent = formatTime(slotIso);
        button.addEventListener("click", () => selectSlot(slotIso));

        if (state.selectedSlot === slotIso) {
          button.classList.add("is-selected");
        }

        slotList.appendChild(button);
      });
    }

    calendarGridEl.appendChild(column);
  });

  const maxOffset = Math.max(0, Math.ceil(getEligibleBookingDays().length / DAYS_PER_PAGE) - 1);
  prevWeekBtnEl.disabled = state.weekOffset === 0;
  nextWeekBtnEl.disabled = state.weekOffset >= maxOffset;
}

function selectSlot(slotIso) {
  state.selectedSlot = slotIso;
  selectedSlotInputEl.value = formatSlotLabel(slotIso);
  renderCalendar();

  if (bookingFormPanelEl) {
    bookingFormPanelEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

async function handleFormSubmit(event) {
  event.preventDefault();
  resetFeedback();
  setBookingSubmitState("Reservation en confirmation...", true);

  if (!state.selectedSlot) {
    setFeedback("Les champs marques d'une * sont obligatoires. Merci de choisir un creneau dans le calendrier.", true);
    setBookingSubmitState("Confirmer mon rendez-vous", false);
    return;
  }

  const service = getSelectedService();
  if (!service) {
    setFeedback("Les champs marques d'une * sont obligatoires. Merci de choisir d'abord une prestation.", true);
    setBookingSubmitState("Confirmer mon rendez-vous", false);
    return;
  }
  const formData = new FormData(bookingFormEl);
  const clientLastName = formatUppercaseName(String(formData.get("clientLastName") || "").trim());
  const clientFirstName = formatUppercaseName(String(formData.get("clientFirstName") || "").trim());
  const bookingInput = {
    clientName: buildClientFullName(clientLastName, clientFirstName),
    clientPhone: formatPhoneDisplay(String(formData.get("clientPhone") || "").trim()),
    clientEmail: String(formData.get("clientEmail") || "").trim(),
    clientMessage: String(formData.get("clientMessage") || "").trim(),
    clientWebsite: String(formData.get("clientWebsite") || "").trim(),
    serviceId: service.id,
    serviceTitle: service.title,
    slot: state.selectedSlot,
    durationMinutes: service.durationMinutes
  };

  if (!clientLastName || !clientFirstName || !bookingInput.clientPhone || !bookingInput.clientEmail) {
    setFeedback("Merci de completer tous les champs obligatoires marques d'une *.", true);
    setBookingSubmitState("Confirmer mon rendez-vous", false);
    return;
  }

  if (isSlotBooked(bookingInput.slot, service.durationMinutes)) {
    setFeedback("Ce creneau vient d'etre reserve. Merci d'en choisir un autre.", true);
    renderCalendar();
    setBookingSubmitState("Confirmer mon rendez-vous", false);
    return;
  }

  try {
    const result = await state.provider.createBooking(bookingInput);
    state.bookings = normalizeBookings(result.bookings || []);
    state.occupiedRanges = result.occupiedRanges || deriveOccupiedRangesFromBookings(state.bookings);
    bookingFormEl.reset();
    state.selectedSlot = null;
    selectedSlotInputEl.value = "";
    serviceSelectEl.value = service.id;
    renderCalendar();
    setBookingSubmitState("Reservation confirmee", false);

    setFeedback(
      `Rendez-vous confirme pour ${bookingInput.clientName}, le ${formatSlotLabel(bookingInput.slot)}. Pour toute annulation ou modification, merci d'appeler le 06 18 37 33 33.`
    );
  } catch (error) {
    setFeedback(error.message || "Impossible d'enregistrer la demande pour le moment.", true);
    setBookingSubmitState("Confirmer mon rendez-vous", false);
  }
}

function changeWeek(direction) {
  const maxOffset = Math.max(0, Math.ceil(getEligibleBookingDays().length / DAYS_PER_PAGE) - 1);
  state.weekOffset = Math.min(maxOffset, Math.max(0, state.weekOffset + direction));
  renderCalendar();
}

function getVisibleBookingDays() {
  const days = getEligibleBookingDays();
  const start = state.weekOffset * DAYS_PER_PAGE;
  return days.slice(start, start + DAYS_PER_PAGE);
}

function getEligibleBookingDays() {
  const days = [];
  const today = startOfDay(new Date());
  const firstAllowed = addDays(today, MIN_DAYS_AHEAD);
  const lastAllowed = addDays(today, MAX_WEEKS_AHEAD * 7);

  for (let cursor = new Date(firstAllowed); cursor <= lastAllowed; cursor = addDays(cursor, 1)) {
    if (isWorkingDay(cursor)) {
      days.push(new Date(cursor));
    }
  }

  return days;
}

function getAvailableSlotsForDay(day, service) {
  if (!service) {
    return [];
  }

  const ranges = getWorkingRangesForDay(day);
  const slots = [];

  ranges.forEach(({ startMinutes, endMinutes }) => {
    for (
      let minutes = startMinutes;
      minutes + service.durationMinutes <= endMinutes;
      minutes += SLOT_STEP_MINUTES
    ) {
      const slotDate = withTime(day, minutes);
      const slotIso = slotDate.toISOString();
      if (!isSlotBooked(slotIso, service.durationMinutes)) {
        slots.push(slotIso);
      }
    }
  });

  return slots;
}

function isSlotBooked(slotIso, durationMinutes) {
  const start = new Date(slotIso);
  const end = new Date(start.getTime() + (durationMinutes + CLEANUP_BUFFER_MINUTES) * 60000);

  return state.occupiedRanges.some((range) => {
    const rangeStart = new Date(range.start);
    const rangeEnd = new Date(range.end);
    return start < rangeEnd && end > rangeStart;
  });
}

function deriveOccupiedRangesFromBookings(bookings) {
  return bookings
    .filter((booking) => booking.status !== "cancelled")
    .map((booking) => {
      const start = new Date(booking.slot);
      const end = new Date(start.getTime() + (Number(booking.durationMinutes) + CLEANUP_BUFFER_MINUTES) * 60000);

      return {
        start: start.toISOString(),
        end: end.toISOString()
      };
    });
}

function isWorkingDay(date) {
  const day = date.getDay();
  return day >= 1 && day <= 6;
}

function getWorkingRangesForDay(date) {
  const day = date.getDay();

  if (day === 3 || day === 6) {
    return [{ startMinutes: 9 * 60, endMinutes: 12 * 60 }];
  }

  return [
    { startMinutes: 9 * 60, endMinutes: 16 * 60 },
    { startMinutes: 17 * 60, endMinutes: 19 * 60 }
  ];
}

function loadLocalBookings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch (error) {
    return [];
  }
}

function saveLocalBookings(bookings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
}

function normalizeBookings(bookings) {
  return bookings.map((booking) => ({
    ...booking,
    status: booking.status || "confirmed",
    calendarEventId: booking.calendarEventId || null
  }));
}


function getSelectedService() {
  if (!state.selectedServiceId) {
    return null;
  }
  return state.services.find((service) => service.id === state.selectedServiceId) || state.services[0];
}

function setFeedback(message, isError = false) {
  feedbackEl.textContent = message;
  feedbackEl.classList.toggle("is-error", isError);
}

function resetFeedback() {
  feedbackEl.textContent = "";
  feedbackEl.classList.remove("is-error");
}

function setBookingSubmitState(label, isBusy) {
  if (!bookingSubmitBtnEl) {
    return;
  }

  bookingSubmitBtnEl.textContent = label;
  bookingSubmitBtnEl.disabled = isBusy;
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (remaining === 0) {
    return `${hours} h`;
  }
  return `${hours} h ${String(remaining).padStart(2, "0")}`;
}

function formatLongDate(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long"
  }).format(date);
}

function formatShortDate(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit"
  }).format(date);
}

function formatDayName(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long"
  }).format(date);
}

function formatTime(slotIso) {
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(slotIso));
}

function formatSlotLabel(slotIso) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(slotIso));
}

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function withTime(date, minutesFromMidnight) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  copy.setMinutes(minutesFromMidnight);
  return copy;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatUppercaseName(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trimStart()
    .toUpperCase();
}

function buildClientFullName(lastName, firstName) {
  return [formatUppercaseName(lastName), formatUppercaseName(firstName)]
    .filter((value) => String(value || "").trim() !== "")
    .join(" ")
    .trim();
}

function formatPhoneDisplay(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 10);
  const parts = [];

  for (let index = 0; index < digits.length; index += 2) {
    parts.push(digits.slice(index, index + 2));
  }

  return parts.join(" ");
}
