"""Editable PPTX slide generator for Zhiyin lessons and assignments (zero AI cost)."""
import io
import math
import re
from collections import Counter
from datetime import datetime
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

FONT = "Noto Sans CJK SC"
THEMES = {
    "blue": {
        "name": "简约蓝白",
        "primary": RGBColor(0x1D, 0x4E, 0xD8),
        "dark": RGBColor(0x0F, 0x17, 0x2A),
        "muted": RGBColor(0x47, 0x55, 0x69),
        "bg": RGBColor(0xF8, 0xFA, 0xFC),
        "card": RGBColor(0xFF, 0xFF, 0xFF),
        "tint": RGBColor(0xEF, 0xF6, 0xFF),
        "border": RGBColor(0xBF, 0xDB, 0xFE),
        "accent": RGBColor(0xD9, 0x77, 0x06),
        "accent_bg": RGBColor(0xFF, 0xFB, 0xEB),
    },
    "green": {
        "name": "护眼浅绿",
        "primary": RGBColor(0x0F, 0x76, 0x6E),
        "dark": RGBColor(0x13, 0x4E, 0x4A),
        "muted": RGBColor(0x47, 0x64, 0x60),
        "bg": RGBColor(0xF4, 0xFB, 0xF9),
        "card": RGBColor(0xFF, 0xFF, 0xFF),
        "tint": RGBColor(0xE6, 0xF7, 0xF4),
        "border": RGBColor(0x99, 0xE2, 0xD7),
        "accent": RGBColor(0xB4, 0x53, 0x09),
        "accent_bg": RGBColor(0xFF, 0xF8, 0xEC),
    },
}

SLIDE_W = Inches(13.333)
SLIDE_H = Inches(7.5)


def _theme(name):
    return THEMES.get(name, THEMES["blue"])


def _clean_text(text, max_len=3000):
    s = str(text or "").replace("\r\n", "\n").replace("\r", "\n").strip()
    s = re.sub(r"\n{3,}", "\n\n", s)
    if len(s) > max_len:
        s = s[:max_len].rstrip() + "…"
    return s


def _paginate(text, max_chars=460, max_lines=10):
    """Split long text into readable slide chunks without cutting paragraphs mid-line when possible."""
    s = _clean_text(text, 12000)
    if not s:
        return [""]
    paras = [p.strip() for p in s.split("\n") if p.strip()]
    pages, cur, cur_lines = [], [], 0
    for p in paras:
        est = max(1, math.ceil(len(p) / 42))
        if cur and (cur_lines + est > max_lines or sum(len(x) for x in cur) + len(p) > max_chars):
            pages.append("\n".join(cur))
            cur, cur_lines = [], 0
        if est > max_lines:
            # Break very long paragraph into chunks
            for i in range(0, len(p), max_chars):
                pages.append(p[i:i + max_chars])
        else:
            cur.append(p)
            cur_lines += est
    if cur:
        pages.append("\n".join(cur))
    return pages or [""]


def _new_prs():
    prs = Presentation()
    prs.slide_width = SLIDE_W
    prs.slide_height = SLIDE_H
    return prs


def _set_bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def _rect(slide, x, y, w, h, fill_color=None, border_color=None, rounded=False, border_pt=1.0):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    sh = slide.shapes.add_shape(shape_type, x, y, w, h)
    if rounded:
        sh.adjustments[0] = 0.04
    if fill_color is None:
        sh.fill.background()
    else:
        sh.fill.solid()
        sh.fill.fore_color.rgb = fill_color
    if border_color is None:
        sh.line.fill.background()
    else:
        sh.line.color.rgb = border_color
        sh.line.width = Pt(border_pt)
    return sh


