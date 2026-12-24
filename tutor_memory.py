"""Lightweight DeepTutor-style 3-layer memory (L1/L2/L3) & prerequisite knowledge graph."""
from collections import Counter
import learning

# University STEM prerequisite graph: node -> list of prerequisite nodes.
# Merged dynamically with bank PREREQ and RAG lecture prior topics at runtime.
GRAPH = {
    # 高等数学 / 微积分
    "极限": [],
    "等价无穷小": ["极限"],
    "洛必达法则": ["极限", "导数"],
    "连续性": ["极限"],
    "导数": ["极限", "连续性"],
    "复合函数求导": ["导数"],
    "隐函数求导": ["导数", "复合函数求导"],
    "切线与法线": ["导数"],
    "微分中值定理": ["导数", "连续性"],
    "泰勒展开": ["导数", "高阶导数"],
    "高阶导数": ["导数"],
    "单调性与极值": ["导数", "微分中值定理"],
    "不定积分": ["导数"],
    "换元积分": ["不定积分", "复合函数求导"],
    "分部积分": ["不定积分", "导数"],
    "定积分": ["极限", "不定积分"],
    "多元函数偏导": ["导数"],
    "梯度": ["多元函数偏导"],
    "方向导数": ["梯度", "向量内积"],
    # 线性代数 / 矩阵分析
    "向量内积": [],
    "行列式": [],
    "矩阵乘法": [],
    "逆矩阵": ["行列式", "矩阵乘法"],
    "正交矩阵": ["向量内积", "矩阵乘法"],
    "特征值": ["行列式", "逆矩阵"],
    "相似对角化": ["特征值"],
    "奇异值分解": ["特征值", "正交矩阵"],
    "低秩近似": ["奇异值分解"],
    "矩阵范数": ["向量内积", "奇异值分解"],
    # 概率论
    "条件概率": [],
    "全概率与贝叶斯": ["条件概率"],
    "随机变量与期望": [],
    "方差与协方差": ["随机变量与期望"],
    "独立性": ["条件概率"],
    # 信号与系统 / 三维视觉 / 机器学习
    "离散卷积": [],
    "傅里叶变换": ["定积分"],
    "相机模型": ["矩阵乘法"],
    "本质矩阵": ["相机模型", "奇异值分解"],
    "梯度下降": ["梯度"],
}

# Keywords to match graph nodes cleanly from Chinese free text
KEYWORDS = {
    "极限": ("极限", "lim"),
    "等价无穷小": ("等价无穷小", "无穷小"),
    "洛必达法则": ("洛必达", "l'hospital"),
    "连续性": ("连续性", "连续"),
    "导数": ("导数", "求导", "导函数", "y'", "f'"),
    "复合函数求导": ("复合函数", "链式法则"),
    "隐函数求导": ("隐函数",),
    "切线与法线": ("切线", "法线", "斜率"),
    "微分中值定理": ("罗尔", "拉格朗日", "中值定理"),
    "泰勒展开": ("泰勒", "麦克劳林"),
    "高阶导数": ("高阶导", "二阶导"),
    "单调性与极值": ("单调", "极值", "拐点", "凹凸"),
    "不定积分": ("不定积分", "原函数"),
    "换元积分": ("换元",),
    "分部积分": ("分部积分",),
    "定积分": ("定积分",),
    "多元函数偏导": ("偏导",),
    "梯度": ("梯度",),
    "方向导数": ("方向导数",),
    "向量内积": ("内积", "点积", "单位向量", "单位化"),
    "行列式": ("行列式", "det"),
    "矩阵乘法": ("矩阵乘法",),
    "逆矩阵": ("逆矩阵", "可逆"),
    "正交矩阵": ("正交矩阵", "旋转矩阵"),
    "特征值": ("特征值", "特征向量", "谱"),
    "相似对角化": ("对角化",),
    "奇异值分解": ("svd", "奇异值"),
    "低秩近似": ("低秩", "截断"),
    "矩阵范数": ("范数", "frobenius"),
    "条件概率": ("条件概率", "p(a|b)"),
    "全概率与贝叶斯": ("贝叶斯", "全概率"),
    "随机变量与期望": ("期望", "随机变量"),
    "方差与协方差": ("方差", "协方差"),
    "独立性": ("独立性", "独立"),
    "离散卷积": ("卷积",),
    "傅里叶变换": ("傅里叶", "fft"),
    "相机模型": ("针孔", "主点", "焦距", "投影"),
    "本质矩阵": ("本质矩阵", "位姿"),
    "梯度下降": ("梯度下降",),
}


def _merged_graph(sources=None):
    g = {k: list(v) for k, v in GRAPH.items()}
    for skill, prior in getattr(learning, "PREREQ", {}).items():
        if not skill:
            continue
        p_list = [x.strip() for x in str(prior or "").split("、") if x.strip()]
        g.setdefault(skill, [])
        for p in p_list:
            if p not in g[skill]:
                g[skill].append(p)
    for src in (sources or []):
        priors = [x.strip() for x in (src.get("prior") or []) if x.strip()]
        for topic in (src.get("topics") or []):
            t = str(topic).strip()
            if not t:
                continue
            g.setdefault(t, [])
            for p in priors:
                if p != t and p not in g[t]:
                    g[t].append(p)
    return g


