import chromium from "@sparticuz/chromium-min";
import puppeteer from "puppeteer-core";
import {
  buildExamMcqHtml,
  buildExamSeqHtml,
  buildExamEssayHtml,
  buildExamMarkingHtml,
  buildUnitPastPaperPackHtml,
  getExamSampleData
} from "../lib/examTemplates.js";

const SHARED_SECRET = process.env.RENDER_SECRET || "al2027secret";

function getChromiumPackUrl() {
  const arch = process.arch === "arm64" ? "arm64" : "x64";
  return `https://github.com/Sparticuz/chromium/releases/download/v158.0.1/chromium-v158.0.1-pack.${arch}.tar`;
}

// ============================================================================
// CRISP INLINE SVG ARROWS & ICONS (100% Immune to Missing Glyph Boxes)
// ============================================================================
const SVG_ARROW_RED =
  '<svg class="inline-arrow" viewBox="0 0 28 12" width="24" height="11" aria-hidden="true"><path d="M1 6 H21 M16 2 L24 6 L16 10" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const SVG_ARROW_ORANGE =
  '<svg class="inline-arrow" viewBox="0 0 28 12" width="24" height="11" aria-hidden="true"><path d="M1 6 H21 M16 2 L24 6 L16 10" fill="none" stroke="#ea580c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const SVG_ARROW_INLINE = SVG_ARROW_RED;

const SVG_FLOW_RIGHT =
  '<svg class="flow-right-svg" viewBox="0 0 30 16" width="25" height="13" aria-hidden="true"><path d="M1 8 H22" fill="none" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/><path d="M18 3 L27 8 L18 13 Z" fill="#1e293b"/></svg>';

const SVG_SUBARROW_BLUE =
  '<svg class="sub-arrow-svg" viewBox="0 0 22 18" width="19" height="15" aria-hidden="true"><path d="M4 1 V11 H17 M12 7 L18 11 L12 15" fill="none" stroke="#1d4ed8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const SVG_SUBARROW_RED =
  '<svg class="sub-arrow-svg" viewBox="0 0 22 18" width="18" height="14" aria-hidden="true"><path d="M4 1 V11 H17 M12 7 L18 11 L12 15" fill="none" stroke="#dc2626" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const SVG_SUBARROW_ORANGE =
  '<svg class="sub-arrow-svg" viewBox="0 0 22 18" width="18" height="14" aria-hidden="true"><path d="M4 1 V11 H17 M12 7 L18 11 L12 15" fill="none" stroke="#ea580c" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const SVG_STAR =
  '<svg class="inline-icon" viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M10 1.8 L12.4 6.9 L18 7.6 L13.8 11.5 L14.9 17 L10 14.2 L5.1 17 L6.2 11.5 L2 7.6 L7.6 6.9 Z" fill="#d97706"/></svg>';

const SVG_BULB =
  '<svg class="inline-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 21h6m-5-3h4m-6.5-4.5A6 6 0 1 1 16.5 13.5c-.9.9-1.5 2-1.5 3.5h-6c0-1.5-.6-2.6-1.5-3.5z" fill="none" stroke="#7c3aed" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function makeBlockDownArrow(color) {
  return `<div class="flow-down-arrow"><svg viewBox="0 0 40 32" width="32" height="26" aria-hidden="true"><path d="M14 2 H26 V16 H34 L20 30 L6 16 H14 Z" fill="${color}"/></svg></div>`;
}

// ============================================================================
// 100% COMPLETE SINHALA UNICODE GOOGLE FONTS STACK (HANDWRITTEN + PRINT CRISP)
// ============================================================================
const SHARED_FONTS_HEAD = `
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Gemunu+Libre:wght@600;700;800&family=Noto+Sans+Sinhala:wght@400;600;700;800&family=Orbitron:wght@800;900&family=Patrick+Hand&family=Yaldevi:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    .inline-arrow, .sub-arrow-svg {
      display: inline-block;
      vertical-align: -2px;
      margin: 0 3px;
      flex-shrink: 0;
    }
    .flow-right-svg {
      display: inline-block;
      vertical-align: middle;
      margin: 0 4px;
      flex-shrink: 0;
    }
    .inline-icon {
      display: inline-block;
      vertical-align: -2px;
      margin-right: 4px;
      flex-shrink: 0;
    }
    sub, sup {
      font-size: 72%;
      line-height: 0;
      font-family: 'Patrick Hand', 'Yaldevi', 'Noto Sans Sinhala', sans-serif;
    }
  </style>
`;

// ============================================================================
// TEXT SANITIZATION & RICH FORMATTING HELPERS
// ============================================================================
// Strips ALL LaTeX math wrappers ($...$), JSON-corrupted \text{...} (e.g. $ ext{C}_4$),
// and LaTeX arrows BEFORE HTML escaping so ZERO raw LaTeX symbols ever appear in PDFs!
function normalizeLatexText(str) {
  let s = String(str == null ? "" : str)
    .replace(/\uFFFD/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\r\n/g, "\n");

  // Fix LaTeX commands (including JSON-unescaped \t -> tab + "ext{...}" or " ext{...}")
  s = s.replace(/\\(?:text|mathrm|mathbf|mathit|ce|operatorname)\{([^}]+)\}/g, "$1");
  s = s.replace(/[\t ]+ext\{([^}]+)\}/g, "$1");
  s = s.replace(/(^|[^A-Za-z])ext\{([^}]+)\}/g, "$1$2");

  // Convert LaTeX arrows & symbols
  s = s.replace(/\\(?:longrightarrow|rightarrow|Rightarrow|to\b)/g, " -> ");
  s = s.replace(/\\(?:rightleftharpoons|leftrightarrow|Leftrightarrow)/g, " ⇌ ");
  s = s.replace(/\\times\b/g, "×");
  s = s.replace(/\\cdot\b/g, "·");
  s = s.replace(/\\pm\b/g, "±");
  s = s.replace(/\\mu\b/g, "μ");
  s = s.replace(/\\alpha\b/g, "α");
  s = s.replace(/\\beta\b/g, "β");
  s = s.replace(/\\gamma\b/g, "γ");
  s = s.replace(/\\Delta\b/g, "Δ");
  s = s.replace(/\^\{?\\circ\}?/g, "°");
  s = s.replace(/\\%/g, "%");

  // Strip $$...$$ and $...$ math delimiters
  s = s.replace(/\$\$([^$]+)\$\$/g, "$1");
  s = s.replace(/\$([^$\n]{1,140})\$/g, "$1");
  s = s.replace(/\$/g, "");

  // Normalize leftover whitespace from stripped tabs
  s = s.replace(/\t+/g, " ").replace(/[ ]{2,}/g, " ");
  return s.trim();
}

function sanitizeText(str) {
  return normalizeLatexText(str);
}

function esc(str) {
  return sanitizeText(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanPlainText(str) {
  let plain = sanitizeText(str)
    .replace(/==(.+?)==/g, "$1")
    .replace(/\[\[(.+?)\]\]/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/([A-Za-z0-9\)\]])_\{([A-Za-z0-9+\-]+)\}/g, "$1$2")
    .replace(/([A-Za-z0-9\)\]])_([0-9]+)/g, "$1$2")
    .replace(/([A-Za-z0-9\)\]])\^\{([A-Za-z0-9+\-]+)\}/g, "$1$2")
    .replace(/([A-Za-z0-9\)\]])\^([0-9]*[+\-])/g, "$1$2")
    .replace(/-->|->|→|↳|▸/g, " - ");
  return esc(plain);
}

function formatChemicalFormulas(html) {
  return html
    // 1) Convert any remaining LaTeX-style subscripts & superscripts (e.g. CO_2, C_4, H^+, Ca^{2+}, PO_4^{3-})
    .replace(/([A-Za-z0-9\)\]])_\{([A-Za-z0-9+\-]+)\}/g, "$1<sub>$2</sub>")
    .replace(/([A-Za-z0-9\)\]])_([0-9]+)/g, "$1<sub>$2</sub>")
    .replace(/([A-Za-z0-9\)\]])\^\{([A-Za-z0-9+\-]+)\}/g, "$1<sup>$2</sup>")
    .replace(/([A-Za-z0-9\)\]])\^([0-9]*[+\-])/g, "$1<sup>$2</sup>")
    // 2) Format clean plain-text chemical & biological formulas
    .replace(/\bC6H12O6\b/g, "C<sub>6</sub>H<sub>12</sub>O<sub>6</sub>")
    .replace(/\bH2O\b/g, "H<sub>2</sub>O")
    .replace(/\bPO4\^?3\-/g, "PO<sub>4</sub><sup>3-</sup>")
    .replace(/\bHCO3\-/g, "HCO<sub>3</sub><sup>-</sup>")
    .replace(/\bNH4\+/g, "NH<sub>4</sub><sup>+</sup>")
    .replace(/\bNO3\-/g, "NO<sub>3</sub><sup>-</sup>")
    .replace(/\bNO2\-/g, "NO<sub>2</sub><sup>-</sup>")
    .replace(/\bSO4\^?2\-/g, "SO<sub>4</sub><sup>2-</sup>")
    .replace(/\b(CO|O|H|N|SO|NO|CH|NH|PO)([2-4])(?![A-Za-z0-9])/g, "$1<sub>$2</sub>")
    .replace(/\bC([34])(?![A-Za-z0-9])/g, "C<sub>$1</sub>")
    .replace(/\b(Ca|Mg|Fe|Cu|Zn)2\+/g, "$1<sup>2+</sup>")
    .replace(/\b(Na|K|H)\+(?![A-Za-z0-9])/g, "$1<sup>+</sup>")
    .replace(/\b(Cl|OH)\-(?![A-Za-z0-9])/g, "$1<sup>-</sup>")
    .replace(/\bNADP\+/g, "NADP<sup>+</sup>")
    .replace(/\bNAD\+/g, "NAD<sup>+</sup>")
    .replace(/\bFAD\+/g, "FAD<sup>+</sup>");
}

function formatRichText(str) {
  let safe = esc(str);
  safe = safe.replace(/==(.+?)==/g, '<span class="hl">$1</span>');
  safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong class="kw">$1</strong>');
  safe = safe.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, "<em>$1</em>");
  safe = safe.replace(/\[\[(.+?)\]\]/g, '<span class="boxed">$1</span>');
  // Match escaped arrows (--&gt; and -&gt;) as well as Unicode arrows!
  safe = safe.replace(/--&gt;|-&gt;|→|⇒|➜|⟶/g, SVG_ARROW_RED);
  safe = safe.replace(/↳|▸/g, "");
  safe = formatChemicalFormulas(safe);
  safe = safe.replace(/\n/g, "<br/>");
  return safe;
}

function normalizeDiagrams(diagrams) {
  if (!Array.isArray(diagrams)) return [];
  return diagrams
    .filter((d) => d && d.base64)
    .map((d) => ({
      id: String(d.id || ""),
      title_si: d.title_si || "",
      unit: d.unit || "",
      page: d.page || "",
      src: d.base64.startsWith("data:")
        ? d.base64
        : `data:${d.mimeType || "image/jpeg"};base64,${d.base64}`
    }));
}

function buildDiagLookup(diagrams) {
  const list = normalizeDiagrams(diagrams);
  const byId = new Map();
  for (const d of list) {
    if (d.id) byId.set(d.id, d);
  }
  return { list, byId };
}