def _text(slide, x, y, w, h, content, size=18, color=None, bold=False, align=PP_ALIGN.LEFT,
          anchor=MSO_ANCHOR.TOP, line_spacing=1.35):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = Pt(4)
    tf.margin_right = Pt(4)
    tf.margin_top = Pt(2)
    tf.margin_bottom = Pt(2)
    lines = str(content or "").split("\n")
    for idx, line in enumerate(lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = line_spacing
        p.space_after = Pt(4 if idx < len(lines) - 1 else 0)
        run = p.add_run()
        run.text = line
        run.font.name = FONT
        run.font.size = Pt(size)
        run.font.bold = bold
        if color is not None:
            run.font.color.rgb = color
    return tb


def _chrome(slide, t, tag, title, page_num, total_pages, mode_label):
    _set_bg(slide, t["bg"])
    # Top accent bar
    _rect(slide, Inches(0), Inches(0), SLIDE_W, Inches(0.1), fill_color=t["primary"])
    # Section tag pill
    _rect(slide, Inches(0.65), Inches(0.4), Inches(2.15), Inches(0.38), fill_color=t["tint"], border_color=t["border"], rounded=True)
    _text(slide, Inches(0.72), Inches(0.41), Inches(2.0), Inches(0.36), tag, size=12, color=t["primary"], bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    # Title
    _text(slide, Inches(0.65), Inches(0.88), Inches(12.0), Inches(0.65), title, size=28, color=t["dark"], bold=True)
    # Footer line & meta
    _rect(slide, Inches(0.65), Inches(6.92), Inches(12.03), Inches(0.018), fill_color=t["border"])
    _text(slide, Inches(0.65), Inches(6.98), Inches(8.0), Inches(0.36), f"知因 · 大学学习空间  |  {mode_label}", size=11, color=t["muted"])
    _text(slide, Inches(10.5), Inches(6.98), Inches(2.18), Inches(0.36), f"{page_num} / {total_pages}", size=11, color=t["muted"], align=PP_ALIGN.RIGHT)


def _notes(slide, text):
    if not text:
        return
    ns = slide.notes_slide
    ns.notes_text_frame.text = _clean_text(text, 4000)


def _cover(prs, t, badge_text, title, subtitle, meta_lines, mode_label):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _set_bg(slide, t["bg"])
    # Left decorative vertical strip
    _rect(slide, Inches(0), Inches(0), Inches(0.32), SLIDE_H, fill_color=t["primary"])
    # Subtle background card on right
    _rect(slide, Inches(8.75), Inches(0.95), Inches(3.85), Inches(5.6), fill_color=t["tint"], border_color=t["border"], rounded=True)
    _text(slide, Inches(9.1), Inches(1.4), Inches(3.15), Inches(0.5), "课堂导航", size=18, color=t["primary"], bold=True)
    nav_text = "\n".join(f"•  {line}" for line in meta_lines)
    _text(slide, Inches(9.1), Inches(2.1), Inches(3.15), Inches(3.8), nav_text, size=14, color=t["dark"], line_spacing=1.7)
    # Badge
    _rect(slide, Inches(0.95), Inches(1.55), Inches(2.6), Inches(0.46), fill_color=t["primary"], rounded=True)
    _text(slide, Inches(1.0), Inches(1.56), Inches(2.5), Inches(0.44), badge_text, size=13, color=RGBColor(0xFF, 0xFF, 0xFF), bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    # Title & subtitle
    _text(slide, Inches(0.95), Inches(2.35), Inches(7.4), Inches(2.1), title, size=38, color=t["dark"], bold=True, line_spacing=1.22)
    _text(slide, Inches(0.95), Inches(4.55), Inches(7.2), Inches(1.0), subtitle, size=18, color=t["muted"], line_spacing=1.45)
    # Footer
    _text(slide, Inches(0.95), Inches(6.55), Inches(7.2), Inches(0.45), f"知因 · 大学学习空间  ·  {mode_label}  ·  {datetime.now().strftime('%Y-%m-%d')}", size=13, color=t["muted"])
    return slide


def _format_due(val):
    s = str(val or "").strip()
    if not s:
        return "未设截止"
    return s.replace("T", " ")[:16]


def _analyze_attempts(attempts, class_total=0, num_filter=None):
    """Aggregate submitted count, wrong student count, and top wrong steps."""
    submitted_ids = {a.get("student") for a in attempts if a.get("student")}
    wrong_ids = set()
    step_counter = Counter()
    cause_counter = Counter()
    step_students = {}
    for a in attempts:
        sid = a.get("student")
        for q in (a.get("items") or []):
            if num_filter is not None and str(q.get("num") or "") != str(num_filter):
                continue
            if q.get("status") != "需订正":
                continue
            if sid:
                wrong_ids.add(sid)
            cause = (q.get("cause") or "未分类错因").strip()
            diag = _clean_text(q.get("diagnosis") or cause, 58)
            qnum = str(q.get("num") or "1")
            cause_counter[cause] += 1
            key = (qnum, cause, diag)
            step_counter[key] += 1
            step_students.setdefault(key, set()).add(sid or id(a))
    top_steps = [
        (qnum, cause, diag, len(step_students[(qnum, cause, diag)]))
        for (qnum, cause, diag), _ in step_counter.most_common(4)
    ]
    return {
        "submitted": len(submitted_ids),
        "class_total": class_total or len(submitted_ids),
        "wrong_students": len(wrong_ids),
        "pending": sum(1 for a in attempts if not a.get("published")),
        "top_steps": top_steps,
        "causes": cause_counter,
    }


def _draw_stats_slide(s, t, stats, is_teacher, heading_note=""):
    """Render submission/error KPI cards and a visual 'top wrong steps' ranking."""
    submitted_val = f"{stats['submitted']} / {stats['class_total']} 人" if stats["class_total"] > stats["submitted"] else f"{stats['submitted']} 人"
    wrong_rate = f"（{round(100 * stats['wrong_students'] / stats['submitted'])}%）" if stats["submitted"] else ""
    cards = [
        ("已提交人数", submitted_val, t["primary"]),
        ("有错题人数", f"{stats['wrong_students']} 人{wrong_rate}" if is_teacher else f"{stats['wrong_students']} 人", t["accent"] if stats["wrong_students"] else t["primary"]),
        ("待复核答卷", f"{stats['pending']} 份", t["dark"]),
    ]
    for i, (lbl, val, col) in enumerate(cards):
        x = Inches(0.65 + i * 4.11)
        _rect(s, x, Inches(1.75), Inches(3.8), Inches(1.42), fill_color=t["card"], border_color=t["border"], rounded=True)
        _text(s, x + Inches(0.28), Inches(1.93), Inches(3.24), Inches(0.36), lbl, size=13, color=t["muted"])
        _text(s, x + Inches(0.28), Inches(2.35), Inches(3.24), Inches(0.62), val, size=27 if len(val) > 7 else 32, color=col, bold=True)

    _rect(s, Inches(0.65), Inches(3.42), Inches(12.03), Inches(3.25), fill_color=t["card"], border_color=t["border"], rounded=True)
    panel_title = "主要出错步骤排行（按出错人数排序）" if is_teacher else "课堂讨论重点"
    _text(s, Inches(0.95), Inches(3.6), Inches(9.0), Inches(0.42), panel_title + (f" · {heading_note}" if heading_note else ""), size=16, color=t["dark"], bold=True)

    if not is_teacher:
        _text(s, Inches(0.95), Inches(4.2), Inches(11.3), Inches(2.1),
              "•  先核对本题的已知条件、定义域与公式适用前提\n•  对照匿名作答片段，找出最容易漏掉或混淆的那一步\n•  完成对照练习后，用自己的话写清解题依据",
              size=17, color=t["dark"], line_spacing=1.65)
        return

    top_steps = stats["top_steps"]
    if not top_steps:
        _text(s, Inches(0.95), Inches(4.5), Inches(11.0), Inches(0.8), "暂无错题步骤记录（学生提交并完成初批后，这里会自动统计高频易错步骤）。", size=16, color=t["muted"])
        return

    max_cnt = max(cnt for *_, cnt in top_steps) or 1
    for i, (qnum, cause, diag, cnt) in enumerate(top_steps):
        y = Inches(4.15 + i * 0.62)
        is_top = (i == 0)
        tag = f"第{qnum}题 · {cause}"
        if is_top:
            _rect(s, Inches(0.95), y + Inches(0.05), Inches(0.08), Inches(0.42), fill_color=t["accent"])
        _text(s, Inches(1.12), y + Inches(0.02), Inches(6.9), Inches(0.28), f"{tag}  {'[最多人出错]' if is_top else ''}", size=12, color=t["accent"] if is_top else t["primary"], bold=True)
        _text(s, Inches(1.12), y + Inches(0.27), Inches(6.9), Inches(0.28), diag, size=12, color=t["dark"])
        # Horizontal bar track + fill
        bar_x, bar_w = Inches(8.25), Inches(3.25)
        _rect(s, bar_x, y + Inches(0.16), bar_w, Inches(0.24), fill_color=t["tint"], rounded=True)
        fill_w = max(Inches(0.32), bar_w * (cnt / max_cnt))
        _rect(s, bar_x, y + Inches(0.16), fill_w, Inches(0.24), fill_color=t["accent"] if is_top else t["primary"], rounded=True)
        _text(s, Inches(11.6), y + Inches(0.1), Inches(0.85), Inches(0.36), f"{cnt} 人", size=13, color=t["dark"], bold=True, align=PP_ALIGN.RIGHT)


def build_lesson_pptx(lesson, task, attempts=None, classname="", class_total=0, theme="blue", mode="teacher"):
    """Build an editable PPTX deck from a Zhiyin lesson document."""
    t = _theme(theme)
    is_teacher = mode == "teacher"
    mode_label = "教师讲评版（含参考答案与错因）" if is_teacher else "学生随堂版（已隐藏答案）"
    title = _clean_text((task or {}).get("title") or "讲评课", 60)
    subject = _clean_text((task or {}).get("subject") or "课程讲评", 20)
    num = str(lesson.get("num") or "1")
    cards = lesson.get("cards") or []
    pair = lesson.get("pair") or {}
    attempts = attempts or []
    stats = _analyze_attempts(attempts, class_total=class_total, num_filter=num)
    if not stats["submitted"] and cards:
        stats["submitted"] = len({c.get("student") for c in cards if c.get("student")})
        stats["class_total"] = max(stats["class_total"], stats["submitted"])
    if not stats["top_steps"] and cards:
        cc = Counter((c.get("cause") or "未标注错因").strip() for c in cards)
        stats["top_steps"] = [(num, c, "讲评卡片标注的共性错因", n) for c, n in cc.most_common(4)]
        stats["wrong_students"] = len({c.get("student") for c in cards if c.get("student")})

    prs = _new_prs()
    # Plan slides: cover, question, overview, cards (2 per slide, max 3 slides), pair, [teacher answers], summary
    shown_cards = cards[:6]
    card_pages = [shown_cards[i:i + 2] for i in range(0, len(shown_cards), 2)] or []
    total = 1 + 1 + 1 + len(card_pages) + 1 + (1 if is_teacher else 0) + 1
    page = 1

    # 1. Cover
    nav = ["原题回顾与审题要点", "提交/错题人数与易错步骤", "典型步骤剖析与追问", "两道对照变式练习"]
    if is_teacher:
        nav.append("参考答案与讲评要点")
    nav.append("课堂小结与订正要求")
    _cover(
        prs, t,
        f"{subject} · 第 {num} 题讲评",
        f"{title}\n典型错例讲评课",
        f"班级：{classname or '本班'}    |    提交：{stats['submitted']} 人    |    有错题：{stats['wrong_students']} 人\n点击「备注」可查看讲解提示",
        nav, mode_label,
    )

    # 2. Original question
    page += 1
    s = prs.slides.add_slide(prs.slide_layouts[6])
    _chrome(s, t, "原题回顾", f"第 {num} 题 · 原题题干", page, total, mode_label)
    _rect(s, Inches(0.65), Inches(1.75), Inches(12.03), Inches(4.7), fill_color=t["card"], border_color=t["border"], rounded=True)
    _rect(s, Inches(0.65), Inches(1.75), Inches(0.14), Inches(4.7), fill_color=t["primary"])
    q_text = _clean_text(lesson.get("question") or (task or {}).get("body") or "（暂无题干）", 1200)
    _text(s, Inches(1.05), Inches(2.15), Inches(11.2), Inches(3.9), q_text, size=20, color=t["dark"], line_spacing=1.55)
    _notes(s, "讲解建议：先让学生通读题干，圈出已知条件与目标结论，再展示下一张学情概览。")

    # 3. Overview with submission / error counts & top wrong steps
    page += 1
    s = prs.slides.add_slide(prs.slide_layouts[6])
    _chrome(s, t, "学情概览", "提交人数、错题人数与主要出错步骤", page, total, mode_label)
    _draw_stats_slide(s, t, stats, is_teacher, heading_note=f"第 {num} 题")

    # 4..K. Anonymized step cards (2 per slide)
    labels = ["示例 A", "示例 B", "示例 C", "示例 D", "示例 E", "示例 F"]
    for p_idx, batch in enumerate(card_pages):
        page += 1
        s = prs.slides.add_slide(prs.slide_layouts[6])
        _chrome(s, t, "典型步骤", f"匿名作答片段剖析（{p_idx * 2 + 1}–{p_idx * 2 + len(batch)}）", page, total, mode_label)
        notes_acc = []
        for j, c in enumerate(batch):
            label = labels[p_idx * 2 + j]
            w = Inches(5.8) if len(batch) == 2 else Inches(12.03)
            x = Inches(0.65 + j * 6.23)
            _rect(s, x, Inches(1.8), w, Inches(4.7), fill_color=t["card"], border_color=t["border"], rounded=True)
            _rect(s, x, Inches(1.8), w, Inches(0.58), fill_color=t["tint"], border_color=t["border"], rounded=False)
            head = f"{label} · {c.get('cause')}" if (is_teacher and c.get("cause")) else label
            _text(s, x + Inches(0.24), Inches(1.88), w - Inches(0.48), Inches(0.42), head, size=15, color=t["primary"], bold=True)
            quote = _clean_text(c.get("quote") or "（无摘录）", 260)
            _text(s, x + Inches(0.26), Inches(2.55), w - Inches(0.52), Inches(1.95), f"作答摘录：\n{quote}", size=15, color=t["dark"], line_spacing=1.45)
            _rect(s, x + Inches(0.26), Inches(4.62), w - Inches(0.52), Inches(1.62), fill_color=t["accent_bg"], border_color=t["border"], rounded=True)
            probe = _clean_text(c.get("probe") or "请说说这一步的依据是什么？", 200)
            _text(s, x + Inches(0.42), Inches(4.75), w - Inches(0.84), Inches(1.38), f"课堂追问：\n{probe}", size=14, color=t["dark"], line_spacing=1.4)
            if is_teacher and c.get("reply"):
                notes_acc.append(f"{label} 学生回应：{c['reply']}")
        if notes_acc:
            _notes(s, "\n\n".join(notes_acc))

    # Pair comparison slide
    page += 1
    s = prs.slides.add_slide(prs.slide_layouts[6])
    _chrome(s, t, "对照练习", "两道变式题：哪一步不同？", page, total, mode_label)
    for idx, (k, tag) in enumerate([("q1", "对照题 1"), ("q2", "对照题 2")]):
        x = Inches(0.65 + idx * 6.23)
        _rect(s, x, Inches(1.85), Inches(5.8), Inches(4.5), fill_color=t["card"], border_color=t["border"], rounded=True)
        _rect(s, x + Inches(0.28), Inches(2.12), Inches(1.5), Inches(0.42), fill_color=t["primary"], rounded=True)
        _text(s, x + Inches(0.32), Inches(2.13), Inches(1.42), Inches(0.4), tag, size=13, color=RGBColor(0xFF, 0xFF, 0xFF), bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
        qt = _clean_text(pair.get(k) or "（教师可在此补充随堂变式题）", 480)
        _text(s, x + Inches(0.3), Inches(2.78), Inches(5.2), Inches(3.2), qt, size=18, color=t["dark"], line_spacing=1.55)
    _notes(s, "建议先让学生独立作答 3–5 分钟，再对比两道题的条件差异。")

    # Teacher-only reference answer slide
    if is_teacher:
        page += 1
        s = prs.slides.add_slide(prs.slide_layouts[6])
        _chrome(s, t, "教师专用", "参考答案与讲评要点", page, total, mode_label)
        _rect(s, Inches(0.65), Inches(1.8), Inches(12.03), Inches(4.65), fill_color=t["card"], border_color=t["border"], rounded=True)
        _rect(s, Inches(0.65), Inches(1.8), Inches(0.14), Inches(4.65), fill_color=t["accent"])
        ans_lines = [
            f"对照题 1 参考答案：{_clean_text(pair.get('key1') or '（未填写）', 200)}",
            f"对照题 2 参考答案：{_clean_text(pair.get('key2') or '（未填写）', 200)}",
            "",
            "讲评说明：",
            _clean_text(pair.get("note") or "引导学生在对比中说明前提条件、公式适用范围与符号变化。", 800),
        ]
        _text(s, Inches(1.05), Inches(2.15), Inches(11.2), Inches(3.95), "\n".join(ans_lines), size=18, color=t["dark"], line_spacing=1.6)
        _notes(s, "本页仅包含在「教师讲评版」中，如向学生投屏或分发，请使用「学生随堂版」。")

    # Summary slide
    page += 1
    s = prs.slides.add_slide(prs.slide_layouts[6])
    _chrome(s, t, "课堂小结", "本节重点与课后任务", page, total, mode_label)
    tips = [
        ("01", "先验条件，再套公式", "遇到易错题时，先写出定义域、前提条件或边界约束。"),
        ("02", "留痕订正，写清原因", "在知因「讲评课」中回应追问，用自己的话解释错在哪里。"),
        ("03", "举一反三，独立复测", "完成两道对照练习后，再尝试同类型变式题巩固。"),
    ]
    for i, (no, head, desc) in enumerate(tips):
        y = Inches(1.9 + i * 1.55)
        _rect(s, Inches(0.65), y, Inches(12.03), Inches(1.25), fill_color=t["card"], border_color=t["border"], rounded=True)
        _text(s, Inches(0.95), y + Inches(0.28), Inches(0.85), Inches(0.65), no, size=26, color=t["primary"], bold=True)
        _text(s, Inches(1.85), y + Inches(0.18), Inches(10.3), Inches(0.45), head, size=19, color=t["dark"], bold=True)
        _text(s, Inches(1.85), y + Inches(0.65), Inches(10.3), Inches(0.42), desc, size=14, color=t["muted"])

    buf = io.BytesIO()
    prs.save(buf)
    buf.seek(0)
    return buf.getvalue()


def build_task_pptx(task, attempts, classname="", class_total=0, theme="blue", mode="teacher"):
    """Build an editable PPTX deck from a Zhiyin assignment/exam task."""
    t = _theme(theme)
    is_teacher = mode == "teacher"
    mode_label = "教师讲评版（含参考答案与学情）" if is_teacher else "学生随堂版（已隐藏答案）"
    title = _clean_text(task.get("title") or "课堂作业", 60)
    subject = _clean_text(task.get("subject") or "课程", 20)
    kind = "独立测验" if task.get("teachingMode") == "exam" else (task.get("kind") or "作业")
    stats = _analyze_attempts(attempts, class_total=class_total)

    body_pages = _paginate(task.get("body") or "（暂无题面）", max_chars=460, max_lines=10)
    ref_text = _clean_text(task.get("reference") or "", 12000)
    ref_pages = _paginate(ref_text, max_chars=460, max_lines=10) if (is_teacher and ref_text) else []

    total = 1 + len(body_pages) + (1 if is_teacher else 0) + len(ref_pages) + 1
    prs = _new_prs()
    page = 1

    nav = ["题面展示与审题要求"]
    if is_teacher:
        nav.append("提交/错题人数与易错步骤")
    if ref_pages:
        nav.append("参考答案与解析要点")
    nav.append("课堂小结与订正提醒")
    _cover(
        prs, t,
        f"{subject} · {kind}",
        title,
        f"班级：{classname or '本班'}    |    截止：{_format_due(task.get('due'))}" + (f"\n已提交：{stats['submitted']} 人    |    有错题：{stats['wrong_students']} 人" if is_teacher else ""),
        nav, mode_label,
    )

    for i, chunk in enumerate(body_pages):
        page += 1
        s = prs.slides.add_slide(prs.slide_layouts[6])
        lbl = f"题面（{i + 1}/{len(body_pages)}）" if len(body_pages) > 1 else "作业题面"
        _chrome(s, t, kind, lbl, page, total, mode_label)
        _rect(s, Inches(0.65), Inches(1.75), Inches(12.03), Inches(4.75), fill_color=t["card"], border_color=t["border"], rounded=True)
        _rect(s, Inches(0.65), Inches(1.75), Inches(0.14), Inches(4.75), fill_color=t["primary"])
        _text(s, Inches(1.05), Inches(2.05), Inches(11.2), Inches(4.2), chunk, size=18, color=t["dark"], line_spacing=1.55)

    if is_teacher:
        page += 1
        s = prs.slides.add_slide(prs.slide_layouts[6])
        _chrome(s, t, "学情概览", "提交人数、错题人数与主要出错步骤", page, total, mode_label)
        _draw_stats_slide(s, t, stats, is_teacher)

    for i, chunk in enumerate(ref_pages):
        page += 1
        s = prs.slides.add_slide(prs.slide_layouts[6])
        lbl = f"参考答案与解析（{i + 1}/{len(ref_pages)}）" if len(ref_pages) > 1 else "参考答案与解析"
        _chrome(s, t, "教师专用", lbl, page, total, mode_label)
        _rect(s, Inches(0.65), Inches(1.75), Inches(12.03), Inches(4.75), fill_color=t["card"], border_color=t["border"], rounded=True)
        _rect(s, Inches(0.65), Inches(1.75), Inches(0.14), Inches(4.75), fill_color=t["accent"])
        _text(s, Inches(1.05), Inches(2.05), Inches(11.2), Inches(4.2), chunk, size=17, color=t["dark"], line_spacing=1.55)

    page += 1
    s = prs.slides.add_slide(prs.slide_layouts[6])
    _chrome(s, t, "课堂小结", "本节回顾与后续安排", page, total, mode_label)
    _rect(s, Inches(0.65), Inches(2.05), Inches(12.03), Inches(3.8), fill_color=t["card"], border_color=t["border"], rounded=True)
    _text(s, Inches(1.05), Inches(2.5), Inches(11.2), Inches(3.0),
          "•  核对每道题的已知条件与关键公式适用前提\n•  针对标记「需订正」的题目，在知因中提交订正说明\n•  老师可在「讲评课」中挑选典型错例进一步追问讨论",
          size=20, color=t["dark"], line_spacing=1.85)

    buf = io.BytesIO()
    prs.save(buf)
    buf.seek(0)
    return buf.getvalue()
