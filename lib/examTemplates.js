// ============================================================================
// 📄 OFFICIAL SRI LANKAN G.C.E. A/L BIOLOGY EXAM PAPER & MARKING TEMPLATES (v8)
// Authentic Department-of-Examinations Print Typography (Zero AI Trace!)
// Modes:
//   1) exam_mcq      -> Part I (MCQ 1-30, 31-40 Multi-Response, 41-50 Statement Pairs)
//   2) exam_seq      -> Part II (A) Structured Essay with Dotted Writing Lines & Marks Column
//   3) exam_essay    -> Part II (B) Essay Questions (Q5-Q10)
//   4) exam_marking  -> Official Marking Scheme (MCQ Key + Explanations / SEQ / 150-Mark Essay)
//   5) unit_pp_pack  -> Unit-Wise 2019-2026 Past Paper Pack + 2027 Watchlist + Answers
// ============================================================================

const EXAM_FONTS_HEAD = `
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Sinhala:wght@400;600;700;800&family=Noto+Serif+Sinhala:wght@400;600;700;800&display=swap" rel="stylesheet" />
`;

function sanitizeExamText(str) {
  let s = String(str == null ? "" : str)
    .replace(/\uFFFD/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\r\n/g, "\n");
  s = s.replace(/\\(?:text|mathrm|mathbf|mathit|ce|operatorname)\{([^}]+)\}/g, "$1");
  s = s.replace(/[\t ]+ext\{([^}]+)\}/g, "$1");
  s = s.replace(/(^|[^A-Za-z])ext\{([^}]+)\}/g, "$1$2");
  s = s.replace(/\\(?:longrightarrow|rightarrow|Rightarrow|to\b)/g, " -> ");
  s = s.replace(/\\(?:rightleftharpoons|leftrightarrow|Leftrightarrow)/g, " ⇌ ");
  s = s.replace(/\\times\b/g, "×").replace(/\\mu\b/g, "μ").replace(/\^\{?\\circ\}?/g, "°");
  s = s.replace(/\$\$([^$]+)\$\$/g, "$1").replace(/\$([^$\n]{1,140})\$/g, "$1").replace(/\$/g, "");
  return s.replace(/\t+/g, " ").replace(/[ ]{2,}/g, " ").trim();
}

function escExam(str) {
  return sanitizeExamText(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatExamChemistry(html) {
  return html
    .replace(/([A-Za-z0-9\)\]])_\{([A-Za-z0-9+\-]+)\}/g, "$1<sub>$2</sub>")
    .replace(/([A-Za-z0-9\)\]])_([0-9]+)/g, "$1<sub>$2</sub>")
    .replace(/([A-Za-z0-9\)\]])\^\{([A-Za-z0-9+\-]+)\}/g, "$1<sup>$2</sup>")
    .replace(/([A-Za-z0-9\)\]])\^([0-9]*[+\-])/g, "$1<sup>$2</sup>")
    .replace(/\bC6H12O6\b/g, "C<sub>6</sub>H<sub>12</sub>O<sub>6</sub>")
    .replace(/\bH2O\b/g, "H<sub>2</sub>O")
    .replace(/\bPO4\^?3\-/g, "PO<sub>4</sub><sup>3-</sup>")
    .replace(/\bHCO3\-/g, "HCO<sub>3</sub><sup>-</sup>")
    .replace(/\b(CO|O|H|N|SO|NO|CH|NH|PO)([2-4])(?![A-Za-z0-9])/g, "$1<sub>$2</sub>")
    .replace(/\bC([34])(?![A-Za-z0-9])/g, "C<sub>$1</sub>")
    .replace(/\b(Ca|Mg|Fe|Cu|Zn)2\+/g, "$1<sup>2+</sup>")
    .replace(/\b(Na|K|H)\+(?![A-Za-z0-9])/g, "$1<sup>+</sup>")
    .replace(/\b(Cl|OH)\-(?![A-Za-z0-9])/g, "$1<sup>-</sup>")
    .replace(/\bNADP\+/g, "NADP<sup>+</sup>")
    .replace(/\bNAD\+/g, "NAD<sup>+</sup>")
    .replace(/\bum\b/g, "&mu;m");
}

// Supports *Italics* for scientific names (e.g. *Homo sapiens*), **bold**, ==underline/emphasis==
function formatAcademicText(str) {
  let s = escExam(str);
  s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, "<em>$1</em>");
  s = s.replace(/==(.+?)==/g, '<span class="exam-em">$1</span>');
  s = s.replace(/\[\[(.+?)\]\]/g, '<span class="exam-box-word">$1</span>');
  s = s.replace(/--&gt;|-&gt;|→|⇒|➜|⟶/g, " &rarr; ");
  s = formatExamChemistry(s);
  s = s.replace(/\n/g, "<br/>");
  return s;
}

function buildDiagMap(diagrams) {
  const map = new Map();
  if (!Array.isArray(diagrams)) return map;
  for (const d of diagrams) {
    if (!d || !d.base64) continue;
    const src = d.base64.startsWith("data:")
      ? d.base64
      : `data:${d.mimeType || "image/jpeg"};base64,${d.base64}`;
    const obj = {
      id: d.id || "",
      title_si: d.title_si || "",
      caption: d.caption || d.title_si || "",
      src
    };
    if (d.id) map.set(String(d.id), obj);
    if (d.q_no) map.set(`q_${d.q_no}`, obj);
  }
  return map;
}

function renderExamDiagram(q, diagMap) {
  if (!q) return "";
  let d = null;
  if (q.diagram_base64) {
    const src = q.diagram_base64.startsWith("data:")
      ? q.diagram_base64
      : `data:image/jpeg;base64,${q.diagram_base64}`;
    d = { src, caption: q.diagram_caption || "" };
  } else if (q.diagram_id && diagMap.has(String(q.diagram_id))) {
    d = diagMap.get(String(q.diagram_id));
  } else if (q.q_no && diagMap.has(`q_${q.q_no}`)) {
    d = diagMap.get(`q_${q.q_no}`);
  }
  if (!d) return "";
  return `
    <div class="exam-fig">
      <img src="${d.src}" alt="රූපසටහන" />
      ${d.caption ? `<div class="exam-fig-cap">${formatAcademicText(d.caption)}</div>` : ""}
    </div>
  `;
}

function renderSourceTag(q) {
  const tag = q && (q.source_tag || q.past_paper_ref || q.year_ref);
  if (!tag) return "";
  return ` <span class="pp-ref-tag">[${escExam(tag)}]</span>`;
}

