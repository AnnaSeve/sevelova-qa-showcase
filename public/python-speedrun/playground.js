(() => {
  const DATA = window.SPEEDRUN_DATA;
  const LESSONS = DATA.lessons;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ── per-viewer storage (best effort) ──
  const store = {
    get(k, d) { try { const v = localStorage.getItem("pysr2:" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("pysr2:" + k, JSON.stringify(v)); } catch { /* Storage can be full or blocked; progress just isn’t saved. */ } },
    del(k) { try { localStorage.removeItem("pysr2:" + k); } catch { /* Storage can be blocked; nothing to remove. */ } },
  };
  const done = new Set(store.get("done", []));
  const allTasks = LESSONS.flatMap((l) => l.tasks.map((t) => ({ lesson: l, task: t })));
  const key = (l, t) => l.id + "/" + t.id;

  // ── tiny markdown ──
  function inline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, (_, c) => "<code>" + c + "</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  }
  function highlight(code) {
    const pre = document.createElement("pre");
    if (window.CodeMirror && CodeMirror.runMode) {
      CodeMirror.runMode(code, "python", pre);
    } else pre.textContent = code;
    return pre.outerHTML;
  }
  function md(text) {
    const lines = text.split("\n");
    let html = "", i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (line.startsWith("```")) {
        const buf = []; i++;
        while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]);
        i++; html += highlight(buf.join("\n")); continue;
      }
      if (/^\s*\|/.test(line)) {
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        const cells = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        let t = "<div class=\"table-wrap\"><table><thead><tr>" + cells(rows[0]).map((c) => "<th>" + inline(c) + "</th>").join("") + "</tr></thead><tbody>";
        rows.slice(2).forEach((r) => { t += "<tr>" + cells(r).map((c) => "<td>" + inline(c) + "</td>").join("") + "</tr>"; });
        html += t + "</tbody></table></div>"; continue;
      }
      if (/^#{2,4} /.test(line)) { html += "<h3>" + inline(line.replace(/^#+ /, "")) + "</h3>"; i++; continue; }
      if (/^\s*[-•] /.test(line)) {
        html += "<ul>";
        while (i < lines.length && /^\s*[-•] /.test(lines[i])) {
          let item = lines[i++].replace(/^\s*[-•] /, "");
          while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*[-•] /.test(lines[i])) item += " " + lines[i++].trim();
          html += "<li>" + inline(item) + "</li>";
        }
        html += "</ul>"; continue;
      }
      if (/^\d+\. /.test(line)) {
        html += "<ol>";
        while (i < lines.length && /^\d+\. /.test(lines[i])) html += "<li>" + inline(lines[i++].replace(/^\d+\. /, "")) + "</li>";
        html += "</ol>"; continue;
      }
      if (!line.trim()) { i++; continue; }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{2,4} |\s*[-•] |\d+\. |\s*\|)/.test(lines[i])) buf.push(lines[i++].trim());
      html += "<p>" + inline(buf.join(" ")) + "</p>";
    }
    return html;
  }

  // ── navigation ──
  const current = store.get("pos", null);
  let lesson, task;
  function lessonDone(l) { return l.tasks.filter((t) => done.has(key(l, t))).length; }
  function renderNav() {
    const nav = $("lesson-nav"), sel = $("lesson-select");
    nav.innerHTML = ""; sel.innerHTML = "";
    let lastTrack = null;
    for (const l of LESSONS) {
      if (l.track !== lastTrack) {
        const lab = document.createElement("div");
        lab.className = "track-label";
        lab.textContent = l.track === "py" ? "Part 1 · Python" : "Part 2 · pytest";
        nav.appendChild(lab); lastTrack = l.track;
      }
      const n = lessonDone(l), total = l.tasks.length;
      const b = document.createElement("button");
      b.className = "lesson-link" + (l === lesson ? " active" : "");
      b.innerHTML = `<span class="lesson-num">${esc(l.id)}</span><span>${esc(l.title)}</span>` +
        `<span class="lesson-check ${n === total ? "done" : ""}">${n === total ? "✓" : n ? n + "/" + total : ""}</span>`;
      b.onclick = () => go(l, l.tasks.find((t) => !done.has(key(l, t))) || l.tasks[0]);
      nav.appendChild(b);
      const o = document.createElement("option");
      o.value = l.id; o.textContent = `${l.id} · ${l.title}${n === total ? " ✓" : ""}`;
      if (l === lesson) o.selected = true;
      sel.appendChild(o);
    }
    const total = allTasks.length, d = allTasks.filter(({ lesson: l, task: t }) => done.has(key(l, t))).length;
    $("progress-fill").style.width = (100 * d / total) + "%";
    $("progress-label").textContent = `${d} / ${total} tasks`;
    $("progress").setAttribute("aria-valuemax", String(total));
    $("progress").setAttribute("aria-valuenow", String(d));
  }
  $("lesson-select").onchange = (e) => { const l = LESSONS.find((x) => x.id === e.target.value); go(l, l.tasks.find((t) => !done.has(key(l, t))) || l.tasks[0]); };

  // ── editor ──
  if (typeof CodeMirror !== "function") {
    $("py-status-text").textContent = "The code editor couldn’t load. Try reloading the page.";
    return;
  }
  let leaveOnTab = false;
  const cm = CodeMirror($("editor"), {
    mode: "python", lineNumbers: true, indentUnit: 4, tabSize: 4, indentWithTabs: false,
    viewportMargin: Infinity, autofocus: false,
    extraKeys: {
      // Esc, then Tab, moves focus out of the editor, so keyboard users aren't trapped (WCAG 2.1.2).
      Esc: () => { leaveOnTab = true; },
      Tab: (c) => c.somethingSelected() ? c.indentSelection("add") : c.replaceSelection("    ", "end"),
      "Shift-Tab": (c) => c.indentSelection("subtract"),
      "Cmd-Enter": () => run(), "Ctrl-Enter": () => run(),
    },
  });
  cm.getInputField().setAttribute("aria-label", "Code editor");
  cm.getInputField().setAttribute("aria-describedby", "editor-hint");
  cm.on("keydown", (_c, event) => {
    // After Esc, CodeMirror ignores Tab so the browser moves focus as usual.
    if (event.key === "Tab" && leaveOnTab) { event.codemirrorIgnore = true; leaveOnTab = false; }
    else if (!["Escape", "Shift"].includes(event.key)) leaveOnTab = false;
  });
  cm.on("blur", () => { leaveOnTab = false; });
  let errorLine = null;
  cm.on("change", () => {
    if (task) store.set("code:" + key(lesson, task), cm.getValue());
    if (errorLine !== null) { cm.removeLineClass(errorLine, "background", "error-line"); errorLine = null; }
  });

  function go(l, t, opts = {}) {
    if (running) { $("lesson-select").value = lesson.id; return; }
    const lessonChanged = l !== lesson;
    lesson = l; task = t;
    store.set("pos", { l: l.id, t: t.id });
    $("lesson-eyebrow").textContent = (l.track === "py" ? "Part 1 · Python · Lesson " : "Part 2 · pytest · ") + l.id;
    $("lesson-title").textContent = l.title;
    if (lessonChanged) {
      $("lesson-intro").innerHTML = md(l.intro);
      $("lesson-details").open = lessonDone(l) === 0 || l.track === "pytest";
    }
    $("lesson-hint").textContent = $("lesson-details").open ? "" : "Click to read again";
    const tabs = $("task-tabs");
    tabs.innerHTML = "";
    tabs.hidden = l.tasks.length < 2;
    l.tasks.forEach((tk, i) => {
      const b = document.createElement("button");
      const isDone = done.has(key(l, tk));
      b.className = "task-tab" + (tk === t ? " active" : "") + (isDone ? " done" : "");
      b.type = "button";
      // Plain buttons: these switch tasks like a stepper, they aren't ARIA tabs with panels.
      b.setAttribute("aria-label", `Task ${i + 1}: ${tk.title}${isDone ? " (done)" : ""}`);
      if (tk === t) b.setAttribute("aria-current", "step");
      b.textContent = (isDone ? "✓ " : "") + (i + 1);
      b.title = tk.title;
      b.onclick = () => go(l, tk);
      tabs.appendChild(b);
    });
    $("task-title").textContent = l.track === "py" ? `Task ${l.tasks.indexOf(t) + 1} of ${l.tasks.length}: ${t.title}` : "Write your tests";
    $("task-prompt").innerHTML = l.track === "py" ? md(t.prompt)
      : md(`Write tests below. You need **at least ${t.min_tests} passing tests**` +
           (t.requires.length ? ` and they must use ${t.requires.map((r) => "`" + r + "`").join(" and ")}` : "") +
           `. Then press **Run**: your tests run against the real code, then against each hidden buggy version.`);
    cm.setValue(store.get("code:" + key(l, t), t.starter));
    cm.clearHistory();
    $("results").innerHTML = "";
    $("answer").hidden = true;
    $("answer-btn").textContent = "Show answer";
    if (done.has(key(l, t))) showInfo("✓ You've already solved this one. Run it again or move on.");
    renderNav();
    if (!opts.keepScroll && lessonChanged) window.scrollTo({ top: 0 });
    setTimeout(() => cm.refresh(), 0);
  }
  $("lesson-details").addEventListener("toggle", () => {
    $("lesson-hint").textContent = $("lesson-details").open ? "" : "Click to read again";
  });

  function showInfo(text) { $("results").innerHTML = `<div class="summary info">${esc(text)}</div>`; }

  function nextTarget() {
    const idx = allTasks.findIndex((x) => x.task === task && x.lesson === lesson);
    for (let j = idx + 1; j < allTasks.length; j++) if (!done.has(key(allTasks[j].lesson, allTasks[j].task))) return allTasks[j];
    for (let j = 0; j < idx; j++) if (!done.has(key(allTasks[j].lesson, allTasks[j].task))) return allTasks[j];
    return null;
  }
  function markDone() {
    done.add(key(lesson, task)); store.set("done", [...done]);
    renderNav();
    [...$("task-tabs").children].forEach((b, i) => {
      const tk = lesson.tasks[i];
      if (done.has(key(lesson, tk))) { b.classList.add("done"); if (tk !== task) b.textContent = "✓ " + (i + 1); else b.textContent = "✓ " + (i + 1); }
    });
  }
  function successBanner(text) {
    const nxt = nextTarget();
    const div = document.createElement("div");
    div.className = "summary pass";
    div.innerHTML = `<span>${esc(text)}</span>`;
    if (nxt) {
      const b = document.createElement("button");
      b.className = "btn primary";
      const sameLesson = nxt.lesson === lesson;
      b.textContent = sameLesson ? "Next task →" : `Next lesson: ${nxt.lesson.title} →`;
      b.onclick = () => go(nxt.lesson, nxt.task);
      div.appendChild(b);
    } else {
      div.innerHTML += "<span>🎉 That was the last one. You finished the whole speedrun!</span>";
    }
    return div;
  }

  // ── Python runtime ──
  let runner = null;
  let ready = false;
  let sequence = 0;
  function setStatus(text, cls) { $("py-status-text").textContent = text; $("py-status").className = "status " + (cls || ""); }

  function runInWorker(action, args = [], timeout = 10000) {
    const worker = runner;
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        worker.removeEventListener("message", receive);
        worker.removeEventListener("error", fail);
      };
      const receive = ({ data }) => {
        if (data?.id !== id) return;
        cleanup();
        if (data.error) reject(new Error(data.error));
        else resolve(data.result);
      };
      const fail = () => {
        cleanup();
        worker.terminate();
        runner = null;
        ready = false;
        reject(new Error("The Python runner stopped. Select Run to restart it."));
      };
      const timer = setTimeout(fail, timeout);
      worker.addEventListener("message", receive);
      worker.addEventListener("error", fail);
      worker.postMessage({ id, action, args });
    });
  }

  async function startPython() {
    setStatus("Starting Python…");
    $("run-btn").disabled = true;
    try {
      runner = new Worker("runner.js");
      await runInWorker("start", [DATA.engine, DATA.subjects, DATA.mutants], 45000);
      ready = true;
      setStatus("Python ready", "ready");
    } catch (error) {
      runner?.terminate();
      runner = null;
      ready = false;
      setStatus("Python failed to start", "failed");
      showInfo("Python couldn’t start. Select Run to retry.");
      console.error(error);
    } finally {
      $("run-btn").disabled = false;
    }
  }

  // ── running ──
  let running = false;
  async function run() {
    if (running) return;
    running = true;
    const btn = $("run-btn");
    btn.disabled = true; btn.textContent = "Running…";
    try {
      if (!ready) {
        await startPython();
        if (!ready) return;
        btn.disabled = true;
      }
      if (lesson.track === "py") await runPy(); else await runPytest();
    } catch (e) {
      console.error(e);
      if (!ready) setStatus("Python runner stopped", "failed");
      showInfo("Something went wrong while running: " + e.message);
    } finally {
      running = false; btn.disabled = false; btn.textContent = "Run";
    }
  }
  $("run-btn").onclick = run;

  async function runPy() {
    showInfo("Running Python…");
    const prelude = task.needs.map((n) => lesson.tasks.find((t) => t.id === n).solution).join("\n");
    const res = await runInWorker("runPythonTask", [cm.getValue(), prelude, JSON.stringify(task.cases)]);
    const box = $("results");
    box.innerHTML = "";
    if (res.fatal) {
      box.innerHTML = `<div class="summary fail">${esc(res.fatal)}</div>`;
      if (res.line && res.line <= cm.lineCount()) { errorLine = res.line - 1; cm.addLineClass(errorLine, "background", "error-line"); }
    } else {
      const ok = res.results.filter((r) => r.ok).length, total = res.results.length;
      const allTodo = res.results.every((r) => r.ok || r.kind === "todo");
      if (ok === total && total > 0) {
        const first = !done.has(key(lesson, task));
        markDone();
        box.appendChild(successBanner((total === 1 ? "It works!" : `All ${total} checks pass.`) + (first ? " Nice!" : "")));
      } else {
        box.innerHTML = `<div class="summary ${allTodo && ok === 0 ? "todo" : "fail"}">${ok} of ${total} check${total === 1 ? "" : "s"} pass${total === 1 ? "es" : ""}</div>`;
      }
      const ul = document.createElement("ul");
      ul.className = "checks";
      for (const r of res.results) {
        const li = document.createElement("li");
        li.className = "check " + (r.ok ? "ok" : "bad " + (r.kind || ""));
        li.innerHTML = `<span class="icon">${r.ok ? "✓" : r.kind === "todo" ? "…" : "✗"}</span><span class="label">${esc(r.label)}</span>` +
          (r.ok || !r.detail ? "" : `<span class="detail">${esc(r.detail)}</span>`);
        ul.appendChild(li);
      }
      box.appendChild(ul);
    }
    if (res.stdout) {
      const out = document.createElement("div");
      out.className = "output";
      out.innerHTML = `<h4>Your output (from print)</h4><pre>${esc(res.stdout)}</pre>`;
      box.appendChild(out);
    }
  }

  const tick = () => new Promise((r) => setTimeout(r, 0));
  async function runPytest() {
    const box = $("results");
    showInfo("Loading pytest…");
    await runInWorker("preparePytest", [], 30000);
    const code = cm.getValue();
    const missing = task.requires.filter((r) => !code.includes(r));
    if (missing.length) {
      box.innerHTML = `<div class="summary todo">This lesson is about ${missing.map((m) => "<code>" + esc(m) + "</code>").join(" and ")}. Use it in your tests.</div>`;
      return;
    }
    showInfo("Running your tests against the correct code…");
    await tick();
    const base = await runInWorker("runPytest", [code, null]);
    if (base.rc === 5 || base.passed + base.failed === 0) {
      box.innerHTML = `<div class="summary todo">No tests found yet. Write functions whose names start with <code>test_</code>.</div>`;
      return;
    }
    if (base.rc !== 0) {
      box.innerHTML = `<div class="summary fail">${base.failed} of your tests fail against the CORRECT code. Either the test has a mistake, or it expects something the spec doesn't say. Re-read the lesson.</div>`;
      for (const f of base.failures) {
        const out = document.createElement("div");
        out.className = "output";
        out.innerHTML = `<h4>${esc(f.test || "pytest output")}</h4><pre>${esc(f.text)}</pre>`;
        box.appendChild(out);
      }
      return;
    }
    if (base.passed < task.min_tests) {
      box.innerHTML = `<div class="summary todo">${base.passed} test${base.passed === 1 ? "" : "s"} pass. Write at least ${task.min_tests}. (Each parametrize case counts as one.)</div>`;
      return;
    }
    const mutants = await runInWorker("listMutants", [task.id]);
    box.innerHTML = `<div class="summary info" id="mut-summary">${base.passed} tests pass against the correct code ✓ Now checking whether they catch the bugs…</div>`;
    const ul = document.createElement("ul");
    ul.className = "mutants";
    const items = mutants.map(([, desc]) => {
      const li = document.createElement("li");
      li.className = "mutant pending";
      li.innerHTML = `<span class="icon">·</span><span>${esc(desc)}</span>`;
      ul.appendChild(li); return li;
    });
    box.appendChild(ul);
    let missed = 0;
    for (let i = 0; i < mutants.length; i++) {
      await tick();
      const r = await runInWorker("runPytest", [code, mutants[i][0]]);
      const caught = r.rc !== 0;
      if (!caught) missed++;
      items[i].className = "mutant " + (caught ? "caught" : "missed");
      items[i].querySelector(".icon").textContent = caught ? "✓" : "✗";
    }
    const sum = $("mut-summary");
    if (missed === 0) {
      markDone();
      sum.replaceWith(successBanner(`${base.passed} tests pass, and they caught all ${mutants.length} bugs!`));
    } else {
      sum.className = "summary fail";
      sum.textContent = `${base.passed} tests pass, but ${missed} of ${mutants.length} bugs slipped through (marked ✗). Add a test that would fail if the code had that bug.`;
    }
  }

  // ── answer / reset ──
  $("answer-btn").onclick = () => {
    const a = $("answer");
    if (!a.hidden) { a.hidden = true; $("answer-btn").textContent = "Show answer"; return; }
    a.innerHTML = `<p>One possible answer. Try to understand each line, then type it yourself rather than copying.</p>${highlight(task.solution.trimEnd())}`;
    a.hidden = false;
    $("answer-btn").textContent = "Hide answer";
  };
  $("reset-btn").onclick = () => {
    store.del("code:" + key(lesson, task));
    cm.setValue(task.starter);
    $("results").innerHTML = "";
  };

  // ── start ──
  const startL = current && LESSONS.find((l) => l.id === current.l);
  const startT = startL && startL.tasks.find((t) => t.id === current.t);
  go(startL || LESSONS[0], startT || LESSONS[0].tasks[0]);
  startPython();
})();
