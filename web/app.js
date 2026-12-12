"use strict";

(() => {
  const $ = (id) => document.getElementById(id);

  const els = {
    search: $("search"),
    chips: $("groupChips"),
    status: $("resultStatus"),
    reset: $("resetFilters"),
    groups: $("groups"),
    loading: $("loading"),
    error: $("error"),
    errorDetail: $("errorDetail"),
    retry: $("retry"),
    empty: $("emptyState"),
    statGroups: $("statGroups"),
    statEvents: $("statEvents"),
    statNews: $("statNews"),
    statUpdated: $("statUpdated"),
    statUpdatedNote: $("statUpdatedNote"),
  };

  const categoryButtons = [...document.querySelectorAll(".segment[data-category]")];
  const state = { query: "", category: "all", group: "all", ready: false };

  const dateFmt = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function parseDate(value) {
    if (!value) return null;
    const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
    const date = new Date(isoDate ? `${value}T00:00:00` : value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDay(value) {
    const date = parseDate(value);
    return date ? dateFmt.format(date) : "";
  }

  function safeUrl(value) {
    try {
      const url = new URL(String(value));
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function asList(value) {
    return Array.isArray(value)
      ? value.filter((item) => item && typeof item === "object")
      : [];
  }

  function text(value, fallback = "") {
    return typeof value === "string" && value.trim() ? value.trim() : fallback;
  }

  function formatScore(score) {
    return Number.isInteger(score) ? String(score) : score.toFixed(1);
  }

  function arrow() {
    const span = el("span", "cta__arrow", "↗");
    span.setAttribute("aria-hidden", "true");
    return span;
  }

  function setLink(anchor, url) {
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener";
  }

  function searchable(...values) {
    return values
      .filter((value) => typeof value === "string" && value)
      .join(" ")
      .toLowerCase();
  }

  function deadlineEl(event) {
    const dateText = formatDay(event.deadline);
    const days = Number.isFinite(event.days_left) ? Math.trunc(event.days_left) : null;
    if (!dateText && days === null) return null;

    const wrap = el("span", "meta__item meta__deadline");

    if (dateText) {
      wrap.append("Closes ");
      const time = el("time", "", dateText);
      time.dateTime = String(event.deadline);
      wrap.append(time);
    }

    if (days !== null) {
      if (dateText) wrap.append("·");
      const left = el(
        "span",
        "days",
        days < 0
          ? "Closed"
          : days === 0
            ? "Last day"
            : `${days} day${days === 1 ? "" : "s"} left`,
      );
      if (days < 0) left.classList.add("days--closed");
      else if (days <= 7) left.classList.add("days--urgent");
      wrap.append(left);
    }

    return wrap;
  }

  function eventCard(event, groupName, groupDescription) {
    const url = safeUrl(event.url);
    if (!url) return null;

    const title = text(event.title, "Untitled event");
    const summary = text(event.summary);
    const category = text(event.category, "Event");
    const platform = text(event.platform);
    const location = text(event.location);

    const card = el("a", "card card--event");
    setLink(card, url);

    const top = el("div", "card__top");
    top.append(el("span", "pill pill--event", category));
    if (platform) top.append(el("span", "card__source", platform));

    card.append(top, el("h4", "card__title", title));
    if (summary) card.append(el("p", "card__summary", summary));

    const meta = el("div", "card__meta");
    if (location) meta.append(el("span", "meta__item", location));
    const deadline = deadlineEl(event);
    if (deadline) meta.append(deadline);
    if (meta.childElementCount) card.append(meta);

    const foot = el("div", "card__foot");
    if (typeof event.score === "number" && Number.isFinite(event.score)) {
      const score = el("span", "score");
      const star = el("span", "score__star", "★");
      star.setAttribute("aria-hidden", "true");
      score.append(star, document.createTextNode(` ${formatScore(event.score)}`));
      score.title = "Relevance score out of 10";
      score.setAttribute(
        "aria-label",
        `Relevance score ${formatScore(event.score)} out of 10`,
      );
      foot.append(score);
    }

    const cta = el("span", "card__cta");
    cta.append("View event", arrow());
    foot.append(cta);
    card.append(foot);

    card.dataset.category = "events";
    card.dataset.search = searchable(
      groupName,
      groupDescription,
      title,
      summary,
      category,
      platform,
      location,
    );
    return card;
  }

  function newsCard(item, groupName, groupDescription) {
    const url = safeUrl(item.url);
    if (!url) return null;

    const title = text(item.title, "Untitled story");
    const summary = text(item.summary);
    const source = text(item.source, "Source");
    const published = parseDate(item.published_at);

    const card = el("a", "card card--news");
    setLink(card, url);

    const top = el("div", "card__top");
    top.append(el("span", "pill pill--news", "News"));
    top.append(el("span", "card__source", source));

    card.append(top, el("h4", "card__title", title));
    if (summary) card.append(el("p", "card__summary", summary));

    if (published) {
      const meta = el("div", "card__meta");
      const time = el("time", "meta__item", dateFmt.format(published));
      time.dateTime = String(item.published_at);
      meta.append(time);
      card.append(meta);
    }

    const foot = el("div", "card__foot");
    const cta = el("span", "card__cta");
    cta.append("Read story", arrow());
    foot.append(cta);
    card.append(foot);

    card.dataset.category = "news";
    card.dataset.search = searchable(
      groupName,
      groupDescription,
      title,
      summary,
      source,
    );
    return card;
  }

  function makeChip(value, label) {
    const chip = el("button", "chip", label);
    chip.type = "button";
    chip.dataset.group = value;
    chip.setAttribute("aria-pressed", String(value === state.group));
    return chip;
  }

  function renderChips(groups) {
    const fragment = document.createDocumentFragment();
    fragment.append(makeChip("all", "All groups"));
    groups.forEach((group) => {
      fragment.append(makeChip(group.id, group.name));
    });
    els.chips.replaceChildren(fragment);
  }

  function renderBlock(kind, title, cards) {
    const block = el("div", "group__block");
    const heading = el("h3", "group__subhead");
    heading.append(
      el("span", "", title),
      document.createTextNode(" "),
      el("span", "group__count", cards.length),
    );

    const grid = el("div", "cards");
    cards.forEach((card) => grid.append(card));

    block.append(heading, grid);
    block.dataset.kind = kind;
    return block;
  }

  function renderGroup(group, index) {
    const section = el("section", "group");
    section.dataset.group = group.id;
    section.setAttribute("aria-labelledby", `group-${index}-title`);

    const head = el("header", "group__head");
    const titleWrap = el("div", "group__title");
    titleWrap.append(
      el("p", "group__kicker", `Interest group ${String(index + 1).padStart(2, "0")}`),
    );

    const heading = el("h2", "", group.name);
    heading.id = `group-${index}-title`;
    titleWrap.append(heading);

    if (group.description) {
      titleWrap.append(el("p", "group__desc", group.description));
    }

    const meta = el("div", "group__meta");
    meta.append(
      el("span", "meta-pill", `${group.events.length} event${group.events.length === 1 ? "" : "s"}`),
      el("span", "meta-pill", `${group.news.length} news`),
    );

    head.append(titleWrap, meta);
    section.append(head);

    const eventCards = group.events
      .map((event) => eventCard(event, group.name, group.description))
      .filter(Boolean);
    const newsCards = group.news
      .map((item) => newsCard(item, group.name, group.description))
      .filter(Boolean);

    if (eventCards.length) {
      section.append(renderBlock("events", "Upcoming events", eventCards));
    }
    if (newsCards.length) {
      section.append(renderBlock("news", "Latest news", newsCards));
    }
    if (!eventCards.length && !newsCards.length) {
      section.append(
        el(
          "p",
          "group__empty",
          "Nothing curated for this group this week — check back after the next run.",
        ),
      );
    }

    return section;
  }

  function normalizeGroups(rawGroups) {
    return rawGroups
      .filter((group) => group && typeof group === "object")
      .map((group, index) => ({
        id: String(group.id ?? `group-${index}`),
        name: text(group.name, "Untitled interest group"),
        description: text(group.description),
        events: asList(group.events),
        news: asList(group.news),
      }));
  }

  function updateStats(groups, eventCount, newsCount, generatedAt) {
    els.statGroups.textContent = String(groups);
    els.statEvents.textContent = String(eventCount);
    els.statNews.textContent = String(newsCount);

    const updated = parseDate(generatedAt);
    if (updated) {
      els.statUpdated.textContent = dateFmt.format(updated);
      els.statUpdatedNote.textContent = `Last updated · ${timeFmt.format(updated)}`;
      els.statUpdated.title = updated.toLocaleString();
    } else {
      els.statUpdated.textContent = "—";
      els.statUpdatedNote.textContent = "Last updated";
    }
  }

  function render(data) {
    const groups = normalizeGroups(data.interest_groups);
    if (!groups.length) {
      throw new Error("data.json contains no interest groups yet.");
    }

    const fragment = document.createDocumentFragment();
    groups.forEach((group, index) => fragment.append(renderGroup(group, index)));
    els.groups.replaceChildren(fragment);

    renderChips(groups);
    const eventCount = groups.reduce((sum, group) => sum + group.events.length, 0);
    const newsCount = groups.reduce((sum, group) => sum + group.news.length, 0);
    updateStats(groups.length, eventCount, newsCount, data.generated_at);

    state.ready = true;
    els.loading.hidden = true;
    els.error.hidden = true;
    applyFilters();
  }

  function syncControls() {
    categoryButtons.forEach((button) => {
      const active = button.dataset.category === state.category;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    els.chips.querySelectorAll(".chip").forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip.dataset.group === state.group));
    });
    els.reset.hidden = !isFiltered();
  }

  function isFiltered() {
    return state.query !== "" || state.category !== "all" || state.group !== "all";
  }

  function applyFilters() {
    if (!state.ready) return;

    const query = state.query.trim().toLowerCase();
    let visibleGroups = 0;
    let visibleEvents = 0;
    let visibleNews = 0;

    els.groups.querySelectorAll(".group").forEach((section) => {
      const groupMatches = state.group === "all" || section.dataset.group === state.group;
      let sectionCount = 0;

      section.querySelectorAll(".group__block").forEach((block) => {
        let blockCount = 0;

        block.querySelectorAll(".card").forEach((card) => {
          const categoryMatches =
            state.category === "all" || card.dataset.category === state.category;
          const queryMatches = !query || card.dataset.search.includes(query);
          const visible = groupMatches && categoryMatches && queryMatches;

          card.hidden = !visible;
          if (!visible) return;

          blockCount += 1;
          if (card.dataset.category === "events") visibleEvents += 1;
          else visibleNews += 1;
        });

        block.hidden = blockCount === 0;
        const count = block.querySelector(".group__count");
        if (count) count.textContent = String(blockCount);
        sectionCount += blockCount;
      });

      section.hidden = sectionCount === 0;
      if (sectionCount > 0) visibleGroups += 1;
    });

    const visibleTotal = visibleEvents + visibleNews;
    els.empty.hidden = visibleTotal > 0;
    els.groups.hidden = visibleTotal === 0;
    els.reset.hidden = !isFiltered();

    if (visibleTotal === 0) {
      els.status.textContent = "No matches — try a broader search or clear the filters.";
    } else if (!isFiltered()) {
      els.status.textContent = `Showing ${visibleEvents} events and ${visibleNews} news items across ${visibleGroups} interest groups.`;
    } else {
      const parts = [];
      if (visibleEvents) parts.push(`${visibleEvents} event${visibleEvents === 1 ? "" : "s"}`);
      if (visibleNews) parts.push(`${visibleNews} news item${visibleNews === 1 ? "" : "s"}`);
      els.status.textContent = `Showing ${parts.join(" and ")} across ${visibleGroups} interest group${visibleGroups === 1 ? "" : "s"}.`;
    }
  }

  function clearFilters() {
    state.query = "";
    state.category = "all";
    state.group = "all";
    els.search.value = "";
    syncControls();
    applyFilters();
    els.search.focus();
  }

  function showError(error) {
    console.error("Mu-Hive: could not load data.json", error);
    els.loading.hidden = true;
    els.groups.hidden = true;
    els.empty.hidden = true;
    els.error.hidden = false;
    els.errorDetail.textContent = `The digest could not be fetched (${error.message || "unknown error"}).`;
    els.status.textContent = "Digest unavailable.";

    els.statGroups.textContent = "—";
    els.statEvents.textContent = "—";
    els.statNews.textContent = "—";
    els.statUpdated.textContent = "—";
    els.statUpdatedNote.textContent = "Last updated";
    els.statUpdated.removeAttribute("title");
  }

  async function load() {
    state.ready = false;
    els.error.hidden = true;
    els.empty.hidden = true;
    els.groups.hidden = true;
    els.loading.hidden = false;
    els.status.textContent = "Loading the weekly digest…";

    try {
      const response = await fetch("data.json", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`data.json returned HTTP ${response.status}`);
      }
      const data = await response.json();
      if (!data || !Array.isArray(data.interest_groups)) {
        throw new Error("data.json is missing the interest_groups array.");
      }
      render(data);
    } catch (error) {
      showError(error);
    }
  }

  categoryButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.category = button.dataset.category;
      syncControls();
      applyFilters();
    });
  });

  els.chips.addEventListener("click", (event) => {
    const chip = event.target.closest("button.chip");
    if (!chip) return;
    state.group = chip.dataset.group;
    syncControls();
    applyFilters();
  });

  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    syncControls();
    applyFilters();
  });

  els.reset.addEventListener("click", clearFilters);
  els.retry.addEventListener("click", load);
  document.querySelectorAll("[data-clear]").forEach((button) => {
    button.addEventListener("click", clearFilters);
  });

  load();
})();
