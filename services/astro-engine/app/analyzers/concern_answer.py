"""Grounded direct-answer synthesizer for the user's current problem / question."""

from __future__ import annotations

import re

DOMAIN_WEIGHTED_KEYWORDS: dict[str, list[tuple[str, int]]] = {
    "CAREER": [
        ("career", 4), ("job", 4), ("promotion", 4), ("profession", 4), ("unemployed", 4),
        ("business", 3), ("work", 3), ("boss", 3), ("office", 3), ("switch", 3),
        ("transfer", 3), ("resign", 3), ("layoff", 4), ("startup", 3), ("interview", 3),
        ("growth", 2), ("salary hike", 3), ("appraisal", 3), ("role", 2), ("company", 2),
    ],
    "FINANCE": [
        ("finance", 4), ("financial", 4), ("money", 4), ("debt", 4), ("loan", 4),
        ("wealth", 4), ("income", 3), ("salary", 3), ("savings", 3), ("investment", 3),
        ("loss", 3), ("cash", 3), ("bank", 2), ("tax", 2), ("profit", 3), ("expense", 3),
    ],
    "MARRIAGE": [
        ("marriage", 5), ("married", 5), ("wedding", 5), ("spouse", 5), ("husband", 5),
        ("wife", 5), ("divorce", 5), ("relationship", 4), ("partner", 4), ("love", 4),
        ("engagement", 4), ("match", 3), ("breakup", 4), ("compatibility", 3), ("family", 2),
        ("child", 3), ("children", 3), ("pregnancy", 3),
    ],
    "HEALTH": [
        ("health", 5), ("illness", 5), ("disease", 5), ("surgery", 5), ("hospital", 5),
        ("medical", 5), ("pain", 4), ("sick", 4), ("fatigue", 3), ("energy", 3),
        ("recovery", 4), ("body", 2), ("doctor", 4), ("injury", 4), ("sleep", 2),
    ],
    "MIND_EDUCATION": [
        ("stress", 4), ("anxiety", 4), ("depression", 5), ("peace", 4), ("mental", 4),
        ("study", 4), ("exam", 4), ("education", 4), ("degree", 4), ("college", 3),
        ("focus", 3), ("clarity", 3), ("mind", 3), ("burnout", 4), ("overthinking", 4),
        ("confidence", 2), ("sleep", 3), ("lost", 2),
    ],
    "OBSTACLES_LEGAL": [
        ("legal", 5), ("court", 5), ("litigation", 5), ("lawsuit", 5), ("case", 3),
        ("property", 5), ("house", 4), ("home", 3), ("dispute", 4), ("conflict", 3),
        ("enemy", 4), ("visa", 5), ("abroad", 4), ("foreign", 4), ("relocation", 4),
        ("travel", 3), ("obstacle", 3), ("blocked", 3), ("stuck", 2), ("delay", 1),
    ],
}

DOMAIN_PRACTICAL_STEPS: dict[str, list[str]] = {
    "CAREER": [
        "Focus energy on measurable deliverables, documentation, and visible stakeholder updates rather than reactive disputes.",
        "Time job switches, negotiations, or formal pitches closer to the highlighted supportive transit/dasha dates.",
    ],
    "FINANCE": [
        "Freeze speculative or high-leverage bets during high-pressure windows; keep an emergency buffer and automate debt reduction.",
        "Review recurring cash outflows and written agreements carefully before signing new commitments.",
    ],
    "MARRIAGE": [
        "Communicate expectations and boundaries calmly and directly; avoid ultimatums during high-pressure emotional peaks.",
        "Separate short-term transit irritation from long-term compatibility before making irreversible relationship decisions.",
    ],
    "HEALTH": [
        "Treat astrological timing strictly as a cue for better rest, sleep, and routine — consult a qualified physician for symptoms or treatment.",
        "Prioritize steady circadian rhythm, hydration, gentle daily movement, and scheduled preventive checkups.",
    ],
    "MIND_EDUCATION": [
        "Break overwhelming goals into single daily study/work blocks with screen-free wind-down time before sleep.",
        "Use structured journaling or speaking with a trusted mentor/counselor when mental pressure stays elevated.",
    ],
    "OBSTACLES_LEGAL": [
        "Keep every agreement, filing, and timeline documented in writing; rely on qualified legal/property professionals for formal action.",
        "De-escalate avoidable arguments and schedule negotiations or applications inside calmer upcoming relief windows.",
    ],
}