// ============================================================================
// 📚 SHARED FINAL PAGE: 2019–2026 PAST PAPER VAULT (MCQ | SEQ | ESSAY)
// Attached cleanly as the dedicated LAST PAGE(S) of ,map, ,note, and ,essay!
// ============================================================================
const PAST_PAPER_VAULT_CSS = `
  .pp-vault-page {
    page-break-before: always;
    break-before: page;
    margin-top: 10px;
    padding: 16px 20px 20px;
    background: #ffffff;
    border: 3px solid #0f172a;
    border-radius: 10px;
  }
  .ppv-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    border-bottom: 3px solid #0f172a;
    padding-bottom: 9px;
    margin-bottom: 12px;
  }
  .ppv-title {
    font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
    font-size: 27px;
    font-weight: 800;
    color: #991b1b;
    background: #fff200;
    padding: 2px 12px;
    border-radius: 5px;
    border-left: 5px solid #991b1b;
  }
  .ppv-badge {
    font-family: 'Gemunu Libre', 'Patrick Hand', sans-serif;
    font-size: 14.5px;
    font-weight: 700;
    background: #0f172a;
    color: #ffffff;
    padding: 4px 12px;
    border-radius: 999px;
    white-space: nowrap;
  }
  .ppv-note {
    background: #fef9c3;
    border: 1.8px solid #ca8a04;
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 15px;
    font-weight: 600;
    color: #713f12;
    margin-bottom: 12px;
  }
  .ppv-sec-head {
    background: #1e293b;
    color: #ffffff;
    font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
    font-size: 18px;
    font-weight: 800;
    padding: 5px 12px;
    border-radius: 6px;
    margin: 12px 0 8px;
    break-after: avoid;
  }
  .ppv-sec-head.mcq { background: #1d4ed8; }
  .ppv-sec-head.seq { background: #0f766e; }
  .ppv-sec-head.essay { background: #991b1b; }
  .ppv-card {
    border: 1.5px solid #cbd5e1;
    border-left: 4.5px solid #1e293b;
    border-radius: 8px;
    padding: 8px 12px;
    margin-bottom: 9px;
    background: #f8fafc;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .ppv-card.mcq { border-left-color: #1d4ed8; }
  .ppv-card.seq { border-left-color: #0f766e; }
  .ppv-card.essay { border-left-color: #991b1b; }
  .ppv-q-top {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 15px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.48;
  }
  .ppv-yr-pill {
    display: inline-block;
    font-family: 'Patrick Hand', 'Gemunu Libre', sans-serif;
    font-size: 13.5px;
    font-weight: 800;
    background: #0f172a;
    color: #fde047;
    padding: 1px 8px;
    border-radius: 5px;
    white-space: nowrap;
    flex-shrink: 0;
    margin-top: 2px;
  }
  .ppv-opts {
    margin: 5px 0 5px 22px;
    padding: 0;
    list-style: none;
    font-size: 14.2px;
    color: #1e293b;
    line-height: 1.44;
  }
  .ppv-opts li { margin-bottom: 2px; }
  .ppv-ans {
    margin-top: 6px;
    padding: 5px 10px;
    background: #ecfdf5;
    border: 1.4px solid #10b981;
    border-radius: 6px;
    font-size: 14.2px;
    color: #065f46;
    line-height: 1.46;
  }
  .ppv-empty {
    background: #eff6ff;
    border: 2px dashed #2563eb;
    border-radius: 10px;
    padding: 14px 16px;
    font-size: 15.5px;
    font-weight: 700;
    color: #1e3a8a;
    text-align: center;
    line-height: 1.55;
  }
`;

function renderPastPaperVaultHtml(pastPapers, topicTitle) {
  if (!pastPapers || typeof pastPapers !== "object") return "";
  const mcqs = Array.isArray(pastPapers.mcqs) ? pastPapers.mcqs : [];
  const seqs = Array.isArray(pastPapers.seqs) ? pastPapers.seqs : [];
  const essays = Array.isArray(pastPapers.essays) ? pastPapers.essays : [];
  const total = mcqs.length + seqs.length + essays.length;
  const yearsRange = cleanPlainText(pastPapers.years_range || "2019 – 2026");

  if (!total && !pastPapers.note_si) return "";

  const mcqHtml = mcqs.length
    ? `
      <div class="ppv-sec-head mcq">I කොටස — පසුගිය විභාග බහුවරණ ප්‍රශ්න (Past MCQs: ${mcqs.length})</div>
      ${mcqs
        .map(
          (q) => `
            <div class="ppv-card mcq">
              <div class="ppv-q-top">
                <span class="ppv-yr-pill">${cleanPlainText(q.year || "")} A/L • Q${cleanPlainText(q.q_no || "")}</span>
                <div>${formatRichText(q.question || q.stem || "")}</div>
              </div>
              ${
                Array.isArray(q.options) && q.options.length
                  ? `<ol class="ppv-opts">${q.options
                      .map((o, i) => `<li><strong>(${i + 1})</strong> ${formatRichText(o)}</li>`)
                      .join("")}</ol>`
                  : ""
              }
              ${
                q.answer || q.explanation
                  ? `<div class="ppv-ans"><strong>නිල පිළිතුර:</strong> ${q.answer ? `(${cleanPlainText(q.answer)})` : ""} ${formatRichText(q.explanation || "")}</div>`
                  : ""
              }
            </div>
          `
        )
        .join("")}
    `
    : "";

  const seqHtml = seqs.length
    ? `
      <div class="ppv-sec-head seq">II (A) කොටස — පසුගිය විභාග ව්‍යුහගත රචනා ප්‍රශ්න (Past SEQs: ${seqs.length})</div>
      ${seqs
        .map(
          (q) => `
            <div class="ppv-card seq">
              <div class="ppv-q-top">
                <span class="ppv-yr-pill">${cleanPlainText(q.year || "")} A/L • SEQ Q${cleanPlainText(q.q_no || "")}</span>
                <div>${formatRichText(q.question || q.prompt || "")}</div>
              </div>
              ${
                q.answer || q.marking_points
                  ? `<div class="ppv-ans"><strong>නිල Marking Scheme පිළිතුර:</strong> ${formatRichText(q.answer || q.marking_points || "")}</div>`
                  : ""
              }
            </div>
          `
        )
        .join("")}
    `
    : "";

  const essayHtml = essays.length
    ? `
      <div class="ppv-sec-head essay">II (B) කොටස — පසුගිය විභාග රචනා ප්‍රශ්න (Past Essays: ${essays.length})</div>
      ${essays
        .map(
          (q) => `
            <div class="ppv-card essay">
              <div class="ppv-q-top">
                <span class="ppv-yr-pill">${cleanPlainText(q.year || "")} A/L • Essay Q${cleanPlainText(q.q_no || "")}</span>
                <div>${formatRichText(q.question || q.prompt || "")}</div>
              </div>
              ${
                q.answer || q.marking_points
                  ? `<div class="ppv-ans"><strong>ප්‍රධාන Marking Scheme කරුණු:</strong> ${formatRichText(q.answer || q.marking_points || "")}</div>`
                  : ""
              }
            </div>
          `
        )
        .join("")}
    `
    : "";

  const emptyHtml = !total
    ? `<div class="ppv-empty">${formatRichText(
        pastPapers.note_si ||
          "2019–2026 අතර මෙම කොටසින් සෘජුව Past Paper ප්‍රශ්න අසා නොමැත — 2027 විභාගය සඳහා ඉතා ඉහළ අවධානයක් යොමු කළ යුතු (Untested High-Priority) කොටසකි!"
      )}</div>`
    : "";

  return `
    <div class="pp-vault-page">
      <div class="ppv-header">
        <div class="ppv-title">2019–2026 පසුගිය විභාග ප්‍රශ්න එකතුව — ${cleanPlainText(topicTitle || "")}</div>
        <div class="ppv-badge">Past Papers (${yearsRange}) • MCQ ${mcqs.length} | SEQ ${seqs.length} | Essay ${essays.length}</div>
      </div>
      ${total && pastPapers.note_si ? `<div class="ppv-note">${SVG_STAR} ${formatRichText(pastPapers.note_si)}</div>` : ""}
      ${mcqHtml}
      ${seqHtml}
      ${essayHtml}
      ${emptyHtml}
    </div>
  `;
}