const EXAM_BASE_CSS = `
  @page {
    size: A4 portrait;
    margin: 13mm 13mm 15mm 13mm;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    background: #ffffff;
    color: #000000;
    font-family: 'Noto Serif Sinhala', 'Noto Sans Sinhala', 'Times New Roman', serif;
    font-size: 13.5px;
    line-height: 1.56;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  #sheet {
    display: block;
    width: 100%;
    max-width: 794px;
    margin: 0 auto;
    padding: 4px 6px 10px;
    background: #ffffff;
  }
  .exam-top-meta {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 700;
  }
  .exam-code-box {
    border: 1.6px solid #000;
    padding: 2px 10px;
    font-family: 'Times New Roman', serif;
    font-size: 14px;
    letter-spacing: 0.8px;
  }
  .exam-rights {
    font-style: italic;
    font-weight: 600;
    font-size: 11.5px;
    text-align: right;
  }
  .exam-header-box {
    border-top: 2.5px solid #000;
    border-bottom: 2.5px solid #000;
    padding: 8px 6px 9px;
    text-align: center;
    margin-bottom: 10px;
  }
  .exam-series {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.3px;
    margin-bottom: 2px;
  }
  .exam-main-title {
    font-size: 20px;
    font-weight: 800;
    line-height: 1.25;
    margin: 2px 0;
  }
  .exam-sub-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 6px;
    padding-top: 5px;
    border-top: 1px solid #000;
    font-size: 13px;
    font-weight: 700;
  }
  .exam-inst-box {
    border: 1.3px solid #000;
    padding: 7px 11px;
    margin-bottom: 12px;
    font-size: 12.2px;
    line-height: 1.48;
    background: #fafafa;
  }
  .exam-inst-box strong.inst-head {
    display: block;
    margin-bottom: 3px;
    text-decoration: underline;
  }
  .exam-inst-box ul {
    margin: 2px 0 0;
    padding-left: 18px;
  }
  .exam-inst-box li { margin-bottom: 2px; }
  .exam-sec-banner {
    border: 1.5px solid #000;
    background: #f3f4f6;
    padding: 7px 11px;
    margin: 14px 0 10px;
    font-size: 12.4px;
    line-height: 1.48;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .exam-sec-banner-title {
    font-weight: 800;
    font-size: 13.5px;
    margin-bottom: 4px;
    text-align: center;
  }
  .code-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 6px;
    font-size: 12px;
    background: #ffffff;
  }
  .code-table th, .code-table td {
    border: 1px solid #000;
    padding: 4px 6px;
    text-align: center;
    vertical-align: middle;
  }
  .code-table th {
    background: #e5e7eb;
    font-weight: 800;
  }
  .code-table td.left { text-align: left; }
  .pp-ref-tag {
    display: inline-block;
    font-family: 'Times New Roman', 'Noto Sans Sinhala', serif;
    font-size: 11px;
    font-weight: 700;
    color: #1f2937;
    border: 1px solid #6b7280;
    border-radius: 3px;
    padding: 0 4px;
    margin-left: 5px;
    vertical-align: 1px;
  }
  .exam-em {
    text-decoration: underline;
    text-underline-offset: 2px;
    font-weight: 700;
  }
  .exam-box-word {
    border: 1px solid #000;
    padding: 0 4px;
    font-weight: 700;
  }
  .exam-fig {
    margin: 7px 0 8px;
    text-align: center;
    break-inside: avoid;
  }
  .exam-fig img {
    max-width: 82%;
    max-height: 220px;
    object-fit: contain;
    border: 1px solid #9ca3af;
    padding: 3px;
    background: #fff;
  }
  .exam-fig-cap {
    font-size: 11.5px;
    font-weight: 600;
    margin-top: 3px;
  }
  sub, sup { font-size: 74%; line-height: 0; }
`;

// ============================================================================
// 1. OFFICIAL PART I — SRI LANKAN G.C.E. A/L BIOLOGY MCQ PAPER (09 / S / I)
//    Authentic New Syllabus Structure (2019–2027):
//    • Q01 – Q40 : Single Best Answer (5 options: (1), (2), (3), (4), (5))
//    • Q41 – Q50 : Multiple Response ((A), (B), (C), (D), (E)) with Official Summary Box
// ============================================================================
export function buildExamMcqHtml(data, diagrams) {
  const diagMap = buildDiagMap(diagrams);
  const seriesTitle = escExam(data.series_title || "අ.පො.ස. (උසස් පෙළ) විභාගය — 2027 ආදර්ශ ප්‍රශ්න පත්‍ර මාලාව");
  const paperCode = escExam(data.paper_code || "09 / S / I");
  const paperTitle = escExam(data.paper_title || "ජීව විද්‍යාව — I (බහුවරණ ප්‍රශ්න පත්‍රය)");
  const paperBadge = escExam(data.paper_label || "Model Paper #01");
  const timeText = escExam(data.time_allowed || "පැය දෙකයි");
  const questions = Array.isArray(data.questions) ? data.questions : [];

  const q1_40 = [];
  const q41_50 = [];

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i] || {};
    const num = parseInt(q.q_no, 10) || (i + 1);
    const qType = String(q.type || "").toLowerCase();
    const hasStatements = Array.isArray(q.statements) && q.statements.length >= 4;
    if (qType === "multi_response" || (num >= 41 && hasStatements)) {
      q41_50.push({ ...q, _num: num });
    } else {
      q1_40.push({ ...q, _num: num });
    }
  }

  const renderSingleMcq = (q) => {
    const opts = Array.isArray(q.options) ? q.options : [];
    const optHtml = opts.length
      ? `<ol class="mcq-opts">${opts
          .map((o, idx) => `<li><span class="opt-num">(${idx + 1})</span><span class="opt-txt">${formatAcademicText(o)}</span></li>`)
          .join("")}</ol>`
      : "";
    return `
      <div class="mcq-item">
        <div class="mcq-stem">
          <span class="q-num">${String(q._num).padStart(2, "0")}.</span>
          <div class="q-body">${formatAcademicText(q.stem || q.question || "")}${renderSourceTag(q)}</div>
        </div>
        ${renderExamDiagram(q, diagMap)}
        ${optHtml}
      </div>
    `;
  };

  const renderMultiResponseMcq = (q) => {
    const stmts = Array.isArray(q.statements) ? q.statements : [];
    const letters = ["A", "B", "C", "D", "E"];
    const stmtHtml = stmts.length
      ? `<div class="mr-stmts">${stmts
          .map((s, idx) => `<div class="mr-row"><span class="mr-let">(${letters[idx] || idx + 1})</span><span class="mr-txt">${formatAcademicText(s)}</span></div>`)
          .join("")}</div>`
      : "";
    return `
      <div class="mcq-item">
        <div class="mcq-stem">
          <span class="q-num">${String(q._num).padStart(2, "0")}.</span>
          <div class="q-body">${formatAcademicText(q.stem || q.question || "")}${renderSourceTag(q)}</div>
        </div>
        ${renderExamDiagram(q, diagMap)}
        ${stmtHtml}
      </div>
    `;
  };

  const q41_50Section = q41_50.length
    ? `
      <div class="exam-sec-banner">
        <div class="exam-sec-banner-title">ප්‍රශ්න අංක 41 සිට 50 දක්වා උපදෙස්</div>
        <div class="mr-inst-para">
          ප්‍රශ්න අංක <strong>41 සිට 50</strong> දක්වා එක් එක් ප්‍රශ්නය සඳහා දී ඇති ප්‍රතිචාර <strong>(A), (B), (C), (D), (E)</strong> අතුරෙන් <strong>එකක් හෝ කිහිපයක් හෝ</strong> නිවැරදි වේ. නිවැරදි ප්‍රතිචාරය හෝ ප්‍රතිචාර සංයෝජනය හෝ තීරණය කොට, පහත දැක්වෙන වගුව අනුව උචිත අංකය තෝරන්න.
        </div>
        <table class="bio-mr-table">
          <thead>
            <tr>
              <th style="width:18%;">(1)</th>
              <th style="width:18%;">(2)</th>
              <th style="width:16%;">(3)</th>
              <th style="width:16%;">(4)</th>
              <th style="width:32%;">(5)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>(A), (B), (D)</strong><br/>පමණි.</td>
              <td><strong>(A), (C), (D)</strong><br/>පමණි.</td>
              <td><strong>(A), (B)</strong><br/>පමණි.</td>
              <td><strong>(C), (D)</strong><br/>පමණි.</td>
              <td>වෙනත් ප්‍රතිචාරයක් හෝ ප්‍රතිචාර සංයෝජනයක් හෝ නිවැරදි වේ.</td>
            </tr>
          </tbody>
        </table>
      </div>
      ${q41_50.map(renderMultiResponseMcq).join("")}
    `
    : "";

  return `<!DOCTYPE html>
<html lang="si">
<head>
  <meta charset="UTF-8" />
  ${EXAM_FONTS_HEAD}
  <style>
    ${EXAM_BASE_CSS}
    .mcq-item {
      margin-bottom: 11px;
      padding-bottom: 7px;
      border-bottom: 0.6px dotted #d1d5db;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .mcq-stem {
      display: flex;
      align-items: flex-start;
      gap: 7px;
      font-weight: 600;
    }
    .q-num {
      min-width: 26px;
      font-weight: 800;
      font-family: 'Times New Roman', serif;
      font-size: 14px;
    }
    .q-body { flex: 1; }
    .mcq-opts {
      list-style: none;
      margin: 5px 0 0 26px;
      padding: 0;
    }
    .mcq-opts li {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      margin-bottom: 2.5px;
      font-weight: 400;
    }
    .opt-num {
      min-width: 24px;
      font-family: 'Times New Roman', serif;
      font-weight: 700;
    }
    .opt-txt { flex: 1; }
    .mr-inst-para {
      text-align: justify;
      margin-bottom: 7px;
      font-size: 12.4px;
      line-height: 1.5;
    }
    .bio-mr-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      background: #ffffff;
      border: 1.5px solid #000;
    }
    .bio-mr-table th, .bio-mr-table td {
      border: 1.2px solid #000;
      padding: 5px 6px;
      text-align: center;
      vertical-align: middle;
      line-height: 1.4;
    }
    .bio-mr-table th {
      background: #e5e7eb;
      font-family: 'Times New Roman', serif;
      font-size: 13.5px;
      font-weight: 800;
    }
    .mr-stmts {
      margin: 5px 0 3px 30px;
    }
    .mr-row {
      display: flex;
      align-items: flex-start;
      gap: 7px;
      margin-bottom: 2.5px;
    }
    .mr-let {
      min-width: 26px;
      font-weight: 700;
      font-family: 'Times New Roman', serif;
    }
    .mr-txt { flex: 1; }
  </style>
</head>
<body>
  <div id="sheet">
    <div class="exam-top-meta">
      <div class="exam-code-box">${paperCode}</div>
      <div class="exam-rights">සියලුම හිමිකම් ඇවිරිණි / All Rights Reserved<br/>${paperBadge}</div>
    </div>

    <div class="exam-header-box">
      <div class="exam-series">${seriesTitle}</div>
      <div class="exam-main-title">${paperTitle}</div>
      <div class="exam-sub-bar">
        <span>විෂය අංකය: 09</span>
        <span>කාලය: ${timeText}</span>
        <span>මුළු ප්‍රශ්න: ${questions.length}</span>
      </div>
    </div>

    <div class="exam-inst-box">
      <strong class="inst-head">උපදෙස්:</strong>
      <ul>
        <li>සියලුම ප්‍රශ්න වලට පිළිතුරු සපයන්න.</li>
        <li>1 සිට 50 දක්වා එක් එක් ප්‍රශ්නයට දී ඇති (1), (2), (3), (4), (5) යන පිළිතුරු වලින් නිවැරදි හෝ වඩාත්ම ගැළපෙන පිළිතුර තෝරාගන්න.</li>
        <li>ගණක යන්ත්‍ර භාවිතයට අවසර නොමැත.</li>
      </ul>
    </div>

    ${q1_40.map(renderSingleMcq).join("")}
    ${q41_50Section}
  </div>
</body>
</html>`;
}