DOMAIN_EVENT_HINTS: dict[str, set[str]] = {
    "CAREER": {"CAREER", "FINANCE"},
    "FINANCE": {"FINANCE", "CAREER"},
    "MARRIAGE": {"MARRIAGE", "RELATIONSHIP"},
    "HEALTH": {"HEALTH", "SELF"},
    "MIND_EDUCATION": {"MIND_EDUCATION", "SELF", "EDUCATION", "MIND"},
    "OBSTACLES_LEGAL": {"OBSTACLES_LEGAL", "PROPERTY", "TRAVEL", "FOREIGN", "FINANCE"},
}


def _detect_intents(text_lower: str) -> list[str]:
    intents: list[str] = []
    if re.search(r"\b(when|date|month|year|soon|how long|timing|relief|improve|end|start|get)\b", text_lower):
        intents.append("TIMING")
    if re.search(r"\b(why|reason|cause|delay|blocked|stuck|facing|problem|struggl|trouble|issue)\b", text_lower):
        intents.append("CAUSE")
    if re.search(r"\b(remedy|remedies|cure|fix|solution|what should|what can|what to do|upaya|avoid|help|overcome)\b", text_lower):
        intents.append("REMEDY")
    if re.search(r"\b(will|should|chance|possible|success|good|bad|outcome|result)\b", text_lower):
        intents.append("OUTCOME")
    if not intents:
        intents = ["CAUSE", "TIMING", "REMEDY"]
    return intents


def _rank_domains(user_concern: str, domains: list[dict]) -> tuple[list[dict], bool]:
    text_lower = user_concern.lower()
    scores: dict[str, int] = {}
    for d_key, pairs in DOMAIN_WEIGHTED_KEYWORDS.items():
        pts = 0
        for kw, weight in pairs:
            if " " in kw:
                if kw in text_lower:
                    pts += weight
            elif re.search(rf"\b{re.escape(kw)}", text_lower):
                pts += weight
        if pts > 0:
            scores[d_key] = pts

    domain_by_key = {d["domain"]: d for d in domains}
    if scores:
        # Sort by keyword relevance first, then chart pressure score
        ranked_keys = sorted(
            [k for k in scores if k in domain_by_key],
            key=lambda k: (-scores[k], -domain_by_key[k]["pressure_score"]),
        )
        return [domain_by_key[k] for k in ranked_keys[:2]], True

    # Fallback when no domain keywords match: answer using highest-pressure active areas
    by_pressure = sorted(domains, key=lambda d: -d["pressure_score"])
    return by_pressure[:2], False


def _match_relevant_events(target_keys: list[str], event_forecast: dict) -> list[dict]:
    wanted: set[str] = set()
    for k in target_keys:
        wanted.add(k)
        wanted |= DOMAIN_EVENT_HINTS.get(k, set())

    matched: list[dict] = []
    for ev in event_forecast.get("events", []):
        ev_domain = str(ev.get("domain", "")).upper()
        headline_up = str(ev.get("headline", "")).upper()
        if (
            ev_domain in wanted
            or any(w in ev_domain for w in target_keys)
            or ("CAREER" in target_keys and ("10TH" in headline_up or "PROFESSION" in headline_up))
            or ("MARRIAGE" in target_keys and ("7TH" in headline_up or "PARTNER" in headline_up))
            or ("FINANCE" in target_keys and ("2ND" in headline_up or "WEALTH" in headline_up))
            or ("HEALTH" in target_keys and ("LAGNA" in headline_up or "VITALITY" in headline_up))
            or ("MIND_EDUCATION" in target_keys and ("MOON" in headline_up or "MIND" in headline_up))
            or ("OBSTACLES_LEGAL" in target_keys and ("4TH" in headline_up or "FOREIGN" in headline_up or "12TH" in headline_up))
        ):
            matched.append({
                "headline": ev["headline"],
                "polarity": ev["polarity"],
                "impact_label": ev["impact_label"],
                "nature_tag": ev["nature_tag"],
                "confidence_score": ev["confidence_score"],
                "is_active_now": ev["timing"]["is_active_now"],
                "window_label": ev["timing"]["window_label"],
                "meaning": ev["meaning"],
            })

    return matched[:4]