// ============================================================================
// SMART LAYOUT DETECTOR (v8.2)
// DEFAULT for ,map -> "bio_essay_grid" (Exact Style 1 from user's reference image!)
// Explicit overrides (#table, #flow, #poster) still supported!
// ============================================================================
function chooseBestMapLayout(data, requestedLayout) {
  const req = String(requestedLayout || "").toLowerCase();
  if (["bio_essay_grid", "grid_essay", "matrix", "flowchart", "edutalk_poster"].includes(req)) {
    return req === "grid_essay" ? "bio_essay_grid" : req;
  }
  const hay = [data.title || "", data.title_en || ""].join(" ").toLowerCase();
  if (/#table|#matrix/.test(hay)) return "matrix";
  if (/#flow/.test(hay)) return "flowchart";
  if (/#poster|#edutalk/.test(hay)) return "edutalk_poster";
  return "bio_essay_grid";
}

// ============================================================================
// 🎨 LAYOUT 1 (DEFAULT MIND MAP): "BIO ESSAY" COLORFUL SQUARE-GRID HANDWRITTEN STYLE
// Exact visual DNA of user's reference image:
// - Crisp graph-paper square grid + thick black frame + thick section dividers
// - Bright yellow (#fff200) highlight behind bold red (#d40000) headings
// - Royal Blue underlined sub-questions with ↳ arrows -> Red & Orange key chains
// - Page-locked NIE diagrams neatly embedded inside matching sections
// - Compact high-density layout (1–2 pages) + Memory Hacks + Past Paper Vault Last Page!
// ============================================================================
function buildBioEssayGridMindMapHtml(data, diagrams) {
  const { list: diagList, byId: diagById } = buildDiagLookup(diagrams);
  const title = cleanPlainText(data.title || "ජීව විද්‍යා මනෝ සිතියම");
  const titleEn = cleanPlainText(data.title_en || "");
  const unitInfo = cleanPlainText(data.source_unit || "NIE A/L Biology");
  const pagesCovered = cleanPlainText(data.pages_covered || "");
  const definition = formatRichText(data.definition || "");
  const introBranches = Array.isArray(data.intro_branches) ? data.intro_branches : [];
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const memoryHacks = Array.isArray(data.memory_hacks) ? data.memory_hacks : [];

  const usedDiagIds = new Set();
  const pickSectionDiag = (sec, idx) => {
    if (sec.diagram_id && diagById.has(String(sec.diagram_id))) {
      const d = diagById.get(String(sec.diagram_id));
      usedDiagIds.add(d.id);
      return d;
    }
    // Distribute remaining page-locked diagrams cleanly across top sections (max 1 per section)
    if (diagList.length && idx < diagList.length && !usedDiagIds.has(diagList[idx].id)) {
      usedDiagIds.add(diagList[idx].id);
      return diagList[idx];
    }
    return null;
  };

  const introHtml = introBranches
    .map((b) => {
      const pts = Array.isArray(b.points) ? b.points : [];
      return `
        <div class="be-branch-row">
          <div class="be-blue-q">${SVG_SUBARROW_BLUE}<span>${cleanPlainText(b.label || "")}</span></div>
          <div class="be-branch-chain">
            ${pts
              .map(
                (p, i) =>
                  `${i === 0 ? SVG_ARROW_RED : SVG_ARROW_ORANGE}<span class="${i % 2 === 0 ? "ink-red" : "ink-orange"}">${formatRichText(p)}</span>`
              )
              .join("")}
          </div>
        </div>
      `;
    })
    .join("");

  const sectionsHtml = sections
    .map((sec, idx) => {
      const flows = Array.isArray(sec.flows) ? sec.flows : [];
      const secDiag = pickSectionDiag(sec, idx);

      const flowsHtml = flows
        .map((fl, fIdx) => {
          const steps = Array.isArray(fl.steps) ? fl.steps : [];
          const headInk = fIdx % 2 === 0 ? "be-sub-blue" : "be-sub-red";
          const headArrow = fIdx % 2 === 0 ? SVG_SUBARROW_BLUE : SVG_SUBARROW_RED;

          return `
            <div class="be-flow-group">
              ${
                fl.heading
                  ? `<div class="${headInk}">${headArrow}<span class="be-sub-text">${cleanPlainText(fl.heading)}</span></div>`
                  : ""
              }
              <div class="be-steps-wrap">
                ${steps
                  .map((st, sIdx) => {
                    const inkCls = sIdx % 3 === 0 ? "ink-red" : sIdx % 3 === 1 ? "ink-orange" : "ink-blue";
                    const arr = sIdx % 2 === 0 ? SVG_ARROW_RED : SVG_ARROW_ORANGE;
                    return `<div class="be-step ${inkCls}">${arr}<span>${formatRichText(st)}</span></div>`;
                  })
                  .join("")}
              </div>
            </div>
          `;
        })
        .join("");

      const diagHtml = secDiag
        ? `
          <div class="be-sec-diag">
            <img src="${secDiag.src}" alt="${cleanPlainText(secDiag.title_si)}" />
            <div class="be-diag-cap">${cleanPlainText(secDiag.title_si)}${secDiag.page ? ` (පිටුව ${cleanPlainText(secDiag.page)})` : ""}</div>
          </div>
        `
        : "";

      const tipBits = [];
      if (sec.memory_hack) {
        tipBits.push(`<div class="be-mem-chip">${SVG_BULB}<strong>මතක තබාගන්න:</strong> ${formatRichText(sec.memory_hack)}</div>`);
      }
      if (sec.exam_tip) {
        tipBits.push(`<div class="be-tip-chip">${SVG_STAR}<strong>විභාග කරුණ:</strong> ${formatRichText(sec.exam_tip)}</div>`);
      }

      return `
        <section class="be-section">
          <div class="be-sec-head">
            <span class="be-yellow-sub">${cleanPlainText(sec.title || `කොටස ${idx + 1}`)}</span>
            ${sec.subtitle ? `${SVG_ARROW_RED}<span class="be-sec-sub ink-red">${formatRichText(sec.subtitle)}</span>` : ""}
          </div>
          <div class="be-sec-content ${secDiag ? "with-diag" : ""}">
            <div class="be-flows-col">${flowsHtml}</div>
            ${diagHtml}
          </div>
          ${tipBits.length ? `<div class="be-chips-row">${tipBits.join("")}</div>` : ""}
        </section>
      `;
    })
    .join("");

  const memoryBoxHtml = memoryHacks.length
    ? `
      <section class="be-memory-box">
        <div class="be-mem-head">${SVG_BULB} පාඩම මතක තබාගැනීමේ සුපිරි කෙටි ක්‍රම (Memory Hacks &amp; Mnemonics)</div>
        <ul>
          ${memoryHacks.map((m) => `<li>${formatRichText(m)}</li>`).join("")}
        </ul>
      </section>
    `
    : "";

  const pastPaperVaultHtml = renderPastPaperVaultHtml(data.past_papers, data.title);

  return `<!DOCTYPE html>
<html lang="si">
<head>
  <meta charset="UTF-8" />
  ${SHARED_FONTS_HEAD}
  <style>
    @page {
      size: A4 portrait;
      margin: 7mm 7mm 10mm 7mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0;
      width: 100%;
      background: #ffffff;
      font-family: 'Yaldevi', 'Patrick Hand', 'Noto Sans Sinhala', sans-serif;
      color: #111827;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    #sheet {
      display: block;
      width: 100%;
      max-width: 1020px;
      margin: 0 auto;
      padding: 6px;
      background: #ffffff;
    }
    .be-board {
      border: 3.5px solid #0f172a;
      background-color: #ffffff;
      background-image:
        linear-gradient(to right, rgba(148, 163, 184, 0.32) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(148, 163, 184, 0.32) 1px, transparent 1px);
      background-size: 22px 22px;
    }
    .be-topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 16px;
      border-bottom: 3.5px solid #0f172a;
      background: rgba(255, 255, 255, 0.92);
    }
    .be-logo {
      font-family: 'Orbitron', 'Gemunu Libre', sans-serif;
      font-size: 28px;
      font-weight: 900;
      letter-spacing: 2.5px;
      color: #0f172a;
      line-height: 1;
    }
    .be-meta-pill {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 14.5px;
      font-weight: 800;
      color: #1e3a8a;
      background: #e0f2fe;
      border: 2px solid #1d4ed8;
      border-radius: 999px;
      padding: 2px 13px;
    }
    .be-hero {
      padding: 11px 16px 10px;
      border-bottom: 3px solid #0f172a;
    }
    .be-hero-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .be-yellow-main {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 36px;
      font-weight: 800;
      color: #d40000;
      background: #fff200;
      padding: 2px 14px 4px;
      border-radius: 4px;
      line-height: 1.12;
      box-shadow: 0 2px 0 rgba(212, 0, 0, 0.25);
    }
    .be-hero-en {
      font-family: 'Patrick Hand', sans-serif;
      font-size: 17px;
      font-weight: 700;
      color: #1d4ed8;
    }
    .be-def {
      flex: 1;
      min-width: 280px;
      font-size: 16.5px;
      font-weight: 700;
      color: #b91c1c;
      line-height: 1.42;
    }
    .be-intro {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .be-branch-row {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 15.8px;
      font-weight: 700;
      line-height: 1.44;
    }
    .be-blue-q {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 19px;
      font-weight: 800;
      color: #1d4ed8;
      text-decoration: underline;
      text-underline-offset: 3px;
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .be-branch-chain {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 3px;
    }

    .be-section {
      padding: 10px 15px 11px;
      border-bottom: 2.8px solid #0f172a;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .be-sec-head {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 7px;
    }
    .be-yellow-sub {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 24px;
      font-weight: 800;
      color: #d40000;
      background: #fff200;
      padding: 1px 12px 2px;
      border-radius: 4px;
      border-left: 4px solid #d40000;
      line-height: 1.18;
    }
    .be-sec-sub {
      font-size: 15.5px;
      font-weight: 700;
      line-height: 1.38;
    }
    .be-sec-content {
      display: grid;
      grid-template-columns: 1fr;
      gap: 12px;
      align-items: start;
    }
    .be-sec-content.with-diag {
      grid-template-columns: 1fr 225px;
    }
    .be-flows-col {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
      gap: 7px 14px;
    }
    .be-flow-group {
      background: rgba(255, 255, 255, 0.72);
      border-left: 3px solid #1d4ed8;
      padding: 4px 8px 5px;
      border-radius: 0 6px 6px 0;
    }
    .be-sub-blue {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 18px;
      font-weight: 800;
      color: #1d4ed8;
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 3px;
    }
    .be-sub-red {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 18px;
      font-weight: 800;
      color: #c81e1e;
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 3px;
    }
    .be-sub-text {
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    .be-steps-wrap {
      padding-left: 4px;
    }
    .be-step {
      display: flex;
      align-items: baseline;
      gap: 4px;
      font-size: 14.8px;
      font-weight: 700;
      line-height: 1.44;
      margin-bottom: 3px;
    }
    .ink-red { color: #b91c1c; }
    .ink-orange { color: #c2410c; }
    .ink-blue { color: #1e3a8a; }

    .be-sec-diag {
      background: #ffffff;
      border: 1.8px solid #334155;
      border-radius: 8px;
      padding: 6px;
      text-align: center;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
    }
    .be-sec-diag img {
      max-width: 100%;
      max-height: 205px;
      object-fit: contain;
      display: block;
      margin: 0 auto;
    }
    .be-diag-cap {
      margin-top: 4px;
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 12.8px;
      font-weight: 700;
      color: #1e3a8a;
      line-height: 1.25;
    }

    .be-chips-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 7px;
    }
    .be-mem-chip {
      flex: 1;
      min-width: 240px;
      background: #f5f3ff;
      border: 1.6px solid #7c3aed;
      border-radius: 7px;
      padding: 4px 9px;
      font-size: 14px;
      font-weight: 600;
      color: #4c1d95;
      line-height: 1.4;
    }
    .be-tip-chip {
      flex: 1;
      min-width: 240px;
      background: #fef9c3;
      border: 1.6px solid #ca8a04;
      border-radius: 7px;
      padding: 4px 9px;
      font-size: 14px;
      font-weight: 600;
      color: #713f12;
      line-height: 1.4;
    }

    .be-memory-box {
      padding: 10px 16px;
      background: #faf5ff;
      border-bottom: 2.5px solid #0f172a;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .be-mem-head {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 19px;
      font-weight: 800;
      color: #6d28d9;
      margin-bottom: 5px;
    }
    .be-memory-box ul {
      margin: 0;
      padding-left: 20px;
      font-size: 14.8px;
      font-weight: 600;
      color: #3b0764;
      line-height: 1.48;
    }
    .be-memory-box li { margin-bottom: 3px; }

    .be-footer {
      display: flex;
      justify-content: space-between;
      padding: 6px 14px;
      background: rgba(255, 255, 255, 0.94);
      font-family: 'Gemunu Libre', 'Patrick Hand', sans-serif;
      font-size: 13.5px;
      color: #334155;
    }

    .hl { background: #fff200; padding: 0 4px; border-radius: 3px; font-weight: 800; color: #b91c1c; }
    .kw { color: #991b1b; font-weight: 800; }
    .boxed {
      display: inline-block;
      border: 1.8px solid #b91c1c;
      border-radius: 5px;
      padding: 0 5px;
      color: #991b1b;
      background: #ffffff;
      font-weight: 800;
    }
    ${PAST_PAPER_VAULT_CSS}
  </style>
</head>
<body>
  <div id="sheet">
    <div class="be-board">
      <div class="be-topbar">
        <div class="be-logo">BIO MIND MAP</div>
        <div class="be-meta-pill">${unitInfo}${pagesCovered ? ` • ${pagesCovered}` : ""}</div>
      </div>

      <div class="be-hero">
        <div class="be-hero-row">
          <span class="be-yellow-main">${title}</span>
          ${titleEn ? `<span class="be-hero-en">(${titleEn})</span>` : ""}
          ${definition ? `${SVG_ARROW_RED}<div class="be-def">${definition}</div>` : ""}
        </div>
        ${introHtml ? `<div class="be-intro">${introHtml}</div>` : ""}
      </div>

      ${sectionsHtml}
      ${memoryBoxHtml}

      <div class="be-footer">
        <span>2027 A/L Biology • NIE Resource Book Zero-Error Mind Map</span>
        <span>${unitInfo}${pagesCovered ? ` (${pagesCovered})` : ""}</span>
      </div>
    </div>

    ${pastPaperVaultHtml}
  </div>
</body>
</html>`;
}

// ============================================================================
// 🗒️ LAYOUT 2: ULTIMATE MULTI-PAGE A4 COMPLETE SHORT NOTE (,note)
// Zero-Omission Dynamic Multi-Page Layout (uses as many A4 pages as needed!)
// - Gorgeous Color-Coded CR-Notebook / Study Guide aesthetic
// - Full Comparison Tables, Process Chains, Page-Locked NIE Diagrams
// - Inline Memory Hacks + Examiner Trap Callouts + Master Mnemonics Box
// - Dedicated Final Page(s): 2019–2026 Past Paper Vault (MCQ | SEQ | Essay)
// ============================================================================
function buildA4MultiPageShortNoteHtml(data, diagrams) {
  const { list: diagList, byId: diagById } = buildDiagLookup(diagrams);
  const title = cleanPlainText(data.title || "ජීව විද්‍යා සම්පූර්ණ කෙටි සටහන");
  const titleEn = cleanPlainText(data.title_en || "");
  const unitInfo = cleanPlainText(data.source_unit || "NIE A/L Biology");
  const pagesCovered = cleanPlainText(data.pages_covered || "");
  const overview = formatRichText(data.overview || data.definition || "");
  const masterMemoryHacks = Array.isArray(data.master_memory_hacks)
    ? data.master_memory_hacks
    : (Array.isArray(data.memory_hacks) ? data.memory_hacks : []);

  // Backward-compatibility: normalize legacy split_boxes/left_notes/right_notes into sections if sections is absent
  let sections = Array.isArray(data.sections) ? data.sections.slice() : [];
  if (!sections.length) {
    const legacySubs = [];
    if (Array.isArray(data.split_boxes) && data.split_boxes.length) {
      legacySubs.push({
        title: "මූලික බෙදීම් / ප්‍රධාන කොටස්",
        subtopics: data.split_boxes.map((b) => ({ heading: b.title || "", points: [b.detail || ""] }))
      });
    }
    const leftRight = [].concat(data.left_notes || [], data.right_notes || []);
    if (leftRight.length) {
      legacySubs.push({
        title: "ව්‍යුහය හා ක්‍රියාකාරිත්වය",
        subtopics: leftRight.map((n) => ({ heading: n.heading || "", points: Array.isArray(n.points) ? n.points : [] }))
      });
    }
    if (Array.isArray(data.bottom_flows) && data.bottom_flows.length) {
      for (const bf of data.bottom_flows) {
        legacySubs.push({
          title: bf.label || "ක්‍රියාවලි පිළිවෙළ",
          process_chain: Array.isArray(bf.chain) ? bf.chain : []
        });
      }
    }
    sections = legacySubs;
  }

  const palettes = [
    { headBg: "#fef08a", accent: "#b91c1c", border: "#dc2626", tint: "#fffbfb", badgeBg: "#b91c1c" },
    { headBg: "#dbeafe", accent: "#1e3a8a", border: "#2563eb", tint: "#f8fbff", badgeBg: "#1d4ed8" },
    { headBg: "#d1fae5", accent: "#065f46", border: "#059669", tint: "#f4fdf9", badgeBg: "#047857" },
    { headBg: "#f3e8ff", accent: "#581c87", border: "#7c3aed", tint: "#fbf8ff", badgeBg: "#6d28d9" },
    { headBg: "#ffedd5", accent: "#9a3412", border: "#ea580c", tint: "#fffaf5", badgeBg: "#c2410c" }
  ];

  const usedDiagIds = new Set();
  const resolveSectionDiagram = (sec, idx) => {
    if (sec.diagram_id && diagById.has(String(sec.diagram_id))) {
      const d = diagById.get(String(sec.diagram_id));
      usedDiagIds.add(d.id);
      return d;
    }
    if (diagList.length && idx < diagList.length && !usedDiagIds.has(diagList[idx].id)) {
      usedDiagIds.add(diagList[idx].id);
      return diagList[idx];
    }
    return null;
  };

  const renderTable = (tbl) => {
    if (!tbl || !Array.isArray(tbl.headers) || !tbl.headers.length) return "";
    const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
    return `
      <div class="sn-tbl-wrap">
        ${tbl.caption ? `<div class="sn-tbl-cap">${cleanPlainText(tbl.caption)}</div>` : ""}
        <table class="sn-table">
          <thead><tr>${tbl.headers.map((h) => `<th>${formatRichText(h)}</th>`).join("")}</tr></thead>
          <tbody>
            ${rows
              .map((r) => `<tr>${(Array.isArray(r) ? r : []).map((c) => `<td>${formatRichText(c)}</td>`).join("")}</tr>`)
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  };

  const sectionsHtml = sections
    .map((sec, idx) => {
      const pal = palettes[idx % palettes.length];
      const subtopics = Array.isArray(sec.subtopics)
        ? sec.subtopics
        : (Array.isArray(sec.flows)
            ? sec.flows.map((f) => ({ heading: f.heading, points: f.steps }))
            : []);
      const chain = Array.isArray(sec.process_chain) ? sec.process_chain : [];
      const secDiag = resolveSectionDiagram(sec, idx);

      const subsHtml = subtopics
        .map((st, sIdx) => {
          const pts = Array.isArray(st.points) ? st.points : [];
          return `
            <div class="sn-subtopic">
              ${
                st.heading
                  ? `<div class="sn-subhead" style="color:${sIdx % 2 === 0 ? "#1d4ed8" : pal.accent};">${SVG_SUBARROW_BLUE}<span>${cleanPlainText(st.heading)}</span></div>`
                  : ""
              }
              <ul class="sn-pts">
                ${pts.map((p) => `<li>${formatRichText(p)}</li>`).join("")}
              </ul>
            </div>
          `;
        })
        .join("");

      const chainHtml = chain.length
        ? `
          <div class="sn-chain-box">
            <div class="sn-chain-lbl">ක්‍රියාවලි පිළිවෙළ:</div>
            <div class="sn-chain-items">
              ${chain
                .map((c, i) => `${i > 0 ? SVG_FLOW_RIGHT : ""}<span class="sn-chain-pill">${formatRichText(c)}</span>`)
                .join("")}
            </div>
          </div>
        `
        : "";

      const diagHtml = secDiag
        ? `
          <div class="sn-diag-box">
            <img src="${secDiag.src}" alt="${cleanPlainText(secDiag.title_si)}" />
            <div class="sn-diag-cap">${cleanPlainText(secDiag.title_si)}${secDiag.page ? ` • NIE පිටුව ${cleanPlainText(secDiag.page)}` : ""}</div>
          </div>
        `
        : "";

      const callouts = [];
      if (sec.memory_hack) {
        callouts.push(`<div class="sn-mem-card">${SVG_BULB}<strong>මතක තබාගැනීමේ කෙටි ක්‍රමය:</strong> ${formatRichText(sec.memory_hack)}</div>`);
      }
      if (sec.exam_trap || sec.exam_tip) {
        callouts.push(`<div class="sn-trap-card">${SVG_STAR}<strong>විභාග උගුල / Key Point:</strong> ${formatRichText(sec.exam_trap || sec.exam_tip)}</div>`);
      }

      return `
        <section class="sn-sec" style="border-color:${pal.border}; background:${pal.tint};">
          <div class="sn-sec-head" style="background:${pal.headBg}; border-bottom-color:${pal.border};">
            <span class="sn-sec-num" style="background:${pal.badgeBg};">${String(idx + 1).padStart(2, "0")}</span>
            <div class="sn-sec-titles">
              <div class="sn-sec-title" style="color:${pal.accent};">${cleanPlainText(sec.title || `කොටස ${idx + 1}`)}</div>
              ${sec.summary_line ? `<div class="sn-sec-sum">${formatRichText(sec.summary_line)}</div>` : ""}
            </div>
            ${sec.page_ref ? `<span class="sn-pg-pill">පිටුව ${cleanPlainText(sec.page_ref)}</span>` : ""}
          </div>
          <div class="sn-sec-body">
            <div class="sn-body-grid ${secDiag ? "with-diag" : ""}">
              <div class="sn-subs-col">${subsHtml}</div>
              ${diagHtml}
            </div>
            ${sec.comparison_table ? renderTable(sec.comparison_table) : ""}
            ${chainHtml}
            ${callouts.length ? `<div class="sn-callouts">${callouts.join("")}</div>` : ""}
          </div>
        </section>
      `;
    })
    .join("");

  const masterMemHtml = masterMemoryHacks.length
    ? `
      <section class="sn-master-mem">
        <div class="sn-mm-title">${SVG_BULB} මුළු පාඩමම සදාකල් මතක තබාගන්නා සුපිරි ක්‍රම (Master Memory Hacks)</div>
        <ul>
          ${masterMemoryHacks.map((m) => `<li>${formatRichText(m)}</li>`).join("")}
        </ul>
      </section>
    `
    : "";

  const pastPaperVaultHtml = renderPastPaperVaultHtml(data.past_papers, data.title);

  return `<!DOCTYPE html>
<html lang="si">
<head>
  <meta charset="UTF-8" />
  ${SHARED_FONTS_HEAD}
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 8mm 12mm 8mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0;
      width: 100%;
      background: #fdfcf6;
      font-family: 'Yaldevi', 'Patrick Hand', 'Noto Sans Sinhala', sans-serif;
      color: #0f172a;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    #sheet {
      display: block;
      width: 100%;
      max-width: 1020px;
      margin: 0 auto;
      padding: 8px 14px 16px;
      background-color: #fdfcf6;
      background-image:
        linear-gradient(to right, rgba(148, 163, 184, 0.22) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(148, 163, 184, 0.22) 1px, transparent 1px);
      background-size: 24px 24px;
    }
    .sn-header {
      border: 3px solid #991b1b;
      border-radius: 12px;
      background: #ffffff;
      padding: 12px 18px;
      margin-bottom: 12px;
    }
    .sn-meta-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: 'Gemunu Libre', 'Patrick Hand', sans-serif;
      font-size: 14.5px;
      font-weight: 700;
      color: #1e3a8a;
      margin-bottom: 6px;
    }
    .sn-pill {
      background: #e0f2fe;
      border: 1.6px solid #0284c7;
      border-radius: 999px;
      padding: 1px 12px;
      color: #0369a1;
    }
    .sn-title-row {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 10px;
    }
    .sn-main-title {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 33px;
      font-weight: 800;
      color: #c80000;
      background: #fff200;
      padding: 2px 14px 3px;
      border-radius: 6px;
      border-left: 5px solid #c80000;
      line-height: 1.16;
    }
    .sn-en {
      font-family: 'Patrick Hand', sans-serif;
      font-size: 18px;
      color: #4338ca;
      font-weight: 700;
    }
    .sn-overview {
      margin-top: 8px;
      padding: 7px 12px;
      background: #fefce8;
      border-left: 4px solid #ca8a04;
      border-radius: 6px;
      font-size: 15.5px;
      font-weight: 600;
      line-height: 1.5;
      color: #1e293b;
    }

    .sn-sec {
      border: 2.2px solid #dc2626;
      border-radius: 11px;
      margin-bottom: 12px;
      overflow: hidden;
      break-inside: avoid-page;
    }
    .sn-sec-head {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 7px 14px;
      border-bottom: 2px solid #dc2626;
      break-after: avoid;
    }
    .sn-sec-num {
      min-width: 30px;
      height: 30px;
      border-radius: 8px;
      color: #ffffff;
      font-family: 'Patrick Hand', sans-serif;
      font-size: 18px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .sn-sec-titles { flex: 1; }
    .sn-sec-title {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 22px;
      font-weight: 800;
      line-height: 1.2;
    }
    .sn-sec-sum {
      font-size: 14px;
      font-weight: 600;
      color: #334155;
      margin-top: 1px;
    }
    .sn-pg-pill {
      font-family: 'Gemunu Libre', sans-serif;
      font-size: 13px;
      font-weight: 700;
      background: #ffffff;
      border: 1.5px solid #475569;
      border-radius: 999px;
      padding: 1px 10px;
      color: #1e293b;
      white-space: nowrap;
    }
    .sn-sec-body {
      padding: 9px 14px 11px;
    }
    .sn-body-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 12px;
      align-items: start;
    }
    .sn-body-grid.with-diag {
      grid-template-columns: 1fr 245px;
    }
    .sn-subtopic {
      margin-bottom: 8px;
      break-inside: avoid;
    }
    .sn-subtopic:last-child { margin-bottom: 0; }
    .sn-subhead {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 18.5px;
      font-weight: 800;
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 4px;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .sn-pts {
      margin: 0;
      padding-left: 20px;
      font-size: 15.2px;
      font-weight: 600;
      line-height: 1.52;
      color: #1e293b;
    }
    .sn-pts li { margin-bottom: 3.5px; }

    .sn-diag-box {
      background: #ffffff;
      border: 1.8px solid #64748b;
      border-radius: 9px;
      padding: 7px;
      text-align: center;
      break-inside: avoid;
    }
    .sn-diag-box img {
      max-width: 100%;
      max-height: 240px;
      object-fit: contain;
      display: block;
      margin: 0 auto;
    }
    .sn-diag-cap {
      margin-top: 5px;
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 13px;
      font-weight: 700;
      color: #7f1d1d;
    }

    .sn-tbl-wrap {
      margin-top: 9px;
      break-inside: avoid;
    }
    .sn-tbl-cap {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 16px;
      font-weight: 800;
      color: #1e3a8a;
      margin-bottom: 4px;
    }
    table.sn-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14.2px;
      background: #ffffff;
      border: 1.8px solid #1e293b;
    }
    table.sn-table th, table.sn-table td {
      border: 1.2px solid #475569;
      padding: 5px 8px;
      vertical-align: top;
      line-height: 1.44;
    }
    table.sn-table th {
      background: #e2e8f0;
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 15.5px;
      font-weight: 800;
      color: #0f172a;
      text-align: left;
    }
    .sn-chain-box {
      margin-top: 8px;
      background: #ffffff;
      border: 1.6px dashed #dc2626;
      border-radius: 8px;
      padding: 6px 10px;
      break-inside: avoid;
    }
    .sn-chain-lbl {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 15px;
      font-weight: 800;
      color: #b91c1c;
      margin-bottom: 4px;
    }
    .sn-chain-items {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
    }
    .sn-chain-pill {
      background: #fef2f2;
      border: 1.4px solid #f87171;
      border-radius: 7px;
      padding: 2px 9px;
      font-size: 14.2px;
      font-weight: 700;
      color: #7f1d1d;
    }
    .sn-callouts {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
      break-inside: avoid;
    }
    .sn-mem-card {
      flex: 1;
      min-width: 240px;
      background: #f5f3ff;
      border: 1.6px solid #7c3aed;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 14.2px;
      font-weight: 600;
      color: #4c1d95;
      line-height: 1.42;
    }
    .sn-trap-card {
      flex: 1;
      min-width: 240px;
      background: #fef9c3;
      border: 1.6px solid #ca8a04;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 14.2px;
      font-weight: 600;
      color: #713f12;
      line-height: 1.42;
    }
    .sn-master-mem {
      background: #f5f3ff;
      border: 2.5px solid #6d28d9;
      border-radius: 11px;
      padding: 11px 16px;
      margin-bottom: 12px;
      break-inside: avoid;
    }
    .sn-mm-title {
      font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif;
      font-size: 20px;
      font-weight: 800;
      color: #5b21b6;
      margin-bottom: 6px;
    }
    .sn-master-mem ul {
      margin: 0;
      padding-left: 20px;
      font-size: 15px;
      font-weight: 600;
      color: #3b0764;
      line-height: 1.5;
    }
    .sn-master-mem li { margin-bottom: 4px; }

    .hl { background: #fff200; padding: 0 4px; border-radius: 3px; font-weight: 800; color: #b91c1c; }
    .kw { color: #991b1b; font-weight: 800; }
    .boxed {
      display: inline-block;
      border: 1.8px solid #991b1b;
      border-radius: 5px;
      padding: 0 5px;
      color: #7f1d1d;
      background: #ffffff;
      font-weight: 800;
    }
    ${PAST_PAPER_VAULT_CSS}
  </style>
</head>
<body>
  <div id="sheet">
    <div class="sn-header">
      <div class="sn-meta-bar">
        <span>2027 A/L BIOLOGY • COMPLETE ZERO-OMISSION SHORT NOTE</span>
        <span class="sn-pill">${unitInfo}${pagesCovered ? ` • ${pagesCovered}` : ""}</span>
      </div>
      <div class="sn-title-row">
        <div class="sn-main-title">${title}</div>
        ${titleEn ? `<div class="sn-en">(${titleEn})</div>` : ""}
      </div>
      ${overview ? `<div class="sn-overview">${overview}</div>` : ""}
    </div>

    ${sectionsHtml}
    ${masterMemHtml}
    ${pastPaperVaultHtml}
  </div>
</body>
</html>`;
}

// ============================================================================
// OPTIONAL OVERRIDE LAYOUTS (#poster, #table, #flow) + ESSAY 150-MARK SCHEME
// All support Past Paper Vault on final page!
// ============================================================================
function buildA3EduTalkPosterHtml(data) {
  const title = cleanPlainText(data.title || "ජීව විද්‍යා මනෝ සිතියම");
  const titleEn = cleanPlainText(data.title_en || "");
  const unitInfo = cleanPlainText(data.source_unit || "NIE A/L Biology");
  const definition = formatRichText(data.definition || "");
  const introBranches = Array.isArray(data.intro_branches) ? data.intro_branches : [];
  const sections = Array.isArray(data.sections) ? data.sections : [];

  const cardPalettes = [
    { bg: "#d9f2ff", border: "#38bdf8", headBg: "#0284c7", headText: "#ffffff", subColor: "#0369a1", pillBg: "#bae6fd" },
    { bg: "#fff4b8", border: "#facc15", headBg: "#ca8a04", headText: "#ffffff", subColor: "#9a3412", pillBg: "#fef08a" },
    { bg: "#ffdce8", border: "#f472b6", headBg: "#be185d", headText: "#ffffff", subColor: "#9d174d", pillBg: "#fbcfe8" },
    { bg: "#d6fae5", border: "#34d399", headBg: "#047857", headText: "#ffffff", subColor: "#065f46", pillBg: "#a7f3d0" },
    { bg: "#ece2ff", border: "#a78bfa", headBg: "#6d28d9", headText: "#ffffff", subColor: "#5b21b6", pillBg: "#ddd6fe" },
    { bg: "#ffedd5", border: "#fb923c", headBg: "#c2410c", headText: "#ffffff", subColor: "#9a3412", pillBg: "#fed7aa" }
  ];

  const colClass = sections.length <= 2 ? "cols-2" : sections.length === 4 ? "cols-2" : "cols-3";
  const cardsHtml = sections
    .map((sec, idx) => {
      const pal = cardPalettes[idx % cardPalettes.length];
      const flows = Array.isArray(sec.flows) ? sec.flows : [];
      const flowsHtml = flows
        .map((fl) => {
          const steps = Array.isArray(fl.steps) ? fl.steps : [];
          return `<div class="et-subblock">${fl.heading ? `<div class="et-subhead" style="color:${pal.subColor}"><span class="et-subpill" style="background:${pal.pillBg};">${cleanPlainText(fl.heading)}</span>${SVG_ARROW_INLINE}</div>` : ""}<ul class="et-list">${steps.map((st) => `<li>${formatRichText(st)}</li>`).join("")}</ul></div>`;
        })
        .join("");
      const tipHtml = sec.exam_tip ? `<div class="et-tip">${SVG_STAR}<span><strong>විභාග කරුණ:</strong> ${formatRichText(sec.exam_tip)}</span></div>` : "";
      return `<div class="et-card" style="background:${pal.bg}; border-color:${pal.border};"><div class="et-card-head"><span class="et-num" style="background:${pal.headBg}; color:${pal.headText};">${String(idx + 1).padStart(2, "0")}</span><div class="et-head-texts"><div class="et-card-title" style="color:${pal.subColor};">${cleanPlainText(sec.title || `කොටස ${idx + 1}`)}</div>${sec.subtitle ? `<div class="et-card-sub">${formatRichText(sec.subtitle)}</div>` : ""}</div></div><div class="et-card-body">${flowsHtml}</div>${tipHtml}</div>`;
    })
    .join("");

  let bottomChainItems = [];
  for (const b of introBranches) if (Array.isArray(b.points)) bottomChainItems.push(...b.points);
  if (!bottomChainItems.length && sections.length >= 2) bottomChainItems = sections.map((s) => s.title).filter(Boolean);
  const bottomFlowHtml = bottomChainItems.length
    ? `<div class="et-bottom-strip"><div class="et-bs-label">${introBranches[0]?.label ? cleanPlainText(introBranches[0].label) : "පාඩමේ ප්‍රධාන සාරාංශ පිළිවෙළ"}</div><div class="et-bs-chain">${bottomChainItems.slice(0, 7).map((item, i) => `${i > 0 ? SVG_FLOW_RIGHT : ""}<span class="et-bs-node">${formatRichText(item)}</span>`).join("")}</div></div>`
    : "";

  return `<!DOCTYPE html><html lang="si"><head><meta charset="UTF-8" />${SHARED_FONTS_HEAD}<style>
    @page { margin: 0; } * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; width: 1584px; background: #f5eefc; font-family: 'Yaldevi', 'Patrick Hand', 'Noto Sans Sinhala', sans-serif; color: #1e1b4b; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #sheet { display: block; width: 1584px; min-height: 1116px; padding: 22px 28px 24px; background: linear-gradient(135deg, #f6ecfd 0%, #eef5ff 50%, #fdf2f8 100%); }
    .et-header { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin-bottom: 12px; }
    .et-brand { font-family: 'Patrick Hand', 'Gemunu Libre', sans-serif; font-size: 28px; font-weight: 800; color: #312e81; line-height: 1.05; min-width: 175px; }
    .et-brand small { display: block; font-family: 'Yaldevi', 'Noto Sans Sinhala', sans-serif; font-size: 13.5px; color: #7c3aed; font-weight: 700; }
    .et-title-box { text-align: center; flex: 1; }
    .et-title { display: inline-block; font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 46px; font-weight: 800; color: #1d4ed8; line-height: 1.1; }
    .et-en { font-family: 'Patrick Hand', sans-serif; font-size: 19px; color: #6b21a8; margin-top: 2px; }
    .et-unit { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 18px; font-weight: 700; color: #1e3a8a; background: #ffffff; border: 2.5px solid #6366f1; border-radius: 999px; padding: 5px 18px; white-space: nowrap; }
    .et-def { max-width: 1340px; margin: 0 auto 16px; background: rgba(255,255,255,0.85); border: 2px solid #c4b5fd; border-left: 6px solid #db2777; border-radius: 14px; padding: 9px 18px; font-size: 18.5px; font-weight: 600; line-height: 1.5; text-align: center; }
    .et-grid { display: grid; gap: 16px; align-items: stretch; } .et-grid.cols-2 { grid-template-columns: repeat(2, 1fr); } .et-grid.cols-3 { grid-template-columns: repeat(3, 1fr); }
    .et-card { border: 2.5px solid #38bdf8; border-radius: 20px; padding: 14px 16px; display: flex; flex-direction: column; break-inside: avoid; }
    .et-card-head { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 2px dashed rgba(15,23,42,0.16); }
    .et-num { min-width: 34px; height: 34px; border-radius: 10px; font-family: 'Patrick Hand', sans-serif; font-size: 20px; font-weight: 800; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .et-head-texts { flex: 1; } .et-card-title { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 25px; font-weight: 800; line-height: 1.18; }
    .et-card-sub { font-size: 15.5px; font-weight: 600; color: #334155; margin-top: 2px; }
    .et-card-body { flex: 1; } .et-subblock { background: rgba(255,255,255,0.72); border-radius: 12px; padding: 8px 11px; margin-bottom: 9px; }
    .et-subhead { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin-bottom: 5px; font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 19px; font-weight: 700; }
    .et-subpill { padding: 1px 10px; border-radius: 8px; } .et-list { margin: 0; padding-left: 19px; font-size: 16.5px; font-weight: 500; line-height: 1.5; color: #0f172a; }
    .et-tip { margin-top: 10px; background: #fef9c3; border: 1.8px solid #eab308; border-radius: 10px; padding: 6px 10px; font-size: 15.5px; color: #713f12; display: flex; align-items: flex-start; gap: 4px; }
    .et-bottom-strip { margin-top: 16px; background: rgba(255,255,255,0.88); border: 2.5px solid #ec4899; border-radius: 16px; padding: 10px 18px; break-inside: avoid; }
    .et-bs-label { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 20px; font-weight: 800; color: #be185d; margin-bottom: 6px; }
    .et-bs-chain { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
    .et-bs-node { background: #fdf2f8; border: 1.8px solid #f472b6; border-radius: 10px; padding: 4px 12px; font-size: 16px; font-weight: 600; color: #831843; }
    .hl { background: #fef08a; padding: 0 4px; border-radius: 4px; font-weight: 700; } .kw { color: #be123c; font-weight: 700; }
    .boxed { display: inline-block; border: 1.8px solid #be123c; border-radius: 6px; padding: 0 5px; color: #9f1239; background: #ffffff; font-weight: 700; }
    ${PAST_PAPER_VAULT_CSS}
  </style></head><body><div id="sheet">
    <div class="et-header"><div class="et-brand">A/L Biology<small>Visual Study Poster</small></div><div class="et-title-box"><div class="et-title">${title}</div>${titleEn ? `<div class="et-en">(${titleEn})</div>` : ""}</div><div class="et-unit">${unitInfo}</div></div>
    ${definition ? `<div class="et-def">${definition}</div>` : ""}
    <div class="et-grid ${colClass}">${cardsHtml}</div>
    ${bottomFlowHtml}
    ${renderPastPaperVaultHtml(data.past_papers, data.title)}
  </div></body></html>`;
}

function buildA3MatrixHtml(data) {
  const title = cleanPlainText(data.title || "ජීව විද්‍යා සංසන්දනාත්මක වගුව");
  const titleEn = cleanPlainText(data.title_en || "");
  const unitInfo = cleanPlainText(data.source_unit || "NIE A/L Biology");
  const definition = formatRichText(data.definition || "");
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const rowTints = [
    { headBg: "#c7d2fe", accent: "#312e81", cellBg: "#f5f7ff" },
    { headBg: "#a7f3d0", accent: "#065f46", cellBg: "#f0fdf7" },
    { headBg: "#fef08a", accent: "#854d0e", cellBg: "#fefce8" },
    { headBg: "#fbcfe8", accent: "#9d174d", cellBg: "#fdf2f8" },
    { headBg: "#bae6fd", accent: "#075985", cellBg: "#f0f9ff" },
    { headBg: "#ddd6fe", accent: "#5b21b6", cellBg: "#f5f3ff" }
  ];
  let maxFlows = 1;
  for (const s of sections) maxFlows = Math.max(maxFlows, Array.isArray(s.flows) ? s.flows.length : 0);
  const colSlots = Math.min(Math.max(maxFlows, 1), 5);
  const rowsHtml = sections
    .map((sec, sIdx) => {
      const pal = rowTints[sIdx % rowTints.length];
      const flows = Array.isArray(sec.flows) ? sec.flows : [];
      const cells = [];
      for (let c = 0; c < colSlots; c++) {
        const fl = flows[c];
        if (!fl) break;
        const steps = Array.isArray(fl.steps) ? fl.steps : [];
        const span = c === flows.length - 1 && flows.length < colSlots ? colSlots - c : 1;
        cells.push(`<td class="mx-cell" ${span > 1 ? `colspan="${span}"` : ""} style="background:${pal.cellBg};">${fl.heading ? `<div class="mx-cell-head" style="color:${pal.accent}">${cleanPlainText(fl.heading)}</div>` : ""}<ul class="mx-list">${steps.map((st) => `<li>${formatRichText(st)}</li>`).join("")}</ul></td>`);
        if (span > 1) break;
      }
      return `<tr class="mx-row"><th class="mx-row-head" style="background:${pal.headBg}; color:${pal.accent};"><div class="mx-rh-num">${String(sIdx + 1).padStart(2, "0")}</div><div class="mx-rh-title">${cleanPlainText(sec.title || "")}</div>${sec.subtitle ? `<div class="mx-rh-sub">${formatRichText(sec.subtitle)}</div>` : ""}</th>${cells.join("")}</tr>${sec.exam_tip ? `<tr><td colspan="${colSlots + 1}" class="mx-tip-banner">${SVG_STAR}<strong>විභාග කරුණ:</strong> ${formatRichText(sec.exam_tip)}</td></tr>` : ""}`;
    })
    .join("");
  return `<!DOCTYPE html><html lang="si"><head><meta charset="UTF-8" />${SHARED_FONTS_HEAD}<style>
    @page { margin: 0; } * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; width: 1584px; background: #f8f5ff; font-family: 'Yaldevi', 'Patrick Hand', 'Noto Sans Sinhala', sans-serif; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #sheet { display: block; width: 1584px; min-height: 1116px; padding: 20px 26px 22px; background: linear-gradient(135deg, #f8f4ff 0%, #f0f9ff 100%); }
    .mx-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 3.5px solid #1e3a8a; padding-bottom: 10px; margin-bottom: 12px; }
    .mx-title { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 40px; font-weight: 800; color: #1e1b4b; }
    .mx-en { font-family: 'Patrick Hand', sans-serif; font-size: 18px; color: #4338ca; }
    .mx-unit { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 17px; font-weight: 700; color: #1e3a8a; background: #fff; border: 2.5px solid #0284c7; border-radius: 999px; padding: 5px 16px; }
    .mx-def { background: #fff; border: 2px solid #bfdbfe; border-left: 6px solid #2563eb; padding: 8px 16px; font-size: 17.5px; font-weight: 600; margin-bottom: 12px; border-radius: 10px; }
    table.mx-table { width: 100%; border-collapse: collapse; border: 2.5px solid #1e293b; table-layout: fixed; background: #fff; }
    .mx-row { break-inside: avoid; } .mx-row-head { width: 225px; border: 1.8px solid #1e293b; padding: 10px 12px; text-align: left; vertical-align: top; }
    .mx-rh-num { display: inline-block; font-family: 'Patrick Hand', sans-serif; font-size: 16px; font-weight: 800; background: rgba(255,255,255,0.85); border-radius: 6px; padding: 0 7px; margin-bottom: 4px; }
    .mx-rh-title { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 22px; font-weight: 800; }
    .mx-rh-sub { margin-top: 4px; font-size: 14.5px; font-weight: 600; color: #1e293b; }
    .mx-cell { border: 1.6px solid #334155; padding: 9px 12px; vertical-align: top; }
    .mx-cell-head { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 19px; font-weight: 800; border-bottom: 1.8px dashed rgba(30,41,59,0.25); padding-bottom: 3px; margin-bottom: 6px; }
    .mx-list { margin: 0; padding-left: 18px; font-size: 16px; font-weight: 500; line-height: 1.48; }
    .mx-tip-banner { border: 1.6px solid #334155; background: #fef9c3; padding: 5px 12px; font-size: 15.5px; color: #713f12; }
    .hl { background: #fef08a; padding: 0 4px; border-radius: 3px; font-weight: 700; } .kw { color: #be123c; font-weight: 700; }
    .boxed { display: inline-block; border: 1.6px solid #be123c; border-radius: 5px; padding: 0 5px; color: #9f1239; background: #fff; font-weight: 700; }
    ${PAST_PAPER_VAULT_CSS}
  </style></head><body><div id="sheet">
    <div class="mx-top"><div><div class="mx-title">${title}</div>${titleEn ? `<div class="mx-en">${titleEn}</div>` : ""}</div><div class="mx-unit">${unitInfo}</div></div>
    ${definition ? `<div class="mx-def">${definition}</div>` : ""}
    <table class="mx-table"><tbody>${rowsHtml}</tbody></table>
    ${renderPastPaperVaultHtml(data.past_papers, data.title)}
  </div></body></html>`;
}

function buildA3FlowchartHtml(data) {
  const title = cleanPlainText(data.title || "ජීව විද්‍යා ක්‍රියාවලි සටහන");
  const titleEn = cleanPlainText(data.title_en || "");
  const unitInfo = cleanPlainText(data.source_unit || "NIE A/L Biology");
  const definition = formatRichText(data.definition || "");
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const lanePalettes = [
    { headBg: "#fde6dc", headText: "#9a3412", arrow: "#dc2626", stepBgs: ["#fff7ed", "#fef0a6", "#cdf5ea", "#e0f2fe"] },
    { headBg: "#dbeafe", headText: "#1e3a8a", arrow: "#1d4ed8", stepBgs: ["#eff6ff", "#fef0a6", "#dcfce7", "#fae8ff"] },
    { headBg: "#dcfce7", headText: "#14532d", arrow: "#059669", stepBgs: ["#f0fdf4", "#fef0a6", "#e0f2fe", "#fde6dc"] },
    { headBg: "#fae8ff", headText: "#6b21a8", arrow: "#7c3aed", stepBgs: ["#faf5ff", "#fef0a6", "#cdf5ea", "#ffedd5"] }
  ];
  const renderLane = (sec, idx) => {
    const pal = lanePalettes[idx % lanePalettes.length];
    const flows = Array.isArray(sec.flows) ? sec.flows : [];
    const stages = flows
      .map((fl, fIdx) => `${fIdx > 0 ? makeBlockDownArrow(pal.arrow) : ""}<div class="fl-stage" style="background:${pal.stepBgs[fIdx % pal.stepBgs.length]};">${fl.heading ? `<div class="fl-stage-head" style="color:${pal.headText}">${cleanPlainText(fl.heading)}</div>` : ""}<ul class="fl-list">${(Array.isArray(fl.steps) ? fl.steps : []).map((st) => `<li>${formatRichText(st)}</li>`).join("")}</ul></div>`)
      .join("");
    return `<div class="fl-lane"><div class="fl-lane-head" style="background:${pal.headBg}; color:${pal.headText}; border-color:${pal.arrow};"><div class="fl-lh-title">${cleanPlainText(sec.title || "")}</div>${sec.subtitle ? `<div class="fl-lh-sub">${formatRichText(sec.subtitle)}</div>` : ""}</div>${makeBlockDownArrow(pal.arrow)}<div>${stages}${sec.exam_tip ? `<div class="fl-tip">${SVG_STAR}<span>${formatRichText(sec.exam_tip)}</span></div>` : ""}</div></div>`;
  };
  return `<!DOCTYPE html><html lang="si"><head><meta charset="UTF-8" />${SHARED_FONTS_HEAD}<style>
    @page { margin: 0; } * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; width: 1584px; background: #f3effa; font-family: 'Yaldevi', 'Patrick Hand', 'Noto Sans Sinhala', sans-serif; color: #18181b; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #sheet { display: block; width: 1584px; min-height: 1116px; padding: 22px 28px 24px; background: linear-gradient(180deg, #f4effb 0%, #eef2fb 100%); }
    .fl-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 10px; }
    .fl-title { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 42px; font-weight: 800; color: #1e1b4b; }
    .fl-en { font-family: 'Patrick Hand', sans-serif; font-size: 18px; color: #4c1d95; }
    .fl-unit { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 17px; font-weight: 700; color: #312e81; background: #fff; border: 2px solid #6366f1; border-radius: 999px; padding: 5px 16px; }
    .fl-trigger-hub { max-width: 1180px; margin: 0 auto 14px; background: #fff; border: 2.5px dashed #dc2626; border-radius: 18px; padding: 9px 20px; text-align: center; font-size: 18px; font-weight: 600; }
    .fl-lanes { display: grid; grid-template-columns: repeat(${Math.min(Math.max(sections.length, 1), 3)}, 1fr); gap: 18px; align-items: start; }
    .fl-lane { background: rgba(255,255,255,0.72); border: 2px solid #cbd5e1; border-radius: 18px; padding: 12px; break-inside: avoid; }
    .fl-lane-head { border: 2.5px solid #1d4ed8; border-radius: 14px; padding: 8px 14px; text-align: center; }
    .fl-lh-title { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 23px; font-weight: 800; }
    .fl-lh-sub { font-size: 15px; font-weight: 600; margin-top: 3px; color: #1f2937; }
    .flow-down-arrow { text-align: center; line-height: 0; margin: 4px 0; }
    .fl-stage { border: 1.8px solid rgba(15,23,42,0.14); border-radius: 14px; padding: 9px 12px; }
    .fl-stage-head { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 19.5px; font-weight: 800; margin-bottom: 4px; }
    .fl-list { margin: 0; padding-left: 18px; font-size: 16.5px; font-weight: 500; line-height: 1.48; }
    .fl-tip { margin-top: 10px; background: #bae6fd; border: 1.8px solid #0284c7; border-radius: 12px; padding: 7px 11px; font-size: 15.5px; color: #0c4a6e; display: flex; gap: 4px; }
    .hl { background: #fef08a; padding: 0 4px; border-radius: 4px; font-weight: 700; } .kw { color: #b91c1c; font-weight: 700; }
    .boxed { display: inline-block; border: 1.8px solid #b91c1c; border-radius: 6px; padding: 0 5px; color: #991b1b; background: #fff; font-weight: 700; }
    ${PAST_PAPER_VAULT_CSS}
  </style></head><body><div id="sheet">
    <div class="fl-header"><div><div class="fl-title">${title}</div>${titleEn ? `<div class="fl-en">(${titleEn})</div>` : ""}</div><div class="fl-unit">${unitInfo}</div></div>
    ${definition ? `<div class="fl-trigger-hub">${definition}</div>` : ""}
    <div class="fl-lanes">${sections.map(renderLane).join("")}</div>
    ${renderPastPaperVaultHtml(data.past_papers, data.title)}
  </div></body></html>`;
}

function buildA4EssayPointsHtml(data) {
  const title = cleanPlainText(data.title || "ජීව විද්‍යා රචනා පිළිතුරු සැලැස්ම");
  const unitInfo = cleanPlainText(data.source_unit || "NIE A/L Biology Resource Book");
  const totalMarks = cleanPlainText(data.total_marks || "150");
  const marksPerPoint = cleanPlainText(data.marks_per_point || "4");
  const introGuide = formatRichText(data.intro_guide || "");
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const diagramChecklist = Array.isArray(data.diagram_checklist) ? data.diagram_checklist : [];
  const examinerTips = Array.isArray(data.examiner_tips) ? data.examiner_tips : [];

  let pointCounter = 0;
  const sectionsHtml = sections
    .map((sec, sIdx) => {
      const pts = Array.isArray(sec.points) ? sec.points : [];
      const rows = pts
        .map((pt) => {
          pointCounter++;
          const text = typeof pt === "string" ? pt : pt.point || "";
          const marks = typeof pt === "object" && pt.marks ? pt.marks : marksPerPoint;
          return `<div class="pt-row"><span class="pt-num">${String(pointCounter).padStart(2, "0")}</span><div class="pt-text">${formatRichText(text)}</div><span class="pt-mark">${esc(marks)} ලකුණු</span></div>`;
        })
        .join("");
      return `<section class="essay-sec"><div class="es-head"><span class="es-idx">${sIdx + 1}</span><span class="es-title">${cleanPlainText(sec.heading || `කොටස ${sIdx + 1}`)}</span>${sec.section_marks ? `<span class="es-marks">${cleanPlainText(sec.section_marks)}</span>` : ""}</div><div class="es-body">${rows}</div></section>`;
    })
    .join("");

  const diagHtml = diagramChecklist.length
    ? `<section class="diag-panel"><div class="dp-title">රචනාවට ඇඳිය යුතු නම් කළ රූපසටහන (Diagram Marks Checklist)</div><ul class="dp-list">${diagramChecklist.map((l) => `<li>${formatRichText(l)}</li>`).join("")}</ul></section>`
    : "";
  const tipsHtml = examinerTips.length
    ? `<section class="tips-panel"><div class="tips-head">${SVG_STAR} විභාග පරීක්ෂක උපදෙස් (150/150 ගන්න මතක තියාගන්න)</div><ul>${examinerTips.map((t) => `<li>${formatRichText(t)}</li>`).join("")}</ul></section>`
    : "";

  return `<!DOCTYPE html><html lang="si"><head><meta charset="UTF-8" />${SHARED_FONTS_HEAD}<style>
    @page { size: A4 portrait; margin: 8mm 8mm 12mm 8mm; } * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; width: 100%; background: #fdfcf7; font-family: 'Yaldevi', 'Patrick Hand', 'Noto Sans Sinhala', sans-serif; color: #18181b; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #sheet { display: block; width: 100%; max-width: 1020px; margin: 0 auto; padding: 12px 18px 20px; background: #fdfcf7; }
    .essay-header { border: 2.5px solid #1e3a8a; border-radius: 14px; background: #eff6ff; padding: 14px 20px; margin-bottom: 14px; }
    .eh-top { display: flex; justify-content: space-between; font-family: 'Gemunu Libre', 'Patrick Hand', sans-serif; font-size: 15.5px; color: #1e40af; margin-bottom: 4px; }
    .eh-title { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 30px; font-weight: 800; color: #991b1b; line-height: 1.2; }
    .eh-pills { margin-top: 8px; display: flex; gap: 10px; flex-wrap: wrap; }
    .eh-pill { background: #fff; border: 1.8px solid #1e3a8a; border-radius: 999px; padding: 2px 14px; font-size: 14.5px; font-weight: 700; color: #1e3a8a; }
    .intro-box { background: #fef9c3; border-left: 4px solid #ca8a04; border-radius: 8px; padding: 8px 14px; font-size: 16px; font-weight: 600; margin-bottom: 14px; }
    .essay-sec { background: #fff; border: 2px solid #cbd5e1; border-radius: 12px; margin-bottom: 13px; overflow: hidden; break-inside: avoid; }
    .es-head { background: #f1f5f9; border-bottom: 2px solid #cbd5e1; padding: 8px 14px; display: flex; align-items: center; gap: 10px; }
    .es-idx { width: 27px; height: 27px; border-radius: 8px; background: #991b1b; color: #fff; font-weight: 700; font-size: 16px; display: flex; align-items: center; justify-content: center; }
    .es-title { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 20.5px; font-weight: 800; color: #0f172a; flex: 1; }
    .es-marks { background: #dbeafe; color: #1e3a8a; font-size: 14px; font-weight: 700; padding: 2px 12px; border-radius: 999px; }
    .es-body { padding: 6px 12px; }
    .pt-row { display: flex; align-items: flex-start; gap: 10px; padding: 6px 4px; border-bottom: 1px dashed #e2e8f0; }
    .pt-row:last-child { border-bottom: none; }
    .pt-num { min-width: 27px; height: 23px; border-radius: 6px; background: #fef2f2; border: 1.5px solid #dc2626; color: #b91c1c; font-weight: 700; font-size: 14px; display: flex; align-items: center; justify-content: center; margin-top: 2px; }
    .pt-text { flex: 1; font-size: 16px; font-weight: 500; line-height: 1.5; }
    .pt-mark { font-size: 13.5px; font-weight: 700; color: #047857; background: #ecfdf5; border: 1.5px solid #10b981; padding: 1px 9px; border-radius: 6px; white-space: nowrap; }
    .diag-panel { background: #f0fdfa; border: 2px solid #0f766e; border-radius: 12px; padding: 12px 16px; margin-bottom: 14px; break-inside: avoid; }
    .dp-title { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 20px; font-weight: 800; color: #0f766e; margin-bottom: 6px; }
    .dp-list { margin: 0; padding-left: 20px; columns: 2; column-gap: 24px; font-size: 15.5px; font-weight: 500; line-height: 1.5; }
    .tips-panel { background: #fefce8; border: 2px solid #ca8a04; border-radius: 12px; padding: 12px 16px; break-inside: avoid; }
    .tips-head { font-family: 'Gemunu Libre', 'Noto Sans Sinhala', sans-serif; font-size: 19.5px; font-weight: 800; color: #854d0e; margin-bottom: 6px; }
    .tips-panel ul { margin: 0; padding-left: 18px; font-size: 15.5px; font-weight: 500; line-height: 1.5; color: #713f12; }
    .hl { background: #fef08a; padding: 0 4px; border-radius: 4px; font-weight: 700; } .kw { color: #b91c1c; font-weight: 700; }
    .boxed { display: inline-block; border: 1.8px solid #b91c1c; border-radius: 5px; padding: 0 5px; color: #991b1b; background: #fff5f5; font-weight: 700; }
    ${PAST_PAPER_VAULT_CSS}
  </style></head><body><div id="sheet">
    <div class="essay-header"><div class="eh-top"><span>G.C.E. A/L BIOLOGY • ESSAY MARKING SCHEME</span><span>${unitInfo}</span></div><div class="eh-title">${title}</div><div class="eh-pills"><span class="eh-pill">මුළු ලකුණු: ${totalMarks}</span><span class="eh-pill">මුළු කරුණු: ${pointCounter}</span><span class="eh-pill">NIE Zero-Error Verified</span></div></div>
    ${introGuide ? `<div class="intro-box"><strong>රචනා සැලැස්ම:</strong> ${introGuide}</div>` : ""}
    ${sectionsHtml}${diagHtml}${tipsHtml}
    ${renderPastPaperVaultHtml(data.past_papers, data.title)}
  </div></body></html>`;
}

// ============================================================================
// DYNAMIC MULTI-PAGE PDF + HD PAGE-1 PREVIEW ENGINE (v8.2)
// ============================================================================
const EXAM_MODES = new Set(["exam_mcq", "exam_seq", "exam_essay", "exam_marking", "unit_pp_pack"]);
const A3_WIDE_LAYOUTS = new Set(["matrix", "flowchart", "edutalk_poster"]);

async function renderOutputs(html, mode, chosenLayout) {
  const packUrl = getChromiumPackUrl();
  const executablePath = await chromium.executablePath(packUrl);
  const launchArgs =
    typeof puppeteer.defaultArgs === "function"
      ? await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" })
      : [...chromium.args, "--hide-scrollbars"];

  const isWideA3 = mode === "map" && A3_WIDE_LAYOUTS.has(chosenLayout);
  const isExam = EXAM_MODES.has(mode);
  const vpWidth = isWideA3 ? 1584 : isExam ? 820 : 1020;
  const vpHeight = isWideA3 ? 1116 : isExam ? 1160 : 1440;

  const browser = await puppeteer.launch({
    args: launchArgs,
    defaultViewport: { width: vpWidth, height: vpHeight, deviceScaleFactor: 2 },
    executablePath,
    headless: "shell"
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle2", timeout: 30000 });

    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 4500))]);
      }
    });

    const dims = await page.evaluate(() => {
      const s = document.getElementById("sheet");
      return {
        width: s ? Math.ceil(s.scrollWidth) : 1020,
        height: s ? Math.ceil(s.scrollHeight) : 1440
      };
    });

    // Crisp Page-1 preview JPEG for instant WhatsApp preview
    const previewClipH = isExam ? Math.min(dims.height, 1180) : Math.min(dims.height, 1480);
    await page.setViewport({ width: vpWidth, height: previewClipH, deviceScaleFactor: 1.75 });

    const previewBuffer = Buffer.from(
      await page.screenshot({
        type: "jpeg",
        quality: 90,
        clip: { x: 0, y: 0, width: vpWidth, height: previewClipH }
      })
    );

    await page.emulateMediaType("screen");

    let pdfBuffer;
    if (isWideA3) {
      pdfBuffer = Buffer.from(
        await page.pdf({
          width: "420mm",
          height: "297mm",
          printBackground: true,
          preferCSSPageSize: false,
          margin: { top: "4mm", right: "4mm", bottom: "6mm", left: "4mm" }
        })
      );
    } else if (isExam) {
      pdfBuffer = Buffer.from(
        await page.pdf({
          format: "A4",
          printBackground: true,
          preferCSSPageSize: false,
          displayHeaderFooter: true,
          headerTemplate: "<div></div>",
          footerTemplate:
            '<div style="width:100%;font-family:Times New Roman,serif;font-size:9px;color:#333;padding:0 14mm;display:flex;justify-content:space-between;border-top:0.5px solid #bbb;padding-top:3px;"><span>G.C.E. (A/L) Biology — 09</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
          margin: { top: "12mm", right: "12mm", bottom: "15mm", left: "12mm" }
        })
      );
    } else {
      // Dynamic Multi-Page A4 Portrait (uses as many pages as content requires — ZERO clipping!)
      pdfBuffer = Buffer.from(
        await page.pdf({
          format: "A4",
          printBackground: true,
          preferCSSPageSize: false,
          displayHeaderFooter: true,
          headerTemplate: "<div></div>",
          footerTemplate:
            '<div style="width:100%;font-family:sans-serif;font-size:8.5px;color:#475569;padding:0 10mm;display:flex;justify-content:space-between;"><span>2027 A/L Biology Smart Study Hub • NIE Verified</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
          margin: { top: "7mm", right: "6mm", bottom: "11mm", left: "6mm" }
        })
      );
    }

    return { previewBuffer, pdfBuffer };
  } finally {
    await browser.close();
  }
}

function getSampleData(kind) {
  if (kind === "grid" || kind === "edutalk") {
    return {
      title: "ඌනන විභාජනය",
      title_en: "Meiosis — Nuclear & Cell Division",
      source_unit: "Unit 02 • NIE Resource Book",
      pages_covered: "පිටු 48–52",
      definition: "ලිංගික ප්‍රජනනය සිදු කරන ජීවීන්ගේ ==ද්විගුණ (2n)== මාතෘ න්‍යෂ්ටියකින් ප්‍රවේණිකව සර්වසම නොවන ==ඒකගුණ (n)== දුහිතෘ න්‍යෂ්ටි 4ක් සාදන න්‍යෂ්ටි විභාජන ක්‍රමයයි.",
      intro_branches: [
        { label: "අන්තර් කලාව", points: ["G1 -> S (DNA ප්‍රතිවලිත වේ) -> G2", "ඌනනය I (වර්ණදේහ අඩක් වේ)", "ඌනනය II (අනූනනයට සමාන වේ)"] }
      ],
      sections: [
        {
          title: "ඌනනය 01 — ප්‍රාක් කලාව I",
          subtitle: "වැදගත්ම හා දීර්ඝතම අවධියයි",
          flows: [
            { heading: "වර්ණදේහ වලට වෙන දේ", steps: ["වර්ණදේහ ඝනීභවනය වී දිස්වේ", "==උපාගම පට සංකීර්ණය== සෑදී සමජාත වර්ණදේහ යුගලනය (උපාගමය) වේ"] },
            { heading: "අවතරණය (Crossing Over)", steps: ["සහෝදර නොවන වර්ණදේහාංශ අතර DNA කොටස් හුවමාරු වේ", "අවතරණය සිදු වූ ස්ථාන [[මංසල]] ලෙස පෙනේ"] }
          ],
          memory_hack: "ප්‍රාක් -> යෝග -> වියෝග -> අන්ත = 'ප්‍රායෝගික වියෝග අන්තය!'",
          exam_tip: "ප්‍රවේණික විවිධත්වයට අවතරණය + ස්වාධීන සංයෝජනය ප්‍රධාන වේ."
        }
      ],
      memory_hacks: ["ඌනනය I = සමජාත වර්ණදේහ වෙන් වේ | ඌනනය II = සහෝදර වර්ණදේහාංශ වෙන් වේ"],
      past_papers: {
        years_range: "2019 – 2026",
        mcqs: [{ year: "2021", q_no: "08", question: "අවතරණය සිදු වන්නේ කුමන අවධියේදීද?", options: ["ප්‍රාක් කලාව I", "යෝග කලාව I", "වියෝග කලාව I", "ප්‍රාක් කලාව II", "අන්ත කලාව I"], answer: "1", explanation: "ප්‍රාක් කලාව I හිදී සමජාත වර්ණදේහ යුගලේ සහෝදර නොවන වර්ණදේහාංශ අතර සිදු වේ." }],
        seqs: [{ year: "2022", q_no: "1", question: "උපාගමය සහ මංසල අතර වෙනස සඳහන් කරන්න.", answer: "උපාගමය යනු සමජාත වර්ණදේහ යුගලනය වීමයි; මංසල යනු අවතරණය සිදු වූ ස්ථානයි." }],
        essays: []
      }
    };
  }
  return getSampleData("grid");
}

// ============================================================================
// MAIN HTTP HANDLER (v8.2)
// ============================================================================
export default async function handler(req, res) {
  if (req.method === "GET") {
    if (req.query && req.query.health === "1") {
      return res.status(200).json({
        ok: true,
        version: "v8.3-zero-latex-bio-essay-grid-multipage-notes",
        modes: ["map", "note", "essay", "exam_mcq", "exam_seq", "exam_essay", "exam_marking", "unit_pp_pack"],
        defaultMapLayout: "bio_essay_grid",
        node: process.version,
        arch: process.arch
      });
    }

    const t = req.query && req.query.test;
    if (t) {
      try {
        const wantPdf = String(t).endsWith("_pdf") || t === "pdf";
        const base = String(t).replace(/_pdf$/, "");
        let html = "";
        let renderMode = "map";
        let layout = "bio_essay_grid";
        let fname = "Bio_Output.pdf";

        if (base === "exam_mcq") { renderMode = "exam_mcq"; fname = "Test_MCQ.pdf"; html = buildExamMcqHtml(getExamSampleData("exam_mcq"), []); }
        else if (base === "exam_seq") { renderMode = "exam_seq"; fname = "Test_SEQ.pdf"; html = buildExamSeqHtml(getExamSampleData("exam_seq"), []); }
        else if (base === "exam_essay") { renderMode = "exam_essay"; fname = "Test_Essay.pdf"; html = buildExamEssayHtml(getExamSampleData("exam_essay"), []); }
        else if (base === "exam_marking") { renderMode = "exam_marking"; fname = "Test_Marking.pdf"; html = buildExamMarkingHtml(getExamSampleData("exam_marking")); }
        else if (base === "unit_pp") { renderMode = "unit_pp_pack"; fname = "Test_UnitPP.pdf"; html = buildUnitPastPaperPackHtml(getExamSampleData("unit_pp"), []); }
        else if (base === "note") {
          renderMode = "note"; layout = "note"; fname = "Test_MultiPage_ShortNote.pdf";
          html = buildA4MultiPageShortNoteHtml({
            title: "ප්‍රභාසංශ්ලේෂණය — සම්පූර්ණ කෙටි සටහන",
            title_en: "Photosynthesis (C3 & C4 Pathways)",
            source_unit: "Unit 02 • NIE Resource Book",
            pages_covered: "පිටු 60–74",
            overview: "සූර්ය ආලෝක ශක්තිය රසායනික ශක්තිය බවට පරිවර්තනය කර CO2 හා H2O මගින් ==කාබනික ආහාර== සංශ්ලේෂණය කරන ක්‍රියාවලියයි.",
            sections: [
              {
                title: "ආලෝක ප්‍රතික්‍රියාව (Light-Dependent Reactions)",
                page_ref: "62–65",
                subtopics: [
                  { heading: "රේඛීය ඉලෙක්ට්‍රෝන ප්‍රවාහය", points: ["PS II (P680) සහ PS I (P700) යන ප්‍රභාපද්ධති දෙකම දායක වේ.", "ජලයේ ප්‍රභාවිච්ඡේදනයෙන් O2 නිදහස් වේ -> **ATP** සහ **NADPH** නිපදවේ."] }
                ],
                comparison_table: {
                  caption: "රේඛීය හා චක්‍රීය ඉලෙක්ට්‍රෝන ප්‍රවාහ සංසන්දනය",
                  headers: ["ලක්ෂණය", "රේඛීය ප්‍රවාහය", "චක්‍රීය ප්‍රවාහය"],
                  rows: [["ප්‍රභාපද්ධති", "PS II සහ PS I", "PS I පමණි"], ["ඵල", "ATP, NADPH, O2", "ATP පමණි"]]
                },
                memory_hack: "චක්‍රීය = PS-1 විතරයි = ATP විතරයි!",
                exam_trap: "චක්‍රීය ප්‍රවාහයේදී O2 හෝ NADPH නිපදවන්නේ නැත."
              }
            ],
            master_memory_hacks: ["C3 පළමු ඵලය 3-PGA (3C) | C4 පළමු ඵලය OAA (4C)"],
            past_papers: getSampleData("grid").past_papers
          }, []);
        } else {
          renderMode = "map"; layout = "bio_essay_grid"; fname = "Test_BioEssay_Grid_MindMap.pdf";
          html = buildBioEssayGridMindMapHtml(getSampleData("grid"), []);
        }

        const { previewBuffer, pdfBuffer } = await renderOutputs(html, renderMode, layout);
        if (wantPdf) {
          res.setHeader("Content-Type", "application/pdf");
          res.setHeader("Content-Disposition", `inline; filename="${fname}"`);
          res.setHeader("Cache-Control", "no-store");
          return res.status(200).send(pdfBuffer);
        }
        res.setHeader("Content-Type", "image/jpeg");
        res.setHeader("Cache-Control", "no-store");
        return res.status(200).send(previewBuffer);
      } catch (err) {
        console.error("Test render error:", err);
        return res.status(500).json({ ok: false, error: String(err && err.message ? err.message : err) });
      }
    }

    return res.status(200).json({
      ok: true,
      service: "AL Bio Master Renderer v8.3",
      modes: ["map", "note", "essay", "exam_mcq", "exam_seq", "exam_essay", "exam_marking", "unit_pp_pack"]
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    if (body.secret !== SHARED_SECRET) {
      return res.status(401).json({ ok: false, error: "Unauthorized" });
    }

    const rawMode = String(body.mode || "map").toLowerCase();
    const validModes = new Set(["map", "note", "essay", "exam_mcq", "exam_seq", "exam_essay", "exam_marking", "unit_pp_pack"]);
    const mode = validModes.has(rawMode) ? rawMode : "map";
    const noteData = body.data || {};
    const diagrams = Array.isArray(body.diagrams) ? body.diagrams : [];

    let html = "";
    let chosenLayout = mode;

    if (mode === "exam_mcq") html = buildExamMcqHtml(noteData, diagrams);
    else if (mode === "exam_seq") html = buildExamSeqHtml(noteData, diagrams);
    else if (mode === "exam_essay") html = buildExamEssayHtml(noteData, diagrams);
    else if (mode === "exam_marking") html = buildExamMarkingHtml(noteData);
    else if (mode === "unit_pp_pack") html = buildUnitPastPaperPackHtml(noteData, diagrams);
    else if (mode === "note") html = buildA4MultiPageShortNoteHtml(noteData, diagrams);
    else if (mode === "essay") html = buildA4EssayPointsHtml(noteData);
    else {
      chosenLayout = chooseBestMapLayout(noteData, body.layout || noteData.layout);
      if (chosenLayout === "matrix") html = buildA3MatrixHtml(noteData);
      else if (chosenLayout === "flowchart") html = buildA3FlowchartHtml(noteData);
      else if (chosenLayout === "edutalk_poster") html = buildA3EduTalkPosterHtml(noteData);
      else html = buildBioEssayGridMindMapHtml(noteData, diagrams);
    }

    const { previewBuffer, pdfBuffer } = await renderOutputs(html, mode, chosenLayout);

    return res.status(200).json({
      ok: true,
      mode,
      layout: chosenLayout,
      previewMimeType: "image/jpeg",
      previewBase64: previewBuffer.toString("base64"),
      pdfBase64: pdfBuffer.toString("base64")
    });
  } catch (err) {
    console.error("Render error:", err);
    return res.status(500).json({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