// ============================================================================
// 2. OFFICIAL PART II (A) — STRUCTURED ESSAY (SEQ 1-4 WITH WRITING LINES!)
// ============================================================================
export function buildExamSeqHtml(data, diagrams) {
  const diagMap = buildDiagMap(diagrams);
  const seriesTitle = escExam(data.series_title || "අ.පො.ස. (උසස් පෙළ) විභාගය — 2027 අනුමාන ප්‍රශ්න පත්‍ර මාලාව");
  const paperCode = escExam(data.paper_code || "09 / S / II");
  const paperTitle = escExam(data.paper_title || "ජීව විද්‍යාව — II (A කොටස — ව්‍යුහගත රචනා)");
  const paperBadge = escExam(data.paper_label || "Model Paper #01");
  const questions = Array.isArray(data.questions) ? data.questions : [];

  const renderLines = (count) => {
    const n = Math.max(1, Math.min(8, parseInt(count, 10) || 2));
    let html = '<div class="write-lines">';
    for (let i = 0; i < n; i++) {
      html += '<div class="dot-line"></div>';
    }
    html += "</div>";
    return html;
  };

  const renderBlankTable = (tbl) => {
    if (!tbl || !Array.isArray(tbl.headers) || !tbl.headers.length) return "";
    const rows = Array.isArray(tbl.rows) && tbl.rows.length
      ? tbl.rows
      : Array.from({ length: tbl.blank_rows || 3 }, () => tbl.headers.map(() => ""));
    return `
      <table class="seq-blank-tbl">
        <thead>
          <tr>${tbl.headers.map((h) => `<th>${formatAcademicText(h)}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) =>
                `<tr>${r
                  .map((cell) => `<td>${cell ? formatAcademicText(cell) : "&nbsp;<br/>&nbsp;"}</td>`)
                  .join("")}</tr>`
            )
            .join("")}
        </tbody>
      </table>
    `;
  };

  const renderPart = (p) => {
    const subparts = Array.isArray(p.subparts) ? p.subparts : [];
    return `
      <div class="seq-part">
        <div class="seq-part-row">
          <div class="seq-part-label">${escExam(p.label || "")}</div>
          <div class="seq-part-body">
            <div class="seq-prompt">${formatAcademicText(p.prompt || p.question || "")}${renderSourceTag(p)}</div>
            ${renderExamDiagram(p, diagMap)}
            ${p.table ? renderBlankTable(p.table) : ""}
            ${!subparts.length && !p.table ? renderLines(p.lines || 2) : ""}
            ${subparts
              .map(
                (sp) => `
                  <div class="seq-sub">
                    <div class="seq-sub-row">
                      <span class="seq-sub-lbl">${escExam(sp.label || "")}</span>
                      <div class="seq-sub-text">${formatAcademicText(sp.prompt || sp.question || "")}${renderSourceTag(sp)}</div>
                    </div>
                    ${sp.table ? renderBlankTable(sp.table) : renderLines(sp.lines || 2)}
                  </div>
                `
              )
              .join("")}
          </div>
          <div class="seq-marks-col">${p.marks ? `[${escExam(p.marks)}]` : ""}</div>
        </div>
      </div>
    `;
  };

  const qBlocks = questions
    .map((q, idx) => {
      const qNo = q.q_no || idx + 1;
      const parts = Array.isArray(q.parts) ? q.parts : [];
      return `
        <section class="seq-q-block ${idx > 0 ? "page-break-before" : ""}">
          <div class="seq-q-header">
            <div class="seq-q-title">ප්‍රශ්නය ${escExam(qNo)}${q.unit ? ` <span class="seq-unit-note">(${escExam(q.unit)})</span>` : ""}${renderSourceTag(q)}</div>
            <div class="seq-examiner-box">පරීක්ෂකවරුන්ගේ<br/>භාවිතය සඳහා පමණි</div>
          </div>
          ${q.intro ? `<div class="seq-intro">${formatAcademicText(q.intro)}</div>` : ""}
          ${renderExamDiagram(q, diagMap)}
          ${parts.map(renderPart).join("")}
        </section>
      `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="si">
<head>
  <meta charset="UTF-8" />
  ${EXAM_FONTS_HEAD}
  <style>
    ${EXAM_BASE_CSS}
    .index-no-bar {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
      font-size: 12px;
      font-weight: 700;
    }
    .index-cells { display: inline-flex; }
    .index-cells span {
      display: inline-block;
      width: 20px;
      height: 22px;
      border: 1.3px solid #000;
      margin-left: -1.3px;
    }
    .seq-q-block { margin-bottom: 16px; }
    .page-break-before { page-break-before: always; break-before: page; }
    .seq-q-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #000;
      padding-bottom: 4px;
      margin-bottom: 8px;
    }
    .seq-q-title { font-size: 16px; font-weight: 800; }
    .seq-unit-note { font-size: 12px; font-weight: 600; color: #374151; }
    .seq-examiner-box {
      border: 1.2px solid #000;
      padding: 2px 8px;
      font-size: 9.5px;
      text-align: center;
      line-height: 1.2;
      width: 96px;
    }
    .seq-intro { margin-bottom: 8px; font-weight: 600; }
    .seq-part {
      margin-bottom: 10px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .seq-part-row {
      display: flex;
      align-items: stretch;
      gap: 8px;
    }
    .seq-part-label {
      min-width: 28px;
      font-weight: 800;
      font-family: 'Times New Roman', serif;
    }
    .seq-part-body {
      flex: 1;
      padding-right: 10px;
      border-right: 1.3px solid #000;
    }
    .seq-marks-col {
      width: 82px;
      text-align: center;
      font-family: 'Times New Roman', serif;
      font-size: 12px;
      font-weight: 700;
      color: #374151;
      padding-top: 2px;
      flex-shrink: 0;
    }
    .seq-prompt { font-weight: 600; margin-bottom: 4px; }
    .seq-sub { margin: 6px 0 8px 14px; }
    .seq-sub-row { display: flex; gap: 6px; margin-bottom: 3px; }
    .seq-sub-lbl { min-width: 28px; font-weight: 700; font-family: 'Times New Roman', serif; }
    .seq-sub-text { flex: 1; }
    .write-lines { margin: 4px 0 8px; }
    .dot-line {
      height: 24px;
      border-bottom: 1.2px dotted #374151;
      width: 100%;
    }
    .seq-blank-tbl {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0 8px;
      font-size: 12.5px;
    }
    .seq-blank-tbl th, .seq-blank-tbl td {
      border: 1.2px solid #000;
      padding: 6px 8px;
      vertical-align: top;
    }
    .seq-blank-tbl th { background: #f3f4f6; font-weight: 800; text-align: center; }
  </style>
</head>
<body>
  <div id="sheet">
    <div class="exam-top-meta">
      <div class="exam-code-box">${paperCode}</div>
      <div class="exam-rights">සියලුම හිමිකම් ඇවිරිණි / All Rights Reserved • ${paperBadge}</div>
    </div>

    <div class="index-no-bar">
      <span>විභාග අංකය:</span>
      <span class="index-cells"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></span>
    </div>

    <div class="exam-header-box">
      <div class="exam-series">${seriesTitle}</div>
      <div class="exam-main-title">${paperTitle}</div>
      <div class="exam-sub-bar">
        <span>විෂය අංකය: 09</span>
        <span>A කොටස — සියලුම ප්‍රශ්න වලට පිළිතුරු සපයන්න</span>
        <span>මුළු ලකුණු: 400</span>
      </div>
    </div>

    <div class="exam-inst-box">
      <strong class="inst-head">උපදෙස්:</strong>
      <ul>
        <li>මෙම කොටසේ ඇති සියලුම ව්‍යුහගත රචනා ප්‍රශ්න හතරටම මෙම ප්‍රශ්න පත්‍රයේම සපයා ඇති ඉඩෙහි පිළිතුරු ලියන්න.</li>
        <li>පිළිතුරු කෙටියෙන්, නිවැරදි විද්‍යාත්මක පද භාවිත කරමින් පැහැදිලිව ලියන්න.</li>
      </ul>
    </div>

    ${qBlocks}
  </div>
</body>
</html>`;
}

