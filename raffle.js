"use strict";
(async () => {
    const root = document.getElementById("community-content"), C = window.RSCRaffleCore;
    let actor;
    try { actor = await RSCAuth.requireEmployee(); if (!RSCAuth.canPage("raffle", actor)) return } catch { return }
    // All names and results are local to this signed-in user's browser tab.
    const storageKey = "rsc.raffle.v1:" + actor.userId;
    const e = (tag, cls = "", value) => { const node = document.createElement(tag); if (cls) node.className = cls; if (value !== undefined) node.textContent = value; return node };
    const btn = (label, fn, cls = "button secondary", editing = false) => { const b = e("button", cls, label); b.type = "button"; b.onclick = fn; if (editing) b.dataset.raffleEdit = "true"; return b };
    const mark = node => { node.dataset.raffleEdit = "true"; return node };
    const fmt = n => n.toLocaleString("en-US");
    const field = (label, input) => { const l = e("label", "raffle-field"); l.append(e("span", "", label), input); return l };
    const moneySafe = x => { const s = String(x ?? ""); return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"' };
    const dateFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    let state = C.initial();
    try { const raw = sessionStorage.getItem(storageKey); if (raw) state = C.cleanState(JSON.parse(raw)) } catch { }
    let busy = false, rotation = 0, displayEntries = state.entries.map(x => ({ ...x })), filter = "";
    const wrap = e("div", "raffle-wrap"), heading = e("section", "raffle-heading"), titleArea = e("div");
    titleArea.append(e("p", "eyebrow", "RSC / EVENTS"), e("h1", "", "Raffle wheel."), e("p", "", "Draw names, attach prizes, and announce winners."));
    const headingActions = e("div", "raffle-actions");
    const upload = e("input", "raffle-file"); upload.type = "file"; upload.accept = ".json,application/json"; mark(upload);
    const download = (name, content, type) => { const url = URL.createObjectURL(new Blob([content], { type })); const a = e("a"); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000) };
    const filename = () => state.event.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "rsc-raffle";
    const saveFile = btn("Save event", () => download(filename() + ".json", JSON.stringify(state, null, 2), "application/json"), "button secondary", true);
    const loadFile = btn("Load event", () => upload.click(), "button secondary", true);
    const reset = btn("New event", () => { if ((state.entries.length || state.prizes.length || state.history.length || state.event) && !confirm("Start a new event? Current entries, prizes, and results in this tab will be cleared. Export the event first if needed.")) return; state = C.initial(); filter = ""; search.value = ""; nameInput.value = ""; names.value = ""; prizesInput.value = ""; save(); renderAll(true); announce("New raffle ready.") }, "button secondary", true);
    headingActions.append(saveFile, loadFile, reset, upload); heading.append(titleArea, headingActions); wrap.append(heading);
    const grid = e("div", "raffle-grid"), stage = e("section", "raffle-panel raffle-stage"), stageHead = e("div", "raffle-stage-head"), stageTitle = e("div");
    const eventName = e("h2", "raffle-event-name", "RSC raffle"), stats = e("div", "raffle-stage-meta"), entrantStat = e("span", "raffle-stat"), ticketStat = e("span", "raffle-stat");
    stats.append(entrantStat, ticketStat); stageTitle.append(eventName, stats);
    const present = btn("Presentation mode", toggleFullscreen, "button secondary");
    stageHead.append(stageTitle, present); stage.append(stageHead);
    const wheelShell = e("div", "raffle-wheel-shell"), canvas = e("canvas"), pointer = e("span", "raffle-pointer"), hub = e("div", "raffle-hub");

    const logo = document.createElement("img");
    logo.src = "https://r2.fivemanage.com/JqAwMMxVg4LMQnznnlNSl/RSC/RisingSunCustomsEmblem.png";
    logo.alt = "Rising Sun Customs";

    hub.appendChild(logo);
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Raffle wheel, segments weighted by ticket count"); pointer.setAttribute("aria-hidden", "true"); hub.setAttribute("aria-hidden", "true");
    wheelShell.append(canvas, pointer, hub); stage.append(wheelShell);
    const next = e("div", "raffle-next"), nextText = e("div"), nextLabel = e("span", "raffle-muted", "NEXT SPIN"), nextPrize = e("strong", "", "No prize attached"), attachLabel = e("label", "raffle-option"), attach = mark(e("input")); attach.type = "checkbox"; attach.setAttribute("aria-label", "Attach the next queued prize to this spin"); attachLabel.style.margin = "0"; attachLabel.append(attach, e("span", "", "Attach prize")); nextText.append(nextLabel, nextPrize); next.append(nextText, attachLabel); stage.append(next);
    const spin = btn("Spin the wheel", startSpin, "button primary raffle-spin");
    stage.append(spin);
    const result = e("div", "raffle-result"), resultText = e("div"), resultLabel = e("p", "raffle-muted", "LAST WINNER"), winner = e("div", "raffle-winner", "No draws yet"), award = e("div", "raffle-award");
    resultText.append(resultLabel, winner, award); const copyWinner = btn("Copy", () => { const r = state.history.at(-1); if (r) copy(r.winner + (r.prize ? " — " + r.prize : ""), "Winner copied.") }, "button secondary", true);
    result.append(resultText, copyWinner); result.setAttribute("aria-live", "polite"); stage.append(result);
    const stageStatus = e("p", "raffle-status"); stageStatus.setAttribute("role", "status"); stage.append(stageStatus); grid.append(stage);
    const side = e("div", "raffle-stack"), settings = e("section", "raffle-panel raffle-settings");
    settings.append(e("h2", "", "Event settings"), e("p", "raffle-muted", "Name your draw and choose how repeat winners are handled."));
    const nameInput = mark(e("input")); nameInput.type = "text"; nameInput.placeholder = "e.g. Rising Sun: Most Wanted"; nameInput.maxLength = 100; const eventField = field("Event name", nameInput); eventField.style.marginTop = "12px"; settings.append(eventField);
    const remove = mark(e("input")); remove.type = "checkbox"; const removeLabel = e("label", "raffle-option"), removeCopy = e("span", "", "Remove winner after each spin"); removeCopy.append(e("small", "", "Removes all of that person's tickets for the next draw.")); removeLabel.append(remove, removeCopy); settings.append(removeLabel); side.append(settings);
    const entryPanel = e("section", "raffle-panel"), entryHeader = e("div", "raffle-controls-title"), entryTitle = e("div"); entryTitle.append(e("h2", "", "Entrants"), e("p", "raffle-muted", "One line per name; use Name | 5 for five tickets.")); const entryCount = e("strong", "", "0 names"); entryHeader.append(entryTitle, entryCount); entryPanel.append(entryHeader);
    const names = mark(e("textarea")); names.placeholder = "Alex Morgan\nJordan Smith | 3\nTaylor Cruz"; names.rows = 4; names.setAttribute("aria-label", "Entrant names, one per line with optional ticket count");
    const entryForm = e("form"); entryForm.append(names);
    const entryButtons = e("div", "raffle-input-row"), add = btn("+ Add names", () => { }, "button primary", true); add.type = "submit"; const clearEntries = btn("Clear entrants", () => { if (state.entries.length && confirm("Remove all current entrants? Existing draw history is kept.")) { state.entries = []; save(); renderAll(true); announce("Entrants cleared.") } }, "button secondary", true); entryButtons.append(add, clearEntries); entryForm.append(entryButtons); entryPanel.append(entryForm);
    const searchRow = e("div", "raffle-input-row"), search = mark(e("input")); search.type = "search"; search.placeholder = "Find entrant…"; search.setAttribute("aria-label", "Find entrant"); searchRow.append(search); entryPanel.append(searchRow);
    const entryList = e("div", "raffle-list"); entryList.setAttribute("aria-label", "Entrant tickets"); entryPanel.append(entryList); side.append(entryPanel);
    const prizePanel = e("section", "raffle-panel"), prizeHeader = e("div", "raffle-controls-title"), prizeTitle = e("div"); prizeTitle.append(e("h2", "", "Prize queue"), e("p", "raffle-muted", "Optional. Each line is a prize for one draw.")); const prizeCount = e("strong", "", "0 queued"); prizeHeader.append(prizeTitle, prizeCount); prizePanel.append(prizeHeader);
    const prizesInput = mark(e("textarea")); prizesInput.rows = 3; prizesInput.placeholder = "$150,000\n12-month RSC membership\nFree full upgrade"; prizesInput.setAttribute("aria-label", "Prizes, one per line");
    const prizeForm = e("form"); prizeForm.append(prizesInput); const prizeButtons = e("div", "raffle-input-row"), addPrizes = btn("+ Queue prizes", () => { }, "button primary", true); addPrizes.type = "submit";
    const clearPrizes = btn("Clear queue", () => { if (state.prizes.length && confirm("Clear the remaining prize queue?")) { state.prizes = []; save(); renderAll(false); announce("Prize queue cleared.") } }, "button secondary", true);
    prizeButtons.append(addPrizes, clearPrizes); prizeForm.append(prizeButtons); prizePanel.append(prizeForm);
    const prizeList = e("div", "raffle-list"); prizeList.setAttribute("aria-label", "Queued prizes in drawing order"); prizePanel.append(prizeList); side.append(prizePanel); grid.append(side); wrap.append(grid);
    const historyPanel = e("section", "raffle-panel raffle-history"), historyHeader = e("div", "raffle-controls-title"), historyHeading = e("div"); historyHeading.append(e("h2", "", "Draw history"), e("p", "raffle-muted", "Results are recorded when a spin begins, before the animation finishes."));
    const historyActions = e("div", "raffle-actions"), copyAll = btn("Copy results", () => copy(historyString(), "Results copied."), "button secondary", true), csv = btn("Export CSV", exportCsv, "button secondary", true); historyActions.append(copyAll, csv); historyHeader.append(historyHeading, historyActions); historyPanel.append(historyHeader);
    const historyScroll = e("div", "raffle-history-scroll"), table = e("table"), thead = e("thead"), headerRow = e("tr");["Draw", "Winner", "Prize", "Tickets", "Time"].forEach(x => headerRow.append(e("th", "", x))); thead.append(headerRow); const tbody = e("tbody"); table.append(thead, tbody); historyScroll.append(table); historyPanel.append(historyScroll);
    const note = e("p", "raffle-local-note", "Event data stays in this browser tab. Use Save event to keep or transfer it; no participant data is sent to Supabase."); historyPanel.append(note); wrap.append(historyPanel);
    root.replaceChildren(wrap);
    const colors = [["#bc243b", "#fff"], ["#34333d", "#fff"], ["#e84b54", "#fff"], ["#555564", "#fff"], ["#87172d", "#fff"], ["#aeb0bb", "#141419"], ["#4a222d", "#fff"], ["#777889", "#111116"]];
    function announce(message) { stageStatus.textContent = message }
    function save() { try { sessionStorage.setItem(storageKey, JSON.stringify(state)) } catch { announce("Browser storage is unavailable; save this event as a file before leaving.") } }
    async function copy(value, message) { if (!value) return; try { await navigator.clipboard.writeText(value); announce(message) } catch { window.prompt("Copy this text:", value) } }
    function historyString() { return (state.event || "RSC raffle") + " — winners\n" + state.history.map((r, i) => (i + 1) + ". " + r.winner + (r.prize ? " — " + r.prize : "")).join("\n") }
    function exportCsv() { const lines = [["Draw", "Event", "Winner", "Prize", "Winner tickets", "Total tickets", "Timestamp"].map(moneySafe).join(",")]; state.history.forEach((r, i) => lines.push([i + 1, state.event, r.winner, r.prize, r.tickets, r.total, r.at].map(moneySafe).join(","))); download(filename() + "-winners.csv", "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8") }
    function drawWheel() {
        const width = wheelShell.clientWidth; if (!width) return;
        const px = Math.round(width * Math.min(devicePixelRatio || 1, 2)); if (canvas.width !== px || canvas.height !== px) { canvas.width = px; canvas.height = px }
        const ctx = canvas.getContext("2d"); if (!ctx) return;
        const size = 800, scale = px / size, center = 400, radius = 374;
        ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, size, size);
        ctx.save(); ctx.translate(center, center);
        const rim = ctx.createRadialGradient(0, 0, 345, 0, 0, 395); rim.addColorStop(0, "#15151a"); rim.addColorStop(.72, "#42434c"); rim.addColorStop(.88, "#e2e2e6"); rim.addColorStop(1, "#2b2b35");
        ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, 393, 0, C.TAU); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = "#92939e"; ctx.beginPath(); ctx.arc(0, 0, 390, 0, C.TAU); ctx.stroke();
        const segments = C.segments(displayEntries);
        if (!segments.length) {
            ctx.fillStyle = "#23232d"; ctx.beginPath(); ctx.arc(0, 0, radius, 0, C.TAU); ctx.fill();
            ctx.strokeStyle = "#40404d"; ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = i * C.TAU / 12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius); ctx.stroke() }
            ctx.fillStyle = "#a6a6b2"; ctx.font = "600 23px system-ui"; ctx.textAlign = "center"; ctx.fillText("ADD ENTRANTS", 0, 150);
        } else {
            for (const s of segments) {
                const start = s.start + rotation - Math.PI / 2, end = s.end + rotation - Math.PI / 2, mid = (start + end) / 2, span = end - start;
                let ci = s.index % colors.length; if (s.index === segments.length - 1 && ci === 0 && segments.length > 1) ci = 3;
                const palette = colors[ci]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, radius, start, end); ctx.closePath(); ctx.fillStyle = palette[0]; ctx.fill(); ctx.strokeStyle = "#111116cc"; ctx.lineWidth = 2; ctx.stroke();
                if (span < .075) continue;
                const fontSize = Math.min(28, Math.max(13, Math.round(span * 180))); const r = radius * .69;
                ctx.save(); ctx.translate(Math.cos(mid) * r, Math.sin(mid) * r);
                let tilt = mid; if (Math.cos(mid) < 0) tilt += Math.PI;
                ctx.rotate(tilt); ctx.font = "700 " + fontSize + "px system-ui"; ctx.fillStyle = palette[1]; ctx.textAlign = "center"; ctx.textBaseline = "middle";
                let label = s.name, maxWidth = radius * .48; while (label.length > 1 && ctx.measureText(label).width > maxWidth) label = label.slice(0, -1); if (label !== s.name) label = label.slice(0, -1) + "…";
                ctx.fillText(label, 0, 0); ctx.restore();
            }
        }
        // Non-rotating perimeter detail stays separate from the weighted segments.
        ctx.strokeStyle = "#18181e"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, radius + 1, 0, C.TAU); ctx.stroke();
        ctx.restore();
    }
    function renderList() {
        entryList.replaceChildren();
        const total = C.count(state.entries), shown = state.entries.filter(x => x.name.toLowerCase().includes(filter.toLowerCase()));
        if (!shown.length) { entryList.append(e("p", "raffle-empty", state.entries.length ? "No matching entrants." : "Add the first entrant to start.")); return }
        for (const item of shown) {
            const row = e("div", "raffle-list-row"), label = e("div", "raffle-name", item.name); const sub = e("small", "raffle-muted", " · " + (item.tickets / total * 100).toFixed(1) + "%"); label.append(sub);
            const number = mark(e("input", "raffle-tickets")); number.type = "number"; number.min = 1; number.max = C.MAX_PER; number.step = 1; number.value = item.tickets; number.setAttribute("aria-label", "Tickets for " + item.name);
            number.onchange = () => { if (busy) return; try { const value = Number(number.value); state.entries = C.validateEntries(state.entries.map(x => x === item ? { name: x.name, tickets: value } : x)); save(); renderAll(true); announce("Ticket count updated.") } catch (err) { number.value = item.tickets; announce(err.message) } };
            const del = btn("×", () => { if (busy) return; state.entries = state.entries.filter(x => x !== item); save(); renderAll(true); announce(item.name + " removed.") }, "raffle-small", true); del.setAttribute("aria-label", "Remove " + item.name);
            row.append(label, number, del); entryList.append(row);
        }
    }
    function renderQueue() {
        prizeList.replaceChildren(); if (!state.prizes.length) { prizeList.append(e("p", "raffle-empty", "No prizes queued. Spin names only.")); return }
        state.prizes.forEach((p, i) => {
            const row = e("div", "raffle-list-row"); row.append(e("span", "raffle-queue-number", i === 0 ? "NEXT" : String(i + 1)), e("span", "raffle-name", p));
            const actions = e("div", "raffle-prize-actions");
            const move = (d) => { if (busy) return; const j = i + d; if (j < 0 || j >= state.prizes.length) return;[state.prizes[i], state.prizes[j]] = [state.prizes[j], state.prizes[i]]; save(); renderAll(false) };
            const up = btn("↑", () => move(-1), "raffle-small", true), down = btn("↓", () => move(1), "raffle-small", true), del = btn("×", () => { if (busy) return; state.prizes.splice(i, 1); save(); renderAll(false) }, "raffle-small", true); up.disabled = i === 0; down.disabled = i === state.prizes.length - 1;
            up.setAttribute("aria-label", "Move " + p + " earlier"); down.setAttribute("aria-label", "Move " + p + " later"); del.setAttribute("aria-label", "Remove " + p);
            actions.append(up, down, del); row.append(actions); prizeList.append(row);
        })
    }
    function renderHistory() {
        tbody.replaceChildren(); if (!state.history.length) { const row = e("tr"), cell = e("td", "raffle-empty", "Draw results will appear here."); cell.colSpan = 5; row.append(cell); tbody.append(row); return }
        for (let i = state.history.length - 1; i >= 0; i--) { const r = state.history[i], row = e("tr");[String(i + 1), r.winner, r.prize || "—", fmt(r.tickets) + " / " + fmt(r.total), dateFmt.format(new Date(r.at))].forEach(x => row.append(e("td", "", x))); tbody.append(row) }
    }
    function updateTop() {
        eventName.textContent = state.event || "RSC raffle"; entrantStat.textContent = fmt(state.entries.length) + " names"; ticketStat.textContent = fmt(C.count(state.entries)) + " tickets";
        entryCount.textContent = fmt(state.entries.length) + " names"; prizeCount.textContent = fmt(state.prizes.length) + " queued";
        attach.checked = state.attachPrize; attach.disabled = busy || !state.prizes.length;
        nextPrize.textContent = state.attachPrize && state.prizes.length ? state.prizes[0] : "No prize attached";
        spin.disabled = busy || !state.entries.length || state.history.length >= C.MAX_HISTORY;
        clearEntries.disabled = busy || !state.entries.length; clearPrizes.disabled = busy || !state.prizes.length;
        copyWinner.disabled = busy || !state.history.length; copyAll.disabled = busy || !state.history.length; csv.disabled = busy || !state.history.length;
    }
    function showResult() {
        const r = state.history.at(-1); winner.textContent = r ? r.winner : "No draws yet"; award.textContent = r ? (r.prize || "Name-only draw") : ""; result.classList.toggle("has-winner", !!r);
    }
    function renderAll(redraw) {
        if (redraw) { displayEntries = state.entries.map(x => ({ ...x })); rotation = 0; drawWheel() }
        nameInput.value = state.event; remove.checked = state.removeWinner;
        renderList(); renderQueue(); renderHistory(); updateTop(); showResult();
    }
    function lockEdits(locked) {
        wrap.querySelectorAll("[data-raffle-edit]").forEach(node => { node.disabled = locked });
        spin.disabled = locked;
    }
    function startSpin() {
        if (busy || !state.entries.length) return;
        try {
            const snapshot = state.entries.map(x => ({ ...x })), draw = C.choose(snapshot), nextResult = C.record(state, draw);
            busy = true; lockEdits(true); present.disabled = false;
            displayEntries = snapshot; rotation = 0;
            // Commit the randomly chosen ticket before animation so leaving mid-spin cannot discard a result.
            state = nextResult.state; save(); drawWheel(); spin.textContent = "Drawing…"; stageStatus.textContent = "Drawing a winner…"; winner.textContent = "Drawing…"; award.textContent = "";
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            const duration = reduced ? 200 : 5200, angle = C.TAU * 7 + draw.target, t0 = performance.now();
            function frame(now) {
                const p = Math.min(1, (now - t0) / duration), ease = 1 - Math.pow(1 - p, 4); rotation = angle * ease; drawWheel(); if (p < 1) { requestAnimationFrame(frame); return }
                rotation = draw.target; drawWheel(); busy = false; lockEdits(false); spin.textContent = "Spin the wheel"; renderAll(false);
                announce(nextResult.result.winner + " won" + (nextResult.result.prize ? " " + nextResult.result.prize : "") + ". " + (state.removeWinner ? "All winner tickets removed. Next spin uses the remaining names." : "Winner remains eligible."));
            }
            requestAnimationFrame(frame);
        } catch (err) { busy = false; lockEdits(false); updateTop(); announce(err.message) }
    }
    async function toggleFullscreen() {
        if (document.fullscreenElement === stage) { await document.exitFullscreen?.(); return }
        if (stage.classList.contains("raffle-presentation")) { stage.classList.remove("raffle-presentation"); present.textContent = "Presentation mode"; drawWheel(); return }
        try { if (stage.requestFullscreen) { await stage.requestFullscreen(); present.textContent = "Exit presentation"; return } } catch { }
        stage.classList.add("raffle-presentation"); present.textContent = "Exit presentation"; drawWheel();
    }
    document.addEventListener("fullscreenchange", () => { present.textContent = document.fullscreenElement === stage ? "Exit presentation" : "Presentation mode"; requestAnimationFrame(drawWheel) });
    document.addEventListener("keydown", event => { if (event.key === "Escape" && stage.classList.contains("raffle-presentation")) { stage.classList.remove("raffle-presentation"); present.textContent = "Presentation mode"; drawWheel() } });
    window.addEventListener("resize", drawWheel); if (typeof ResizeObserver !== "undefined") new ResizeObserver(drawWheel).observe(wheelShell);
    entryForm.onsubmit = event => { event.preventDefault(); if (busy || !names.value.trim()) return; try { state.entries = C.addEntries(state.entries, names.value); names.value = ""; save(); renderAll(true); announce("Entrants updated.") } catch (err) { announce(err.message) } };
    prizeForm.onsubmit = event => { event.preventDefault(); if (busy || !prizesInput.value.trim()) return; try { state.prizes = C.addPrizes(state.prizes, prizesInput.value); prizesInput.value = ""; save(); renderAll(false); announce("Prizes queued.") } catch (err) { announce(err.message) } };
    nameInput.oninput = () => { if (!busy) { state.event = nameInput.value.slice(0, 100); eventName.textContent = state.event || "RSC raffle"; save() } };
    remove.onchange = () => { if (!busy) { state.removeWinner = remove.checked; save() } };
    attach.onchange = () => { if (!busy) { state.attachPrize = attach.checked; save(); updateTop() } };
    search.oninput = () => { if (!busy) { filter = search.value; renderList() } };
    upload.onchange = async () => { const file = upload.files[0]; if (!file || busy) return; try { if (file.size > 2000000) throw Error("Event file is too large."); const imported = C.cleanState(JSON.parse(await file.text())); if (!confirm("Replace the current raffle with this saved event?")) return; state = imported; filter = ""; search.value = ""; names.value = ""; prizesInput.value = ""; save(); renderAll(true); announce("Saved event loaded.") } catch (err) { announce(err.message) } finally { upload.value = "" } };
    renderAll(true);
})();