def _pick_relief_highlights(diagnosis: dict, primary_domain: dict) -> list[dict]:
    reliefs = diagnosis.get("relief_windows", [])
    ad_end = diagnosis.get("active_dasha", {}).get("antardasha", {}).get("end")
    pd_end = diagnosis.get("active_dasha", {}).get("pratyantardasha", {}).get("end")
    active_md = diagnosis.get("active_dasha", {}).get("mahadasha", {}).get("lord")
    active_ad = diagnosis.get("active_dasha", {}).get("antardasha", {}).get("lord")
    active_pd = diagnosis.get("active_dasha", {}).get("pratyantardasha", {}).get("lord")

    picks: list[dict] = []
    if pd_end:
        picks.append({
            "date": pd_end,
            "type": "SUB_PERIOD_SHIFT",
            "title": f"Pratyantardasha shifts out of {active_md} › {active_ad} › {active_pd}",
            "impact": f"Short-term tone around {primary_domain['label']} typically refreshes when the sub-sub-period changes.",
        })
    if ad_end and ad_end != pd_end:
        picks.append({
            "date": ad_end,
            "type": "ANTARDASHA_SHIFT",
            "title": f"Antardasha shifts out of {active_md} › {active_ad}",
            "impact": "Major chapter shift — one of the strongest chart-level turning points for the current problem.",
        })
    for r in reliefs:
        if r.get("date") not in {p["date"] for p in picks}:
            picks.append(r)
        if len(picks) >= 4:
            break
    picks.sort(key=lambda x: x["date"])
    return picks[:4]


def _build_direct_summary(
    primary: dict,
    matched_explicit: bool,
    intents: list[str],
    diagnosis: dict,
    shadbala: dict,
    reliefs: list[dict],
    matched_events: list[dict],
) -> tuple[str, str]:
    p_score = primary["pressure_score"]
    status = primary["status"]
    label = primary["label"]
    roots = ", ".join(primary["root_planets"][:3]) or primary["primary_lord"]
    dasha = diagnosis["active_dasha"]
    md = dasha["mahadasha"]["lord"]
    ad = dasha["antardasha"]["lord"]
    pd = dasha["pratyantardasha"]["lord"]
    ad_end = dasha["antardasha"]["end"]
    pd_end = dasha["pratyantardasha"]["end"]

    if p_score >= 65:
        tone = "high current pressure"
        outlook = "Expect delays or extra effort right now rather than easy shortcuts."
    elif p_score >= 48:
        tone = "moderate, mixed pressure"
        outlook = "Progress is possible, though pacing and clear documentation/communication matter."
    else:
        tone = "relatively supportive conditions"
        outlook = "Obstacles look manageable; active execution is well positioned to move forward."

    if matched_explicit:
        headline = f"{label}: {primary['status_label']} ({p_score}/100 Pressure)"
    else:
        headline = f"Primary Active Focus — {label} ({p_score}/100 Pressure)"

    sat_note = ""
    gochara = diagnosis.get("gochara", {})
    if gochara.get("sade_sati", {}).get("active"):
        sat_note = f" Sade Sati ({gochara['sade_sati']['phase']}) is also active, adding gradual restructuring weight."
    elif gochara.get("dhaiya"):
        sat_note = f" {gochara['dhaiya']['name']} is also active from Moon."

    constructive_next = next(
        (ev for ev in matched_events if ev["polarity"] == "CONSTRUCTIVE" and not ev["is_active_now"]),
        None,
    )
    timing_bit = (
        f"Next constructive peak window: {constructive_next['window_label']}."
        if constructive_next
        else f"First timing shift arrives around {pd_end} (PD change), with a broader chapter change on {ad_end} (AD change)."
    )
    if reliefs and not constructive_next:
        first_sup = next((r for r in reliefs if "Supportive" in r.get("impact", "") or "SHIFT" in r.get("type", "")), reliefs[0])
        if first_sup["date"] != pd_end:
            timing_bit = f"Key shift dates ahead: {pd_end} (PD change), {first_sup['date']} ({first_sup['title']}), and {ad_end} (AD change)."

    strongest = shadbala.get("strongest_planet")
    sb_bit = f" Your strongest Shadbala ally right now is {strongest}." if strongest else ""

    if "TIMING" in intents:
        direct_answer = (
            f"Your {label} area currently shows {tone} ({p_score}/100) under {md} › {ad} › {pd}, "
            f"primarily driven by {roots}.{sat_note} {timing_bit}{sb_bit}"
        )
    elif "REMEDY" in intents:
        direct_answer = (
            f"The friction around {label} ({p_score}/100) is mainly tied to {roots} during {md} › {ad} › {pd}.{sat_note} "
            f"Prioritize the safe targeted Upayas and practical steps below until {ad_end} shifts the chapter.{sb_bit}"
        )
    else:
        direct_answer = (
            f"Your chart indicates {tone} ({p_score}/100) for {label}, tied to {roots} under {md} › {ad} › {pd}.{sat_note} "
            f"{outlook} {timing_bit}{sb_bit}"
        )

    if status == "HIGH_FRICTION":
        headline = f"{headline} — Patience & Mitigation Phase"
    elif status == "SUPPORTIVE":
        headline = f"{headline} — Actionable Window"

    return headline, direct_answer