// ============================================================================
// 3. OFFICIAL PART II (B) — ESSAY EXAM PAPER (Q5-Q10)
// ============================================================================
export function buildExamEssayHtml(data, diagrams) {
  const diagMap = buildDiagMap(diagrams);
  const seriesTitle = escExam(data.series_title || "අ.පො.ස. (උසස් පෙළ) විභාගය — 2027 අනුමාන ප්‍රශ්න පත්‍ර මාලාව");
  const paperCode = escExam(data.paper_code || "09 / S / II");
  const paperTitle = escExam(data.paper_title || "ජීව විද්‍යාව — II (B කොටස — රචනා ප්‍රශ්න)");
  const paperBadge = escExam(data.paper_label || "Model Paper #01");
  const questions = Array.isArray(data.questions) ? data.questions : [];

  const qHtml = questions
    .map((q, idx) => {
      const qNo = q.q_no || idx + 5;
      const subItems = Array.isArray(q.subparts) ? q.subparts : [];
      return `
        <div class="essay-q-item">
          <div class="eq-row">
            <div class="eq-num">${escExam(qNo)}.</div>
            <div class="eq-body">
              <div class="eq-prompt">${formatAcademicText(q.prompt || q.question || "")}${renderSourceTag(q)}</div>
              ${renderExamDiagram(q, diagMap)}
              ${
                subItems.length
                  ? `<div class="eq-subs">${subItems
                      .map(
                        (s) =>
                          `<div class="eq-sub-row"><span class="eq-sub-lbl">${escExam(s.label || "")}</span><span>${formatAcademicText(
                            s.prompt || s.text || s
                          )}</span></div>`
                      )
                      .join("")}</div>`
                  : ""
              }
              <div class="eq-marks-line">(ලකුණු ${escExam(q.marks || "150")})</div>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="si">
<head>
  <meta charset="UTF-8" />
  ${EXAM_FONTS_HEAD}
  <style>
    ${EXAM_BASE_CSS}
    .essay-q-item {
      margin-bottom: 18px;
      padding-bottom: 12px;
      border-bottom: 1px dashed #9ca3af;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .eq-row { display: flex; align-items: flex-start; gap: 10px; }
    .eq-num {
      min-width: 28px;
      font-size: 16px;
      font-weight: 800;
      font-family: 'Times New Roman', serif;
    }
    .eq-body { flex: 1; font-size: 14.5px; line-height: 1.66; }
    .eq-prompt { font-weight: 600; }
    .eq-subs { margin-top: 8px; padding-left: 16px; }
    .eq-sub-row { display: flex; gap: 8px; margin-bottom: 6px; }
    .eq-sub-lbl { min-width: 28px; font-weight: 800; font-family: 'Times New Roman', serif; }
    .eq-marks-line {
      text-align: right;
      font-size: 12.5px;
      font-weight: 700;
      margin-top: 4px;
      color: #1f2937;
    }
  </style>
</head>
<body>
  <div id="sheet">
    <div class="exam-top-meta">
      <div class="exam-code-box">${paperCode}</div>
      <div class="exam-rights">සියලුම හිමිකම් ඇවිරිණි / All Rights Reserved • ${paperBadge}</div>
    </div>

    <div class="exam-header-box">
      <div class="exam-series">${seriesTitle}</div>
      <div class="exam-main-title">${paperTitle}</div>
      <div class="exam-sub-bar">
        <span>විෂය අංකය: 09</span>
        <span>B කොටස — ප්‍රශ්න හතරකට පමණක් පිළිතුරු සපයන්න</span>
        <span>මුළු ලකුණු: 600</span>
      </div>
    </div>

    <div class="exam-inst-box">
      <strong class="inst-head">උපදෙස්:</strong>
      <ul>
        <li>ප්‍රශ්න <strong>හතරකට (04)</strong> පමණක් පිළිතුරු සපයන්න.</li>
        <li>අවශ්‍ය සෑම අවස්ථාවකදීම පැහැදිලි, නිවැරදිව නම් කළ රූපසටහන් අඳින්න.</li>
        <li>සෑම රචනා ප්‍රශ්නයකටම ලකුණු <strong>150</strong> බැගින් හිමි වේ.</li>
      </ul>
    </div>

    ${qHtml}
  </div>
</body>
</html>`;
}

// ============================================================================
// 4. OFFICIAL MARKING SCHEME PDF (MCQ Key + Explanations | SEQ | 150-Mark Essay)
// ============================================================================
export function buildExamMarkingHtml(data) {
  const title = escExam(data.paper_title || "ලකුණු දීමේ පටිපාටිය (Official Marking Scheme)");
  const seriesTitle = escExam(data.series_title || "අ.පො.ස. (උසස් පෙළ) ජීව විද්‍යාව — 2027 අනුමාන මාලාව");
  const paperBadge = escExam(data.paper_label || "Model Paper #01");
  const sectionType = String(data.section_type || "full").toLowerCase();

  // A. MCQ Answer Grid + Detailed NIE Explanations
  const mcqKeys = Array.isArray(data.mcq_answers) ? data.mcq_answers : [];
  let mcqSectionHtml = "";
  if (mcqKeys.length) {
    // 5-column answer key grid (Q1-10, Q11-20, Q21-30, Q31-40, Q41-50)
    const rows = [];
    const perCol = Math.ceil(mcqKeys.length / 5);
    for (let r = 0; r < perCol; r++) {
      let rowCells = "";
      for (let c = 0; c < 5; c++) {
        const idx = c * perCol + r;
        const item = mcqKeys[idx];
        if (item) {
          rowCells += `<td class="ak-q">${String(item.q_no || idx + 1).padStart(2, "0")}</td><td class="ak-a">${escExam(item.answer || "-")}</td>`;
        } else {
          rowCells += "<td></td><td></td>";
        }
      }
      rows.push(`<tr>${rowCells}</tr>`);
    }

    const expRows = mcqKeys
      .filter((x) => x.explanation)
      .map(
        (x, i) => `
          <div class="mk-exp-row">
            <span class="mk-q-badge">${String(x.q_no || i + 1).padStart(2, "0")} &rarr; (${escExam(x.answer)})</span>
            <div class="mk-exp-body">
              ${formatAcademicText(x.explanation)}
              ${x.unit ? `<span class="mk-unit-pill">${escExam(x.unit)}</span>` : ""}
            </div>
          </div>
        `
      )
      .join("");

    mcqSectionHtml = `
      <section class="mk-section">
        <div class="mk-sec-head">I කොටස — බහුවරණ පිළිතුරු යතුර (MCQ Answer Key — මුළු ලකුණු 50 × 2 = 100)</div>
        <table class="ak-grid">
          <thead>
            <tr>
              <th>අංකය</th><th>පිළිතුර</th>
              <th>අංකය</th><th>පිළිතුර</th>
              <th>අංකය</th><th>පිළිතුර</th>
              <th>අංකය</th><th>පිළිතුර</th>
              <th>අංකය</th><th>පිළිතුර</th>
            </tr>
          </thead>
          <tbody>${rows.join("")}</tbody>
        </table>
        ${expRows ? `<div class="mk-sub-title">NIE සම්පත් පොතට අනුව පැහැදිලි කිරීම්</div>${expRows}` : ""}
      </section>
    `;
  }

  // B. SEQ Marking Scheme
  const seqAnswers = Array.isArray(data.seq_answers) ? data.seq_answers : [];
  let seqSectionHtml = "";
  if (seqAnswers.length) {
    seqSectionHtml = `
      <section class="mk-section">
        <div class="mk-sec-head">II (A) කොටස — ව්‍යුහගත රචනා ලකුණු දීමේ පටිපාටිය (SEQ Marking Scheme)</div>
        ${seqAnswers
          .map(
            (q, idx) => `
              <div class="mk-q-card">
                <div class="mk-q-title">ප්‍රශ්නය ${escExam(q.q_no || idx + 1)} — ${escExam(q.topic_si || "")} <span class="mk-total">මුළු ලකුණු: ${escExam(q.total_marks || "100")}</span></div>
                <table class="mk-table">
                  <thead>
                    <tr>
                      <th style="width:74px;">කොටස</th>
                      <th>නිවැරදි NIE පිළිතුරු කරුණු</th>
                      <th style="width:78px;">ලකුණු</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${(Array.isArray(q.items) ? q.items : [])
                      .map(
                        (it) => `
                          <tr>
                            <td class="c-center"><strong>${escExam(it.label || "")}</strong></td>
                            <td>${formatAcademicText(it.answer || "")}</td>
                            <td class="c-center"><strong>${escExam(it.marks || "")}</strong></td>
                          </tr>
                        `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
          )
          .join("")}
      </section>
    `;
  }

  // C. Essay 150-Mark Official Marking Scheme
  const essayAnswers = Array.isArray(data.essay_answers) ? data.essay_answers : [];
  let essaySectionHtml = "";
  if (essayAnswers.length) {
    essaySectionHtml = `
      <section class="mk-section">
        <div class="mk-sec-head">II (B) කොටස — රචනා ලකුණු දීමේ පටිපාටිය (150-Mark Essay Marking Scheme)</div>
        ${essayAnswers
          .map(
            (eq, idx) => `
              <div class="mk-q-card">
                <div class="mk-q-title">ප්‍රශ්නය ${escExam(eq.q_no || idx + 5)} — ${formatAcademicText(eq.title || "")} <span class="mk-total">ලකුණු ${escExam(eq.total_marks || "150")}</span></div>
                ${
                  eq.marks_distribution
                    ? `<div class="mk-dist">${formatAcademicText(eq.marks_distribution)}</div>`
                    : ""
                }
                <table class="mk-table">
                  <thead>
                    <tr>
                      <th style="width:46px;">#</th>
                      <th>ලකුණු ලැබෙන නිවැරදි NIE විද්‍යාත්මක කරුණ</th>
                      <th style="width:74px;">ලකුණු</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${(Array.isArray(eq.points) ? eq.points : [])
                      .map((pt, pIdx) => {
                        const txt = typeof pt === "string" ? pt : pt.point || "";
                        const mk = typeof pt === "object" && pt.marks ? pt.marks : "4";
                        return `
                          <tr>
                            <td class="c-center">${String(pIdx + 1).padStart(2, "0")}</td>
                            <td>${formatAcademicText(txt)}</td>
                            <td class="c-center"><strong>${escExam(mk)}</strong></td>
                          </tr>
                        `;
                      })
                      .join("")}
                  </tbody>
                </table>
                ${
                  Array.isArray(eq.diagram_checklist) && eq.diagram_checklist.length
                    ? `<div class="mk-diag-box"><strong>රූපසටහනේ අනිවාර්ය නම් කළ යුතු කොටස්:</strong> ${eq.diagram_checklist
                        .map((x) => escExam(x))
                        .join(" • ")}</div>`
                    : ""
                }
              </div>
            `
          )
          .join("")}
      </section>
    `;
  }

  return `<!DOCTYPE html>
<html lang="si">
<head>
  <meta charset="UTF-8" />
  ${EXAM_FONTS_HEAD}
  <style>
    ${EXAM_BASE_CSS}
    .mk-section { margin-bottom: 16px; }
    .mk-sec-head {
      background: #111827;
      color: #ffffff;
      padding: 6px 12px;
      font-size: 14px;
      font-weight: 800;
      margin-bottom: 10px;
      break-after: avoid;
    }
    .ak-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      font-size: 12.5px;
    }
    .ak-grid th, .ak-grid td {
      border: 1.2px solid #000;
      padding: 4px 5px;
      text-align: center;
    }
    .ak-grid th { background: #e5e7eb; font-weight: 800; font-size: 11px; }
    .ak-q { background: #f9fafb; font-weight: 700; font-family: 'Times New Roman', serif; }
    .ak-a { font-weight: 800; font-family: 'Times New Roman', serif; font-size: 13.5px; }
    .mk-sub-title {
      font-weight: 800;
      font-size: 13.5px;
      border-bottom: 1.5px solid #000;
      padding-bottom: 3px;
      margin: 10px 0 7px;
    }
    .mk-exp-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 4px 0;
      border-bottom: 0.6px dotted #9ca3af;
      font-size: 12.5px;
      break-inside: avoid;
    }
    .mk-q-badge {
      min-width: 70px;
      font-family: 'Times New Roman', serif;
      font-weight: 800;
      background: #f3f4f6;
      border: 1px solid #000;
      text-align: center;
      padding: 1px 4px;
      flex-shrink: 0;
    }
    .mk-exp-body { flex: 1; }
    .mk-unit-pill {
      display: inline-block;
      font-size: 10.5px;
      font-weight: 700;
      border: 1px solid #4b5563;
      padding: 0 5px;
      margin-left: 6px;
      border-radius: 3px;
    }
    .mk-q-card { margin-bottom: 14px; }
    .mk-q-title {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f3f4f6;
      border: 1.3px solid #000;
      padding: 5px 10px;
      font-weight: 800;
      font-size: 13.5px;
      break-after: avoid;
    }
    .mk-total { font-size: 12px; border: 1px solid #000; background: #fff; padding: 1px 8px; }
    .mk-dist {
      border-left: 1.3px solid #000;
      border-right: 1.3px solid #000;
      padding: 5px 10px;
      font-size: 12.2px;
      background: #fafafa;
      font-weight: 600;
    }
    .mk-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.6px;
    }
    .mk-table th, .mk-table td {
      border: 1.1px solid #000;
      padding: 5px 7px;
      vertical-align: top;
    }
    .mk-table th { background: #e5e7eb; font-weight: 800; text-align: center; }
    .mk-table tr { break-inside: avoid; page-break-inside: avoid; }
    .c-center { text-align: center; }
    .mk-diag-box {
      border: 1.2px solid #000;
      border-top: none;
      padding: 6px 10px;
      background: #f9fafb;
      font-size: 12.2px;
      break-inside: avoid;
    }
  </style>
</head>
<body>
  <div id="sheet">
    <div class="exam-top-meta">
      <div class="exam-code-box">MARKING SCHEME • ${escExam(sectionType.toUpperCase())}</div>
      <div class="exam-rights">රහස්‍ය ලේඛනය • ${paperBadge}</div>
    </div>

    <div class="exam-header-box">
      <div class="exam-series">${seriesTitle}</div>
      <div class="exam-main-title">${title}</div>
      <div class="exam-sub-bar">
        <span>විෂය අංකය: 09 (ජීව විද්‍යාව)</span>
        <span>NIE සම්පත් පොතට 100% අනුකූලයි</span>
      </div>
    </div>

    ${mcqSectionHtml}
    ${seqSectionHtml}
    ${essaySectionHtml}
  </div>
</body>
</html>`;
}

// ============================================================================
// 5. UNIT-WISE PAST PAPER PACK (2019-2026) + 2027 WATCHLIST PDF
// ============================================================================
export function buildUnitPastPaperPackHtml(data, diagrams) {
  const diagMap = buildDiagMap(diagrams);
  const unitTitle = escExam(data.unit_title || "Unit 05 — සත්ත්ව ආකාරය සහ ක්‍රියාකාරිත්වය");
  const yearsRange = escExam(data.years_range || "2019 – 2026");
  const stats = data.stats || {};
  const watchlist = Array.isArray(data.watchlist_2027) ? data.watchlist_2027 : [];
  const mcqs = Array.isArray(data.mcqs) ? data.mcqs : [];
  const seqs = Array.isArray(data.seqs) ? data.seqs : [];
  const essays = Array.isArray(data.essays) ? data.essays : [];

  const watchlistHtml = watchlist.length
    ? `
      <div class="watch-box">
        <div class="watch-head">2027 අ.පො.ස. (උසස් පෙළ) විභාගයට විශේෂ අවධානය යොමු කළ යුතු කොටස්</div>
        <ul>
          ${watchlist.map((w) => `<li>${formatAcademicText(w)}</li>`).join("")}
        </ul>
      </div>
    `
    : "";

  const mcqHtml = mcqs.length
    ? `
      <div class="pp-sec-head">A කොටස — පසුගිය විභාග බහුවරණ ප්‍රශ්න (Past MCQs: ${mcqs.length})</div>
      ${mcqs
        .map(
          (q, i) => `
            <div class="pp-q-card">
              <div class="pp-q-top">
                <strong>${String(i + 1).padStart(2, "0")}.</strong>
                <span class="pp-ref-tag">${escExam(q.year || "")} A/L — Q${escExam(q.q_no || "")}</span>
                <div class="pp-q-txt">${formatAcademicText(q.stem || q.question || "")}</div>
              </div>
              ${renderExamDiagram(q, diagMap)}
              ${
                Array.isArray(q.options) && q.options.length
                  ? `<ol class="pp-opts">${q.options
                      .map((o, idx) => `<li>(${idx + 1}) ${formatAcademicText(o)}</li>`)
                      .join("")}</ol>`
                  : ""
              }
              ${q.answer ? `<div class="pp-ans-line"><strong>නිල පිළිතුර:</strong> (${escExam(q.answer)})${q.explanation ? ` — ${formatAcademicText(q.explanation)}` : ""}</div>` : ""}
            </div>
          `
        )
        .join("")}
    `
    : "";

  const seqHtml = seqs.length
    ? `
      <div class="pp-sec-head">B කොටස — පසුගිය විභාග ව්‍යුහගත රචනා ප්‍රශ්න (Past SEQs: ${seqs.length})</div>
      ${seqs
        .map(
          (q, i) => `
            <div class="pp-q-card">
              <div class="pp-q-top">
                <strong>${String(i + 1).padStart(2, "0")}.</strong>
                <span class="pp-ref-tag">${escExam(q.year || "")} A/L — SEQ Q${escExam(q.q_no || "")}</span>
                <div class="pp-q-txt">${formatAcademicText(q.prompt || q.question || "")}</div>
              </div>
              ${renderExamDiagram(q, diagMap)}
              ${q.answer_summary ? `<div class="pp-ans-line"><strong>නිල Marking කරුණු:</strong> ${formatAcademicText(q.answer_summary)}</div>` : ""}
            </div>
          `
        )
        .join("")}
    `
    : "";

  const essayHtml = essays.length
    ? `
      <div class="pp-sec-head">C කොටස — පසුගිය විභාග රචනා ප්‍රශ්න (Past Essays: ${essays.length})</div>
      ${essays
        .map(
          (q, i) => `
            <div class="pp-q-card">
              <div class="pp-q-top">
                <strong>${String(i + 1).padStart(2, "0")}.</strong>
                <span class="pp-ref-tag">${escExam(q.year || "")} A/L — Essay Q${escExam(q.q_no || "")}</span>
                <div class="pp-q-txt">${formatAcademicText(q.prompt || q.question || "")}</div>
              </div>
              ${q.answer_summary ? `<div class="pp-ans-line"><strong>ප්‍රධාන Marking කරුණු:</strong> ${formatAcademicText(q.answer_summary)}</div>` : ""}
            </div>
          `
        )
        .join("")}
    `
    : "";

  return `<!DOCTYPE html>
<html lang="si">
<head>
  <meta charset="UTF-8" />
  ${EXAM_FONTS_HEAD}
  <style>
    ${EXAM_BASE_CSS}
    .pp-stats-bar {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-bottom: 10px;
    }
    .pp-stat-box {
      border: 1.3px solid #000;
      padding: 5px 8px;
      text-align: center;
      background: #f9fafb;
    }
    .pp-stat-num { font-size: 18px; font-weight: 800; font-family: 'Times New Roman', serif; }
    .pp-stat-lbl { font-size: 11.5px; font-weight: 700; }
    .watch-box {
      border: 1.8px solid #000;
      background: #f3f4f6;
      padding: 8px 12px;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .watch-head {
      font-weight: 800;
      font-size: 13.5px;
      border-bottom: 1px solid #000;
      padding-bottom: 3px;
      margin-bottom: 5px;
    }
    .watch-box ul { margin: 0; padding-left: 18px; font-size: 12.6px; }
    .watch-box li { margin-bottom: 3px; }
    .pp-sec-head {
      background: #111827;
      color: #ffffff;
      padding: 6px 12px;
      font-size: 14px;
      font-weight: 800;
      margin: 14px 0 8px;
      break-after: avoid;
    }
    .pp-q-card {
      border-bottom: 0.8px solid #9ca3af;
      padding: 6px 0 8px;
      margin-bottom: 6px;
      break-inside: avoid;
    }
    .pp-q-top { display: flex; align-items: flex-start; gap: 6px; font-weight: 600; }
    .pp-q-txt { flex: 1; }
    .pp-opts { list-style: none; margin: 5px 0 4px 26px; padding: 0; }
    .pp-opts li { margin-bottom: 2px; }
    .pp-ans-line {
      margin-top: 5px;
      padding: 4px 8px;
      background: #f3f4f6;
      border-left: 3px solid #000;
      font-size: 12.3px;
    }
  </style>
</head>
<body>
  <div id="sheet">
    <div class="exam-top-meta">
      <div class="exam-code-box">PAST PAPER PACK (${yearsRange})</div>
      <div class="exam-rights">අ.පො.ස. (උසස් පෙළ) ජීව විද්‍යාව • NIE නව විෂය නිර්දේශය</div>
    </div>

    <div class="exam-header-box">
      <div class="exam-series">ඒකක අනුව වර්ගීකරණය කළ පසුගිය විභාග ප්‍රශ්න එකතුව (${yearsRange})</div>
      <div class="exam-main-title">${unitTitle}</div>
    </div>

    <div class="pp-stats-bar">
      <div class="pp-stat-box"><div class="pp-stat-num">${escExam(stats.mcq_count ?? mcqs.length)}</div><div class="pp-stat-lbl">බහුවරණ (MCQ)</div></div>
      <div class="pp-stat-box"><div class="pp-stat-num">${escExam(stats.seq_count ?? seqs.length)}</div><div class="pp-stat-lbl">ව්‍යුහගත රචනා (SEQ)</div></div>
      <div class="pp-stat-box"><div class="pp-stat-num">${escExam(stats.essay_count ?? essays.length)}</div><div class="pp-stat-lbl">රචනා ප්‍රශ්න (Essay)</div></div>
    </div>

    ${watchlistHtml}
    ${mcqHtml}
    ${seqHtml}
    ${essayHtml}
  </div>
</body>
</html>`;
}

// ============================================================================
// SAMPLE DATA FOR 1-CLICK BROWSER TESTS (ALL 5 OFFICIAL EXAM TEMPLATES)
// ============================================================================
export function getExamSampleData(kind) {
  if (kind === "exam_mcq") {
    return {
      series_title: "අ.පො.ස. (උසස් පෙළ) විභාගය — 2027 විශේෂ අනුමාන ප්‍රශ්න පත්‍ර මාලාව",
      paper_code: "09 / S / I",
      paper_title: "ජීව විද්‍යාව — I (බහුවරණ ප්‍රශ්න පත්‍රය)",
      paper_label: "Model Paper #01",
      time_allowed: "පැය දෙකයි",
      questions: [
        {
          q_no: 1,
          type: "single",
          stem: "පහත දැක්වෙන පොලිසැකරයිඩ අතුරෙන් සත්ත්ව සෛලවල සහ දිලීරවල සංචිත කාබෝහයිඩ්‍රේටයක් ලෙස හමුවන්නේ කුමක්ද?",
          options: ["පිෂ්ටය", "සෙලියුලෝස්", "ග්ලයිකොජන්", "ඉනියුලින්", "පෙක්ටීන්"]
        },
        {
          q_no: 2,
          type: "single",
          source_tag: "2022 A/L - Q14",
          stem: "මානව හෘදයේ සන්නායක පද්ධතිය සම්බන්ධයෙන් පහත ප්‍රකාශ අතුරෙන් ==නිවැරදි== ප්‍රකාශය තෝරන්න.",
          options: [
            "AV ගැටය වම් කර්ණිකාවේ බිත්තියේ පිහිටයි.",
            "SA ගැටය හෘත් ස්පන්දනය ආරම්භ කරන අතර එය දකුණු කර්ණිකාවේ පිහිටයි.",
            "පර්කින්ජි තන්තු කර්ණිකා බිත්තිය පුරා විහිදේ.",
            "හෘද ආවේග සම්ප්‍රේෂණය සඳහා ස්නායු උත්තේජනය අනිවාර්ය වේ.",
            "AV ගැටයේදී ආවේග සම්ප්‍රේෂණය වේගවත් වේ."
          ]
        },
        {
          q_no: 41,
          type: "multi_response",
          stem: "C4 ශාකවල ප්‍රභාසංශ්ලේෂණය සම්බන්ධයෙන් පහත ප්‍රකාශ අතුරෙන් නිවැරදි වන්නේ කුමන ප්‍රකාශද?",
          statements: [
            "ප්‍රථම CO2 ප්‍රතිග්‍රාහකය PEP වේ.",
            "PEP කාබොක්සිලේස් එන්සයිමය O2 කෙරෙහි බන්ධුතාවක් නොදක්වයි.",
            "කැල්වින් චක්‍රය පත්‍රමධ්‍ය සෛල තුළ සිදු වේ.",
            "ප්‍රභාශ්වසනය අවම වන බැවින් ඉහළ උෂ්ණත්ව වලදී කාර්යක්ෂමතාව වැඩිය.",
            "ප්‍රථම ස්ථායී ඵලය 3-PGA වේ."
          ]
        },
        {
          q_no: 42,
          type: "multi_response",
          stem: "ඇනෙලිඩා වංශයේ සතුන් සතු ලක්ෂණ වන්නේ පහත ඒවායින් කවරක්ද?",
          statements: [
            "සංවෘත රුධිර සංසරණ පද්ධතියක් පැවතීම",
            "සැබෑ සීලෝමයක් පැවතීම",
            "රේතිකාවක් පැවතීම",
            "පශ්ච වෘක්කිකා මගින් බහිස්ස්‍රාවය සිදු කිරීම",
            "කයිටිනීමය බාහිර සැකිල්ලක් පැවතීම"
          ]
        }
      ]
    };
  }

  if (kind === "exam_seq") {
    return {
      series_title: "අ.පො.ස. (උසස් පෙළ) විභාගය — 2027 විශේෂ අනුමාන ප්‍රශ්න පත්‍ර මාලාව",
      paper_code: "09 / S / II",
      paper_title: "ජීව විද්‍යාව — II (A කොටස — ව්‍යුහගත රචනා)",
      paper_label: "Model Paper #01",
      questions: [
        {
          q_no: 1,
          unit: "Unit 02 • ජීවයේ සෛලීය පදනම",
          intro: "පහත ප්‍රශ්න සඳහා කෙටි හා නිවැරදි පිළිතුරු සපයා ඇති ඉඩෙහි ලියන්න.",
          parts: [
            {
              label: "(a)",
              marks: "20",
              prompt: "ප්‍රාග්න්‍යෂ්ටික සහ සූන්‍යෂ්ටික සෛල අතර ව්‍යුහාත්මක වෙනස්කම් තුනක් පහත වගුවේ සම්පූර්ණ කරන්න.",
              table: {
                headers: ["ලක්ෂණය", "ප්‍රාග්න්‍යෂ්ටික සෛලය", "සූන්‍යෂ්ටික සෛලය"],
                rows: [
                  ["න්‍යෂ්ටික පටලය", "", ""],
                  ["රයිබොසෝම වර්ගය", "", ""],
                  ["පටලමය ඉන්ද්‍රයිකා", "", ""]
                ]
              }
            },
            {
              label: "(b)",
              marks: "30",
              prompt: "ඌනන විභාජනයේ ප්‍රාක් කලාව I පිළිබඳව පහත ප්‍රශ්න වලට පිළිතුරු සපයන්න.",
              subparts: [
                { label: "(i)", prompt: "උපාගමය (Synapsis) යන්නෙන් අදහස් කරන්නේ කුමක්ද?", lines: 2 },
                { label: "(ii)", prompt: "අවතරණය (Crossing over) මගින් ජීවීන්ට සැලසෙන ප්‍රධාන පරිණාමික වැදගත්කම සඳහන් කරන්න.", lines: 2 }
              ]
            }
          ]
        }
      ]
    };
  }

  if (kind === "exam_essay") {
    return {
      series_title: "අ.පො.ස. (උසස් පෙළ) විභාගය — 2027 විශේෂ අනුමාන ප්‍රශ්න පත්‍ර මාලාව",
      paper_code: "09 / S / II",
      paper_title: "ජීව විද්‍යාව — II (B කොටස — රචනා ප්‍රශ්න)",
      paper_label: "Model Paper #01",
      questions: [
        { q_no: 5, prompt: "C4 ශාකවල කාබන් තිර කිරීමේ යාන්ත්‍රණය විස්තර කර, එය C3 ශාකවල යාන්ත්‍රණයට වඩා ශුෂ්ක පරිසර සඳහා වඩාත් උචිත වන්නේ කෙසේදැයි පැහැදිලි කරන්න.", marks: "150" },
        { q_no: 6, prompt: "මානව හෘදයේ සන්නායක පද්ධතියේ ව්‍යුහය හා ක්‍රියාකාරිත්වය විස්තර කර, හෘද චක්‍රයේ අවධි පැහැදිලි කරන්න.", marks: "150" },
        {
          q_no: 10,
          prompt: "පහත දැක්වෙන මාතෘකා පිළිබඳව කෙටි සටහන් ලියන්න:",
          subparts: [
            { label: "(a)", prompt: "පර්ජිත ප්‍රතිශක්තියේදී B වසා සෛලවල කාර්යභාරය" },
            { label: "(b)", prompt: "මානව වෘක්කාණුවේ අතිපෙරීම" },
            { label: "(c)", prompt: "ප්‍රවේණික කේතයේ ප්‍රධාන ලක්ෂණ" }
          ],
          marks: "150"
        }
      ]
    };
  }

  if (kind === "exam_marking") {
    return {
      series_title: "අ.පො.ස. (උසස් පෙළ) ජීව විද්‍යාව — 2027 අනුමාන මාලාව",
      paper_title: "ලකුණු දීමේ පටිපාටිය (Official Marking Scheme)",
      paper_label: "Model Paper #01",
      section_type: "full",
      mcq_answers: [
        { q_no: 1, answer: "3", unit: "Unit 02", explanation: "සත්ත්ව සෛලවල සහ දිලීරවල ප්‍රධාන සංචිත පොලිසැකරයිඩය **ග්ලයිකොජන්** වේ." },
        { q_no: 2, answer: "2", unit: "Unit 05", explanation: "SA ගැටය දකුණු කර්ණිකාවේ මයෝකාඩියම තුළ පිහිටා හෘත් ස්පන්දනය ආරම්භ කරයි." },
        { q_no: 31, answer: "1", unit: "Unit 02", explanation: "(A), (B), (D) පමණි නිවැරදිය. කැල්වින් චක්‍රය සිදු වන්නේ කලාප කොපු සෛල තුළ වන අතර ප්‍රථම ඵලය OAA (4C) වේ." },
        { q_no: 41, answer: "1", unit: "Unit 02", explanation: "ප්‍රකාශ දෙකම සත්‍ය වන අතර දෙවන ප්‍රකාශය මගින් පළමු ප්‍රකාශය නිවැරදිව පැහැදිලි කෙරේ." },
        { q_no: 42, answer: "3", unit: "Unit 03", explanation: "ඇනෙලිඩාවන්ට සංවෘත සංසරණ පද්ධතියක් ඇත (සත්‍යයි). නමුත් සෙෆලොපෝඩා මොලස්කාවන්ට සංවෘත සංසරණ පද්ධතියක් ඇති බැවින් දෙවන ප්‍රකාශය අසත්‍යයි." }
      ],
      seq_answers: [
        {
          q_no: 1,
          topic_si: "සෛල ව්‍යුහය හා ඌනන විභාජනය",
          total_marks: "50",
          items: [
            { label: "(a)", answer: "න්‍යෂ්ටික පටලය: නැත / ඇත; රයිබොසෝම: 70S / 80S; පටලමය ඉන්ද්‍රයිකා: නැත / ඇත", marks: "06 × 3 = 18" },
            { label: "(b)(i)", answer: "ප්‍රාක් කලාව I හිදී සමජාත වර්ණදේහ යුගල එකිනෙකට සමීප වී භෞතිකව යුගලනය වීම (උපාගම පට සංකීර්ණය මගින්).", marks: "12" },
            { label: "(b)(ii)", answer: "සහෝදර නොවන වර්ණදේහාංශ අතර DNA හුවමාරුව මගින් ==ප්‍රවේණික විවිධත්වය== ඇති වීම.", marks: "20" }
          ]
        }
      ],
      essay_answers: [
        {
          q_no: 6,
          title: "මානව හෘදයේ සන්නායක පද්ධතිය",
          total_marks: "150",
          marks_distribution: "කරුණු 35 × ලකුණු 4 = 140 + නම් කළ රූපසටහන = ලකුණු 10 → මුළු ලකුණු 150",
          points: [
            { point: "මානව හෘදය ස්වයං-උත්තේජ්‍ය (Myogenic) අවයවයක් වන අතර තමා විසින්ම විද්‍යුත් ආවේග ජනනය කරයි.", marks: "4" },
            { point: "දකුණු කර්ණිකාවේ ඉහළ බිත්තියේ (උත්තර මහා ශිරාව විවෘත වන තැනට ආසන්නව) **SA ගැටය** (හෘත් ගතිකරය) පිහිටයි.", marks: "4" },
            { point: "SA ගැටයෙන් ජනනය වන ආවේග කර්ණිකා බිත්ති පුරා පැතිරී කර්ණිකා දෙකම සමගාමීව සංකෝචනය වේ.", marks: "4" },
            { point: "ආවේග **AV ගැටය** වෙත ළඟා වූ විට තත්පර 0.1ක පමණ ප්‍රමාදයක් සිදු වීමෙන් කෝෂිකා සම්පූර්ණයෙන් රුධිරයෙන් පිරීමට ඉඩ ලැබේ.", marks: "4" }
          ],
          diagram_checklist: ["SA ගැටය", "AV ගැටය", "AV ගොනුව (His ගොනුව)", "දකුණු හා වම් ගොනු ශාඛා", "පර්කින්ජි තන්තු"]
        }
      ]
    };
  }

  return {
    unit_title: "Unit 05 — සත්ත්ව ආකාරය සහ ක්‍රියාකාරිත්වය",
    years_range: "2019 – 2026",
    stats: { mcq_count: 112, seq_count: 14, essay_count: 16 },
    watchlist_2027: [
      "**මානව කනේ ව්‍යුහය හා සමබරතාව** — අවසන් වරට Essay පැමිණියේ 2020 (අවුරුදු 6ක පරතරය).",
      "**පර්ජිත ප්‍රතිශක්ති ප්‍රතිචාර (T හා B වසා සෛල)** — 2027 Essay අධි-ඉලක්ක මාතෘකාවකි.",
      "**රුධිර කැටි ගැසීමේ යාන්ත්‍රණය** — ව්‍යුහගත රචනා (SEQ) සඳහා ඉහළ සම්භාවිතාවක් ඇත."
    ],
    mcqs: [
      {
        year: "2022",
        q_no: "14",
        stem: "මානව හෘදයේ සන්නායක පද්ධතියේ AV ගැටයේ ප්‍රධාන කාර්යභාරය කුමක්ද?",
        options: ["හෘත් ස්පන්දනය ආරම්භ කිරීම", "කර්ණිකා සංකෝචනය අවසන් වන තෙක් ආවේගය සුළු වේලාවක් ප්‍රමාද කිරීම", "කපාට විවෘත කිරීම", "රුධිර පීඩනය අඩු කිරීම", "පෙනහළු ධමනිය සංකෝචනය කිරීම"],
        answer: "2",
        explanation: "AV ගැටයේ ප්‍රමාදය (0.1 s) නිසා කෝෂිකා සංකෝචනයට පෙර කර්ණිකා වලින් රුධිරය සම්පූර්ණයෙන් කෝෂිකා වෙත යොමු වේ."
      }
    ],
    seqs: [
      {
        year: "2021",
        q_no: "3",
        prompt: "මානව වෘක්කාණුවේ අතිපෙරීම සඳහා බලපාන ව්‍යුහාත්මක අනුවර්තන තුනක් නම් කරන්න.",
        answer_summary: "අභිවාහී ධමනිකාවේ විෂ්කම්භය අපවාහී ධමනිකාවට වඩා වැඩි වීම; කේශනාලිකා සිදුරු සහිත වීම; බෝමන් ප්‍රාවරයේ පාදිකා සෛල (Podocytes) පැවතීම."
      }
    ],
    essays: [
      {
        year: "2023",
        q_no: "7",
        prompt: "මානව රුධිර සංසරණ පද්ධතියේදී හෘද චක්‍රය සිදුවන ආකාරය සහ එය යාමනය වන අයුරු විස්තර කරන්න.",
        answer_summary: "කර්ණික ආකුංචනය (0.1s), කෝෂිකා ආකුංචනය (0.3s), සම්පූර්ණ විස්තාරණය (0.4s), හෘද ශබ්ද ('ලබ්-ඩබ්'), සහ ස්නායු/හෝමෝන යාමනය."
      }
    ]
  };
}
