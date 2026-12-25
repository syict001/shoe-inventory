"use strict";

async function testIssueRequest(action, body = {}) {
  const response = await fetch(testOwnerApiUrl + "/rest/v1/rpc/inventory_v3_test_issue_" + action, {
    method: "POST",
    cache: "no-store",
    headers: { apikey: testOwnerApiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("暂时无法连接，请稍后重试。");
  return response.json();
}

function questionCounterpart(author) {
  return author === "开发者" ? "店主" : author === "店主" ? "开发者" : "";
}

function issueRoleField(label, preferred = "") {
  const roles = ["开发者", "店主"];
  return (
    "<label>" +
    label +
    '<select name="author" required><option value="">请选择</option>' +
    roles.map((role) => "<option" + (role === preferred ? " selected" : "") + ">" + role + "</option>").join("") +
    "</select></label>"
  );
}

function issueWaitingText(topic) {
  const expected = questionCounterpart(topic.asked_by);
  return expected && !topic.replies.some((r) => r.answered_by === expected) ? "待" + expected + "回答" : "";
}

function showTestIssueList() {
  dlg.innerHTML =
    '<div class="row"><h2>问题一览</h2>' +
    btn("issues.close", "关闭", "close") +
    "</div>" +
    '<p class="meta">提问和答复会公开显示在测试版，不用登录。请勿填写电话、客户资料或账套信息。</p>' +
    '<details class="panel" id="testNewIssue"><summary data-use="issues.new">新增问题</summary><form id="testCreateIssue">' +
    issueRoleField("提问人") +
    '<label>问题标题<input name="title" maxlength="120" required></label>' +
    '<label>问题描述<textarea name="body" rows="2" maxlength="800" required></textarea></label>' +
    '<label>建议解决方案（选填）<textarea name="solution" rows="2" maxlength="800"></textarea></label>' +
    '<button data-use="issues.submit" type="submit">发布问题</button><p class="meta" role="status"></p></form></details>' +
    '<div id="testIssueBoard" aria-live="polite">正在读取问题…</div>';
  const close = dlg.querySelector('[data-action="close"]');
  close.onclick = (evt) => {
    evt.stopPropagation();
    dlg.close();
  };
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
  const board = dlg.querySelector("#testIssueBoard"),
    form = dlg.querySelector("#testCreateIssue");
  const submitStatus = (r, fallback) => {
    if (r.status !== "saved") throw Error(r.status === "rate" ? "提交太频繁，请稍后再试。" : fallback);
  };
  const replyList = (rows) =>
    rows.length
      ? "<ul>" +
        rows
          .map(
            (x) =>
              '<li style="white-space:pre-wrap;overflow-wrap:anywhere">' +
              "<b>答复人：" +
              e(x.answered_by || "未署名") +
              "</b> <small>" +
              e(dt(x.time)) +
              "</small><br>" +
              e(x.answer) +
              "</li>",
          )
          .join("") +
        "</ul>"
      : "还没有答复。";
  const block = (x) =>
    '<section class="panel" data-topic="' +
    e(x.id) +
    '"><h3>' +
    e(x.title) +
    "</h3>" +
    '<p class="meta">提问人：' +
    e(x.asked_by || "未署名") +
    (x.time ? " · " + e(dt(x.time)) : "") +
    "</p>" +
    (x.body ? '<p style="white-space:pre-wrap;overflow-wrap:anywhere"><b>问题描述：</b>' + e(x.body) + "</p>" : "") +
    '<p style="white-space:pre-wrap;overflow-wrap:anywhere"><b>建议解决方案：</b>' +
    e(x.solution || "待讨论") +
    "</p>" +
    '<p class="meta" data-issue-waiting>' +
    e(issueWaitingText(x)) +
    '</p><div class="meta" data-reply-list>' +
    replyList(x.replies) +
    '</div><form data-test-issue="' +
    e(x.id) +
    '">' +
    issueRoleField("答复人", questionCounterpart(x.asked_by)) +
    '<label>你的答复<textarea name="answer" rows="2" maxlength="800" required></textarea></label>' +
    '<button data-use="issues.reply" type="submit">提交答复</button><p class="meta" role="status"></p></form></section>';
  async function refresh() {
    const topics = await testIssueRequest("topics");
    if (!board.isConnected || !Array.isArray(topics)) return;
    const existing = new Map([...board.querySelectorAll("[data-topic]")].map((n) => [n.dataset.topic, n]));
    if (!existing.size) board.textContent = topics.length ? "" : "还没有问题。";
    for (const x of [...topics].reverse()) {
      const found = existing.get(x.id);
      if (found) {
        found.querySelector("[data-reply-list]").innerHTML = replyList(x.replies);
        found.querySelector("[data-issue-waiting]").textContent = issueWaitingText(x);
        existing.delete(x.id);
        continue;
      }
      board.insertAdjacentHTML("afterbegin", block(x));
    }
    for (const n of existing.values()) n.remove();
  }
  const sub = async (target, work) => {
    const button = target.querySelector('button[type="submit"]'),
      status = target.querySelector("[role=status]");
    button.disabled = true;
    showMessage(status, "正在保存…");
    try {
      showMessage(status, await work(), "ok");
      target.reset();
      await refresh().catch(() => {});
    } catch (err) {
      showMessage(status, err.message);
    } finally {
      button.disabled = false;
    }
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    void sub(form, async () => {
      submitStatus(
        await testIssueRequest("create_named", {
          p_title: form.elements.title.value.trim(),
          p_body: form.elements.body.value.trim(),
          p_author: form.elements.author.value.trim(),
          p_solution: form.elements.solution.value.trim(),
        }),
        "请填写提问人、问题标题和描述。",
      );
      return "问题已发布。";
    });
  };
  board.onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.matches("[data-test-issue]")) return;
    void sub(f, async () => {
      submitStatus(
        await testIssueRequest("reply_named", {
          p_issue: f.dataset.testIssue,
          p_answer: f.elements.answer.value.trim(),
          p_author: f.elements.author.value.trim(),
        }),
        "请填写答复人和答复内容。",
      );
      return "答复已保存。";
    });
  };
  void refresh().catch(() => {
    if (board.isConnected) board.textContent = "暂时无法读取问题，请关闭后重开。";
  });
}

function openUserGuide() {
  window.open("./help.html", "_blank", "noopener");
}

function mountLoginIssueLink() {
  const panel = root.querySelector(".auth-panel");
  if (!panel || panel.querySelector("#testLoginIssues")) return;
  const guideRow = document.createElement("p"),
    guide = document.createElement("a");
  guide.id = "userGuide";
  guide.href = "./help.html";
  guide.target = "_blank";
  guide.rel = "noopener";
  guide.textContent = "使用说明";
  guideRow.append(guide);
  panel.append(guideRow);
  const p = document.createElement("p"),
    link = document.createElement("a");
  link.id = "testLoginIssues";
  link.href = "#test-issues";
  link.textContent = "问题一览";
  link.onclick = (evt) => {
    evt.preventDefault();
    showTestIssueList();
  };
  p.append(link);
  panel.append(p);
}