def match_nodes(text):
    low = str(text or "").lower()
    if not low.strip():
        return []
    hits = []
    for node, kws in KEYWORDS.items():
        if any(kw in low for kw in kws):
            hits.append(node)
    return hits[:6]


def _status(mastery):
    if mastery is None:
        return "unknown"
    if mastery >= 70:
        return "mastered"
    if mastery >= 55:
        return "learning"
    return "weak"


def _walk_prereqs(node, graph, depth=2, seen=None):
    seen = set() if seen is None else seen
    if depth <= 0 or node in seen:
        return []
    seen.add(node)
    out = []
    for pre in graph.get(node, []):
        if pre not in out:
            out.append(pre)
        for sub in _walk_prereqs(pre, graph, depth - 1, seen):
            if sub not in out:
                out.append(sub)
    return out


def build_snapshot(tasks, takes, who, lessons=None, query="", sources=None):
    """Return L2 long-term error profile + L3 prerequisite graph snapshot."""
    prof = learning.profile(tasks, takes, who)
    skills = prof.get("skills") or []
    mastery_map = {s["skill"]: s["value"] for s in skills}
    graph = _merged_graph(sources)

    # L2: Long-term error profile (published attempts + recent wrong diagnoses)
    err_counter = Counter()
    wrong_skills = Counter()
    recent_mistakes = []
    for a in sorted(takes, key=lambda x: x.get("created", ""), reverse=True):
        if a.get("student") != who or not a.get("published"):
            continue
        for q in (a.get("items") or []):
            if q.get("status") != "需订正":
                continue
            cause = (q.get("cause") or "其他").strip()
            skill = (q.get("skill") or "").strip()
            err_counter[cause] += 1
            if skill:
                wrong_skills[skill] += 1
            if len(recent_mistakes) < 5:
                recent_mistakes.append({
                    "skill": skill or "综合",
                    "cause": cause,
                    "diagnosis": str(q.get("diagnosis") or "")[:90],
                })

    # Choose focus nodes: from current query first, else from most frequent wrong skills
    focus = match_nodes(query)
    if not focus:
        for sk, _ in wrong_skills.most_common(4):
            if sk in graph:
                focus.append(sk)
            else:
                focus.extend(match_nodes(sk))
        focus = list(dict.fromkeys(focus))[:3]

    # Build L3 prerequisite paths & weak prerequisite list
    paths = []
    weak_prereqs = []
    for node in focus[:3]:
        prereqs = _walk_prereqs(node, graph, depth=2)
        chain_nodes = list(dict.fromkeys(prereqs[::-1] + [node]))
        items = []
        for n in chain_nodes:
            val = mastery_map.get(n)
            st = _status(val)
            items.append({"name": n, "value": val, "status": st})
            if n != node and st == "weak" and n not in weak_prereqs:
                weak_prereqs.append(n)
        paths.append({"target": node, "nodes": items})

    # Also surface any skill with mastery < 55% or repeated errors
    weak_skills = [
        {"skill": s["skill"], "value": s["value"], "count": s.get("count", 0)}
        for s in skills if s["value"] < 55
    ][:5]

    return {
        "l2_errors": [{"cause": c, "count": n} for c, n in err_counter.most_common(5)],
        "l2_wrong_skills": [{"skill": s, "count": n} for s, n in wrong_skills.most_common(5)],
        "l2_recent": recent_mistakes,
        "l3_paths": paths,
        "l3_weak_prereqs": weak_prereqs,
        "l3_weak_skills": weak_skills,
        "focus": focus,
    }


def prompt_context(snapshot):
    """Format compact L2/L3 memory block to inject into tutor system payload."""
    out = {}
    if snapshot["l2_errors"]:
        out["长期高频错因(L2)"] = [f"{e['cause']}({e['count']}次)" for e in snapshot["l2_errors"][:4]]
    if snapshot["l2_recent"]:
        out["最近典型错步(L2)"] = [
            f"{m['skill']}·{m['cause']}：{m['diagnosis']}" for m in snapshot["l2_recent"][:3]
        ]
    if snapshot["l3_paths"]:
        out["先修知识路径(L3)"] = [
            " → ".join(
                f"{n['name']}" + (f"({n['value']}%)" if n["value"] is not None else "")
                for n in p["nodes"]
            )
            for p in snapshot["l3_paths"][:2]
        ]
    if snapshot["l3_weak_prereqs"]:
        out["需先补的前置薄弱点(L3)"] = snapshot["l3_weak_prereqs"]
    elif snapshot["l3_weak_skills"]:
        out["低掌握度知识点(L3)"] = [f"{w['skill']}({w['value']}%)" for w in snapshot["l3_weak_skills"][:3]]
    return out