def build_concern_answer(
    user_concern: str | None,
    diagnosis: dict,
    shadbala: dict,
    event_forecast: dict,
) -> dict | None:
    """Produce a direct, grounded Q&A answer tied strictly to the user's entered concern."""
    if not user_concern or not user_concern.strip():
        return None

    clean_concern = user_concern.strip()
    intents = _detect_intents(clean_concern.lower())
    ranked_domains, matched_explicit = _rank_domains(clean_concern, diagnosis.get("domains", []))
    if not ranked_domains:
        return None

    primary = ranked_domains[0]
    target_keys = [d["domain"] for d in ranked_domains]

    # Collect direct root causes & supports from primary domain (avoid duplicating noise)
    friction_evidence = [e for e in primary.get("evidence", []) if e.get("polarity") == "FRICTION"][:4]
    support_evidence = [e for e in primary.get("evidence", []) if e.get("polarity") == "SUPPORT"][:3]

    matched_events = _match_relevant_events(target_keys, event_forecast)
    relief_highlights = _pick_relief_highlights(diagnosis, primary)

    headline, direct_answer = _build_direct_summary(
        primary, matched_explicit, intents, diagnosis, shadbala, relief_highlights, matched_events
    )

    # Pull top safe remedies (explicitly exclude unapproved gemstones)
    top_remedies = [
        {
            "planet": r["planet"],
            "title": r["title"],
            "category": r["category"],
            "instructions": r["instructions"],
            "safety_note": r.get("safety_note"),
        }
        for r in primary.get("remedies", [])
        if r.get("category") != "GEMSTONE"
    ][:4]

    practical_steps: list[str] = []
    for k in target_keys:
        practical_steps.extend(DOMAIN_PRACTICAL_STEPS.get(k, [])[:2])

    # Check if gemstone audit explicitly advises caution
    gem_warnings = [
        f"{g['planet']} ({g['gemstone']}): {g['verdict']} — {g['reason']}"
        for g in primary.get("gemstone_audit", [])
        if g.get("verdict") in ("AVOID", "CAUTION")
    ][:3]

    sens = event_forecast.get("birth_time_sensitivity", {})
    timing_caution = (
        f"Birth-time sensitivity is {sens['stability'].replace('_', ' ')}: {sens['note']}"
        if sens.get("stability") == "SENSITIVE_CUSPAL"
        else None
    )

    disclaimer = (
        "Direct answers reflect multi-factor Vedic astrological convergence (Natal × Dasha × Transit × Kakshya) — "
        "not deterministic guarantees. For medical, legal, mental health, or financial decisions, always consult qualified professionals."
    )

    return {
        "question": clean_concern,
        "matched_explicitly": matched_explicit,
        "detected_intents": intents,
        "matched_domains": [
            {
                "domain": d["domain"],
                "label": d["label"],
                "pressure_score": d["pressure_score"],
                "status": d["status"],
                "status_label": d["status_label"],
                "root_planets": d["root_planets"],
                "consensus": d["consensus"],
            }
            for d in ranked_domains
        ],
        "headline": headline,
        "direct_answer": direct_answer,
        "why_happening": {
            "friction": friction_evidence,
            "support": support_evidence,
        },
        "timing_shifts": relief_highlights,
        "related_events": matched_events,
        "remedies": top_remedies,
        "practical_steps": practical_steps[:3],
        "gemstone_warnings": gem_warnings,
        "timing_caution": timing_caution,
        "disclaimer": disclaimer,
    }
