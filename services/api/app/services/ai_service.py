from functools import lru_cache
import math
from typing import List, Dict, Any, Optional, Tuple

# Romanized Nepali -> Devanagari Police Domain Normalization
ROMANIZED_NEPALI_ALIASES: Tuple[Tuple[str, str], ...] = (
    ("nagrikta", "नागरिकता"),
    ("nagarikta", "नागरिकता"),
    ("sifaris", "सिफारिस"),
    ("sipharis", "सिफारिस"),
    ("nata pramanit", "नाता प्रमाणित"),
    ("muchulka", "मुचुल्का"),
    ("sarjamin", "सर्जमिन"),
    ("chori", "चोरी"),
    ("dakaiti", "डकैती"),
    ("jaheri", "जाहेरी"),
    ("ujuri", "उजुरी"),
    ("thado ujuri", "ठाडो उजुरी"),
    ("harayeko", "हराएको"),
    ("manis harayeko", "मानिस हराएको"),
    ("durghatana", "दुर्घटना"),
    ("sawari", "सवारी"),
    ("bluebook", "ब्लुबुक"),
    ("license", "चालक अनुमति"),
    ("gharelu hinsa", "घरेलु हिंसा"),
    ("kutpit", "कुटपिट"),
    ("jhagada", "झैझगडा"),
    ("shanti surakshya", "शान्ति सुरक्षा"),
    ("lenden", "लेनदेन"),
    ("cyber", "साइबर"),
    ("thagi", "ठगी"),
    ("scam", "अनलाइन ठगी"),
    ("bhetghat", "भेटघाट"),
)


def _normalize_police_text(text: str) -> str:
    lowered = (text or "").lower().strip()
    if not lowered:
        return ""
    augmented = lowered
    for rom, dev in ROMANIZED_NEPALI_ALIASES:
        if rom in lowered:
            augmented = f"{augmented} {dev}"
    return augmented


# Multilingual Nepal Police Semantic Clusters
CONCEPT_CLUSTERS = [
    {
        "cluster_id": "admin_verification",
        "topic_ne": "सिफारिस, नाता प्रमाणित तथा प्रशासन सेवा",
        "topic_en": "Recommendations, Verifications & Admin",
        "keys": [
            "नाता प्रमाणित", "सिफारिस", "प्रशासन", "प्र.अ.", "प्रहरी प्रधान", "नाता",
            "relationship", "verification", "recommendation", "citizenship", "नागरिकता",
            "सर्जमिन", "मुचुल्का", "वडा सिफारिस", "verification letter", "चारित्रिक", "पुलिस रिपोर्ट",
        ],
        "dim_start": 0,
        "dim_end": 40,
        "weight": 2.2,
        "default_dept": "प्रशासन शाखा",
        "default_officer": "प्रशासन अधिकृत",
    },
    {
        "cluster_id": "finance_accounts",
        "topic_ne": "लेनदेन, लेखा तथा आर्थिक विषय",
        "topic_en": "Financial Inquiries & Accounts",
        "keys": [
            "लेनदेन", "लेखा", "भुक्तानी", "बिल", "चेक", "finance", "accounting",
            "payment", "transaction", "रसिद", "खर्च", "आर्थिक", "धरौटी", "लेखा अधिकृत",
            "लेनदेन सम्बन्धी", "लेनदेन सेवा",
        ],
        "dim_start": 40,
        "dim_end": 80,
        "weight": 2.2,
        "default_dept": "लेखा शाखा",
        "default_officer": "लेखा अधिकृत",
    },
    {
        "cluster_id": "consultation_appointment",
        "topic_ne": "भेटघाट, परामर्श तथा समन्वय",
        "topic_en": "Command Consultations & Coordination",
        "keys": [
            "भेटघाट", "परामर्श", "प्र.उ.", "कार्यालय प्रमुख", "सल्लाह", "meeting",
            "consultation", "appointment", "शाखा प्रमुख", "भेटघाटका लागि", "समन्वय",
        ],
        "dim_start": 80,
        "dim_end": 120,
        "weight": 2.2,
        "default_dept": "प्रशासन शाखा",
        "default_officer": "कार्यालय प्रमुख सचिवालय",
    },
    {
        "cluster_id": "crime_investigation",
        "topic_ne": "चोरी, जाहेरी तथा अपराध अनुसन्धान",
        "topic_en": "Theft, FIR (Jaheri) & Crime Investigation",
        "keys": [
            "चोरी", "डकैती", "मोबाइल चोरी", "theft", "burglary", "stolen",
            "robbery", "पकेटमारी", "सुन चोरी", "अनुसन्धान", "मुद्दा", "उजुरी", "जाहेरी", "कैद",
        ],
        "dim_start": 120,
        "dim_end": 160,
        "weight": 2.4,
        "default_dept": "अनुसन्धान तथा अपराध नियन्त्रण शाखा",
        "default_officer": "प्रहरी निरीक्षक",
    },
    {
        "cluster_id": "traffic_vehicles",
        "topic_ne": "ट्राफिक, सवारी दुर्घटना तथा सवारी कागजात",
        "topic_en": "Traffic, Accidents & Vehicle Inquiries",
        "keys": [
            "सवारी", "दुर्घटना", "ट्राफिक", "accident", "traffic", "चालक अनुमति",
            "ब्लुबुक", "फाइन", "सवारी साधन", "गाडी", "मोटरसाइकल", "को १ प", "बा प्र", "बीमा",
        ],
        "dim_start": 160,
        "dim_end": 200,
        "weight": 2.2,
        "default_dept": "ट्राफिक तथा सवारी व्यवस्थापन शाखा",
        "default_officer": "ट्राफिक प्रहरी अधिकृत",
    },
    {
        "cluster_id": "peace_dispute_mediation",
        "topic_ne": "शान्ति सुरक्षा, ठाडो उजुरी तथा सामुदायिक मेलमिलाप",
        "topic_en": "Peace, Security & Dispute Mediation",
        "keys": [
            "ठाडो उजुरी", "शान्ति सुरक्षा", "सिमाना", "विवाद", "छरछिमेक", "हल्ला",
            "धम्की", "गालीगलौज", "peace", "security", "dispute", "mediation", "जग्गा विवाद",
        ],
        "dim_start": 200,
        "dim_end": 250,
        "weight": 2.2,
        "default_dept": "शान्ति सुरक्षा तथा कार्य शाखा",
        "default_officer": "ड्युटी अधिकृत",
    },
    {
        "cluster_id": "women_children",
        "topic_ne": "महिला, बालबालिका तथा ज्येष्ठ नागरिक सेवा",
        "topic_en": "Women, Children & Senior Citizen Service Cell",
        "keys": [
            "महिला", "बालबालिका", "घरेलु हिंसा", "कुटपिट", "domestic violence",
            "women", "children", "झैझगडा", "मेलमिलाप", "ज्येष्ठ नागरिक", "दुर्व्यवहार",
        ],
        "dim_start": 250,
        "dim_end": 300,
        "weight": 2.4,
        "default_dept": "महिला, बालबालिका तथा ज्येष्ठ नागरिक सेवा केन्द्र",
        "default_officer": "महिला प्रहरी अधिकृत",
    },
    {
        "cluster_id": "cyber_fraud",
        "topic_ne": "साइबर अपराध तथा अनलाइन ठगी",
        "topic_en": "Cyber Crime & Digital Fraud",
        "keys": [
            "साइबर", "अनलाइन ठगी", "ठगी", "फेसबुक", "ह्याक", "ओटिपी", "मोबाइल बैंकिङ",
            "cyber", "online fraud", "hacked", "scam", "phishing", "social media",
        ],
        "dim_start": 300,
        "dim_end": 342,
        "weight": 2.5,
        "default_dept": "साइबर अपराध तथा अनुसन्धान शाखा",
        "default_officer": "साइबर अनुसन्धान अधिकृत",
    },
    {
        "cluster_id": "missing_persons_items",
        "topic_ne": "मानिस तथा कागजात/सामान हराएको खोजतलास",
        "topic_en": "Missing Persons & Lost Property",
        "keys": [
            "मानिस हराएको", "हराएको", "खोजतलास", "फेला नपरेको", "सम्पर्कविहीन",
            "missing person", "lost document", "lost phone", "हरायो",
        ],
        "dim_start": 342,
        "dim_end": 384,
        "weight": 2.3,
        "default_dept": "खोजतलास तथा नागरिक सहायता शाखा",
        "default_officer": "खोजतलास अधिकृत",
    },
]

WORKFLOW_STAGE_BLUEPRINTS: Dict[str, List[Dict[str, Any]]] = {
    "jaheri_darta": [
        {
            "key": "intake",
            "title_ne": "नागरिक दर्ता र निवेदन प्राप्त",
            "title_en": "Initial Entry & Complaint Intake",
            "keywords": [],
            "always_done_on_create": True,
        },
        {
            "key": "jaheri",
            "title_ne": "जाहेरी दर्ता अभिलेख",
            "title_en": "Formal FIR / Jaheri Registration",
            "keywords": ["जाहेरी", "jaheri", "fir", "दर्ता"],
            "always_done_on_create": False,
        },
        {
            "key": "muchulka",
            "title_ne": "स्थलगत मुचुल्का / प्रमाण संकलन",
            "title_en": "Field Muchulka & Evidence Collection",
            "keywords": ["मुचुल्का", "muchulka", "स्थलगत", "प्रमाण", "खटिएको"],
            "always_done_on_create": False,
        },
        {
            "key": "resolution",
            "title_ne": "अनुसन्धान प्रतिवेदन तथा अन्तिम समाधान",
            "title_en": "Investigation Summary & Final Resolution",
            "keywords": ["सम्पन्न", "समाधान", "प्रस्तुत", "resolved", "completed"],
            "always_done_on_create": False,
        },
    ],
    "muchulka_field": [
        {
            "key": "intake",
            "title_ne": "प्रारम्भिक दर्ता तथा कागजात जाँच",
            "title_en": "Registration & Document Verification",
            "keywords": [],
            "always_done_on_create": True,
        },
        {
            "key": "dispatch",
            "title_ne": "वडा / स्थलगत सर्जमिन मुचुल्का समन्वय",
            "title_en": "Ward / Field Sarjamin Muchulka Dispatch",
            "keywords": ["मुचुल्का", "सर्जमिन", "वडा", "टोली", "muchulka"],
            "always_done_on_create": False,
        },
        {
            "key": "verify",
            "title_ne": "मुचुल्का प्रमाणीकरण तथा हस्ताक्षर",
            "title_en": "Muchulka Verification & Sign-off",
            "keywords": ["प्रमाणित", "प्रमाणीकरण", "रुजु", "हस्ताक्षर"],
            "always_done_on_create": False,
        },
        {
            "key": "handover",
            "title_ne": "सिफारिस पत्र जारी तथा फछ्र्यौट",
            "title_en": "Recommendation Issued & Case Closed",
            "keywords": ["जारी", "तयार", "सम्पन्न", "समाधान"],
            "always_done_on_create": False,
        },
    ],
    "investigation": [
        {
            "key": "intake",
            "title_ne": "केस दर्ता र शाखा प्रेषण",
            "title_en": "Case Entry & Branch Assignment",
            "keywords": [],
            "always_done_on_create": True,
        },
        {
            "key": "inquiry",
            "title_ne": "सोधपुछ, बयान तथा प्रमाण जाँच",
            "title_en": "Inquiry, Statement & Evidence Review",
            "keywords": ["सोधपुछ", "बयान", "प्रमाण", "छलफल", "जाँच"],
            "always_done_on_create": False,
        },
        {
            "key": "decision",
            "title_ne": "निर्णय तथा सेवाग्राही फछ्र्यौट",
            "title_en": "Final Decision & Closure",
            "keywords": ["निर्णय", "सहमति", "सम्पन्न", "समाधान"],
            "always_done_on_create": False,
        },
    ],
    "recommendation": [
        {
            "key": "intake",
            "title_ne": "सेवाग्राही दर्ता तथा निवेदन",
            "title_en": "Visitor Intake & Application",
            "keywords": [],
            "always_done_on_create": True,
        },
        {
            "key": "docs",
            "title_ne": "कागजात रुजु तथा प्रमाणीकरण",
            "title_en": "Document Check & Validation",
            "keywords": ["कागजात", "रुजु", "प्रमाण", "मुचुल्का"],
            "always_done_on_create": False,
        },
        {
            "key": "issue",
            "title_ne": "सिफारिस पत्र हस्तान्तरण",
            "title_en": "Recommendation Handover & Completion",
            "keywords": ["सिफारिस", "तयार", "जारी", "सम्पन्न"],
            "always_done_on_create": False,
        },
    ],
    "general_service": [
        {
            "key": "intake",
            "title_ne": "गेट दर्ता र सम्बन्धित शाखा प्रेषण",
            "title_en": "Gate Entry & Branch Routing",
            "keywords": [],
            "always_done_on_create": True,
        },
        {
            "key": "processing",
            "title_ne": "सम्बन्धित शाखाबाट सेवा प्रक्रिया",
            "title_en": "Service Processing by Branch",
            "keywords": ["छलफल", "परामर्श", "प्रक्रिया", "स्वीकृत", "बुझाइएको"],
            "always_done_on_create": False,
        },
        {
            "key": "completion",
            "title_ne": "काम सम्पन्न र प्रस्थान अभिलेख",
            "title_en": "Completion & Gate Checkout",
            "keywords": ["सम्पन्न", "समाधान", "सहमति", "बन्द"],
            "always_done_on_create": False,
        },
    ],
}

FEEDBACK_TOPIC_KEYWORDS: List[Dict[str, Any]] = [
    {
        "topic": "timeliness",
        "label_ne": "समयपालना तथा सेवा गति",
        "label_en": "Service Speed & Timeliness",
        "keys": ["ढिलो", "छिटो", "समय", "तत्काल", "घण्टा", "दिन", "delay", "slow", "fast", "quick", "time", "wait"],
    },
    {
        "topic": "staff_conduct",
        "label_ne": "प्रहरी व्यवहार तथा सहजीकरण",
        "label_en": "Staff Behavior & Courtesy",
        "keys": ["व्यवहार", "सभ्य", "राम्रो", "मदत", "दुःख", "सहयोग", "behavior", "polite", "helpful", "rude", "harass"],
    },
    {
        "topic": "process_clarity",
        "label_ne": "प्रक्रिया तथा जानकारी स्पष्टता",
        "label_en": "Process & Documentation Clarity",
        "keys": ["कागजात", "जानकारी", "प्रक्रिया", "नियम", "सल्लाह", "स्पष्ट", "document", "process", "clear", "guidance"],
    },
    {
        "topic": "followup_communication",
        "label_ne": "फलो-अप तथा मुचुल्का समन्वय",
        "label_en": "Follow-up & Field Coordination",
        "keys": ["मुचुल्का", "फलो", "वडा", "समन्वय", "खबर", "followup", "muchulka", "update"],
    },
]


@lru_cache(maxsize=4096)
def _cached_civic_embedding(text: str) -> Tuple[float, ...]:
    vector = [0.0] * 384
    normalized = _normalize_police_text(text)

    for cluster in CONCEPT_CLUSTERS:
        for key in cluster["keys"]:
            if key.lower() in normalized:
                dim_start = cluster["dim_start"]
                dim_end = cluster["dim_end"]
                weight = cluster["weight"]
                for i in range(dim_start, dim_end):
                    pseudo_hash = ((i * 37 + ord(key[0])) % 100) / 100.0
                    vector[i] += weight * (0.6 + pseudo_hash)

    for i in range(len(normalized) - 2):
        code = (ord(normalized[i]) * 31 + ord(normalized[i + 1]) * 7 + ord(normalized[i + 2])) % 384
        vector[code] += 0.3

    norm = math.sqrt(sum(v * v for v in vector))
    if norm > 0:
        vector = [v / norm for v in vector]
    else:
        vector[0] = 1.0

    return tuple(vector)


def generate_civic_embedding(text: str) -> List[float]:
    """Generates a cached L2-normalized 384-dimensional semantic vector."""
    return list(_cached_civic_embedding(text or ""))


def calculate_cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    """Calculates cosine similarity between two unit vectors."""
    return float(sum(a * b for a, b in zip(vec_a, vec_b)))


def recommend_department_from_text(text: str) -> Dict[str, Any]:
    norm_text = _normalize_police_text(text)
    best_match = None
    highest_score = 0.0

    for cluster in CONCEPT_CLUSTERS:
        hits = sum(1 for key in cluster["keys"] if key.lower() in norm_text)
        if hits > 0:
            weighted = hits * cluster["weight"]
            if weighted > highest_score:
                highest_score = weighted
                best_match = cluster

    if best_match:
        return {
            "department": best_match["default_dept"],
            "officer": best_match["default_officer"],
            "confidence": "High",
            "score": 0.94,
        }

    return {
        "department": "प्रशासन तथा नागरिक सहायता कक्ष",
        "officer": "नागरिक सहायता अधिकृत",
        "confidence": "Moderate",
        "score": 0.65,
    }


def classify_visitor_topic(text: str) -> Dict[str, str]:
    """Assigns a visitor entry to its closest semantic service topic cluster."""
    norm_text = _normalize_police_text(text)
    best_cluster = None
    best_score = 0

    for cluster in CONCEPT_CLUSTERS:
        hits = sum(1 for key in cluster["keys"] if key.lower() in norm_text)
        if hits > best_score:
            best_score = hits
            best_cluster = cluster

    if best_cluster:
        return {
            "cluster_id": best_cluster["cluster_id"],
            "topic_ne": best_cluster["topic_ne"],
            "topic_en": best_cluster["topic_en"],
        }

    return {
        "cluster_id": "general_citizen_service",
        "topic_ne": "अन्य सामान्य नागरिक सहायता सेवा",
        "topic_en": "General Citizen Desk Services",
    }


def analyze_feedback_sentiment(
    rating: int,
    satisfaction_level: Optional[str],
    service_speed: str,
    staff_behavior: str,
    comments: str,
) -> Dict[str, Any]:
    """Classifies citizen feedback sentiment and extracts topic tags locally."""
    text = (comments or "").lower()
    neg_words = ["ढिलो", "नराम्रो", "दुःख", "असन्तुष्ट", "झर्को", "घुस", "problem", "bad", "slow", "rude", "delay", "poor"]
    pos_words = ["छिटो", "राम्रो", "सन्तुष्ट", "सभ्य", "धन्यवाद", "सहज", "good", "fast", "polite", "helpful", "great", "smooth"]

    score = 0
    if rating >= 4:
        score += 2
    elif rating <= 2:
        score -= 2

    if satisfaction_level == "satisfied" or service_speed == "fast" or staff_behavior == "polite":
        score += 1
    if satisfaction_level == "dissatisfied" or service_speed == "slow" or staff_behavior == "rude":
        score -= 2

    score += sum(1 for w in pos_words if w in text)
    score -= sum(1 for w in neg_words if w in text)

    sentiment = "positive" if score >= 2 else ("negative" if score <= -1 else "neutral")

    topics: List[str] = []
    for item in FEEDBACK_TOPIC_KEYWORDS:
        if any(k in text for k in item["keys"]):
            topics.append(item["topic"])

    if service_speed == "slow" and "timeliness" not in topics:
        topics.append("timeliness")
    if staff_behavior == "rude" and "staff_conduct" not in topics:
        topics.append("staff_conduct")
    if not topics:
        topics.append("service_quality")

    return {"sentiment": sentiment, "topics": topics}


def analyze_case_progress(
    entry: Any,
    followup_logs: List[Any],
    attachment_count: int = 0,
    grievances: Optional[List[Any]] = None,
    feedbacks: Optional[List[Any]] = None,
) -> Dict[str, Any]:
    """Produces a structured 'What is Completed vs What is Remaining + Next Suggestion' report."""
    grievances = grievances or []
    feedbacks = feedbacks or []
    wf = getattr(entry, "workflow_type", None) or "general_service"
    blueprint = WORKFLOW_STAGE_BLUEPRINTS.get(wf, WORKFLOW_STAGE_BLUEPRINTS["general_service"])

    combined_notes = " ".join(
        [
            getattr(entry, "follow_up_progress", "") or "",
            getattr(entry, "remarks", "") or "",
            " ".join(f"{getattr(fl, 'stage_name', '')} {getattr(fl, 'notes', '')}" for fl in followup_logs),
        ]
    ).lower()

    outcome_cat = getattr(entry, "outcome_category", None) or "completed"
    work_status = getattr(entry, "work_status", "") or ""
    is_completed = outcome_cat == "completed" or work_status == "काम भएको"
    is_ineligible = outcome_cat == "ineligible_closed"
    is_closed = is_completed or is_ineligible

    completed_items: List[Dict[str, str]] = []
    remaining_items: List[Dict[str, str]] = []

    matched_stage_count = 0
    for idx, stage in enumerate(blueprint):
        stage_done = False
        if is_closed:
            stage_done = True
        elif stage["always_done_on_create"]:
            stage_done = True
        elif any(k.lower() in combined_notes for k in stage["keywords"]):
            stage_done = True
        elif idx < len(followup_logs):
            stage_done = True

        if stage_done:
            matched_stage_count += 1
            completed_items.append({"label_ne": stage["title_ne"], "label_en": stage["title_en"]})
        else:
            remaining_items.append(
                {
                    "label_ne": stage["title_ne"],
                    "label_en": stage["title_en"],
                    "priority": "high" if idx == 1 else "medium",
                }
            )

    for fl in followup_logs:
        completed_items.append(
            {
                "label_ne": f"फलो-अप चरण: {fl.stage_name}",
                "label_en": f"Logged Stage: {fl.stage_name}",
            }
        )

    if attachment_count > 0:
        completed_items.append(
            {
                "label_ne": f"कागजात/प्रमाण अपलोड ({attachment_count} फाइल)",
                "label_en": f"Documents Attached ({attachment_count} file(s))",
            }
        )

    departure_time = getattr(entry, "departure_time", None)
    if departure_time and departure_time not in ["-", ""]:
        completed_items.append(
            {
                "label_ne": f"प्रस्थान समय अभिलेख ({departure_time})",
                "label_en": f"Gate Departure Logged ({departure_time})",
            }
        )
    else:
        remaining_items.append(
            {
                "label_ne": "सेवाग्राही प्रस्थान समय (Departure Time) अद्यावधिक गर्न बाँकी",
                "label_en": "Record Citizen Departure / Checkout Time",
                "priority": "medium",
            }
        )

    open_grievances = [g for g in grievances if getattr(g, "status", "") in ["open", "under_review"]]
    if open_grievances:
        remaining_items.append(
            {
                "label_ne": f"खुला गुनासो स्पष्टिकरण/समाधान ({len(open_grievances)} वटा)",
                "label_en": f"Resolve Open Grievance ({len(open_grievances)} pending)",
                "priority": "high",
            }
        )

    if not is_closed:
        follow_date = getattr(entry, "follow_up_date_bs", None)
        if not follow_date or follow_date == "-":
            remaining_items.append(
                {
                    "label_ne": "पुनः आउने मिति (Follow-up Date) तोक्न बाँकी",
                    "label_en": "Schedule Next Follow-up BS Date",
                    "priority": "medium",
                }
            )
    elif len(feedbacks) == 0:
        remaining_items.append(
            {
                "label_ne": "सेवाग्राही सन्तुष्टि प्रतिक्रिया (Citizen Feedback) संकलन गर्न बाँकी",
                "label_en": "Collect Post-Service Citizen Feedback",
                "priority": "low",
            }
        )
    else:
        completed_items.append(
            {
                "label_ne": f"सेवाग्राही प्रतिक्रिया अभिलेख ({len(feedbacks)})",
                "label_en": f"Citizen Feedback Collected ({len(feedbacks)})",
            }
        )

    delay_days = getattr(entry, "delay_days", 0) or 0
    if delay_days > 0 and not is_closed:
        remaining_items.insert(
            0,
            {
                "label_ne": f"अपेक्षित समयभन्दा {delay_days} दिन ढिलाइ: तत्काल समन्वय आवश्यक",
                "label_en": f"Overdue by {delay_days} day(s): Immediate Escalation Needed",
                "priority": "high",
            },
        )

    base_pct = int(round((matched_stage_count / max(1, len(blueprint))) * 100))
    if is_closed and (not departure_time or departure_time == "-"):
        completion_pct = 90
    elif is_closed:
        completion_pct = 100
    else:
        completion_pct = min(90, max(15, base_pct))

    if open_grievances:
        next_ne = f"गुनासो {open_grievances[0].grievance_code} ({open_grievances[0].gist_category}) को आधिकारिक स्पष्टिकरण तथा समाधान गर्नुहोस्।"
        next_en = f"Address open grievance {open_grievances[0].grievance_code} ({open_grievances[0].gist_category})."
    elif delay_days > 0 and not is_closed:
        next_ne = f"{entry.concerned_department} सँग समन्वय गरी बाँकी चरण ({remaining_items[0]['label_ne']}) आजै टुंग्याउनुहोस्।"
        next_en = f"Coordinate with {entry.concerned_department} immediately to resolve overdue items."
    elif not is_closed and remaining_items:
        next_ne = f"अर्को चरण: {remaining_items[0]['label_ne']} पूरा गरी फलो-अप प्रगति अपडेट गर्नुहोस्।"
        next_en = f"Next Step: {remaining_items[0]['label_en']} and log follow-up progress."
    elif is_closed and (not departure_time or departure_time == "-"):
        next_ne = "सेवाग्राहीको काम सकिएकाले प्रस्थान (Depart) समय दर्ता गर्नुहोस्।"
        next_en = "Work is completed; mark citizen departure time on the register."
    elif is_closed and len(feedbacks) == 0:
        next_ne = "सेवा सम्पन्न भइसकेको छ; सेवाग्राही सन्तुष्टि प्रतिक्रिया (Feedback) अभिलेख गर्नुहोस्।"
        next_en = "Service completed; record citizen feedback for quality tracking."
    else:
        next_ne = "सबै चरण र प्रतिक्रिया अभिलेख सफलतापूर्वक सम्पन्न भइसकेका छन्।"
        next_en = "All workflow stages, checkout, and feedback records are complete."

    return {
        "visitor_id": str(entry.id),
        "sn": entry.sn,
        "visitor_name": entry.visitor_name,
        "workflow_type": wf,
        "work_status": work_status,
        "outcome_category": outcome_cat,
        "delay_days": delay_days,
        "completion_percentage": completion_pct,
        "completed_items": completed_items,
        "remaining_items": remaining_items,
        "suggested_next_action_ne": next_ne,
        "suggested_next_action_en": next_en,
        "needs_attention": bool((not is_closed) or open_grievances or (not departure_time or departure_time == "-")),
    }


def build_portfolio_ai_insights(
    visitors: List[Any],
    followups_by_vid: Dict[str, List[Any]],
    att_counts: Dict[str, int],
    grievances_by_vid: Dict[str, List[Any]],
    all_grievances: List[Any],
    feedbacks_by_vid: Dict[str, List[Any]],
    all_feedbacks: List[Any],
) -> Dict[str, Any]:
    """Aggregates case progress, topic clusters, citizen feedback insights, and prioritized suggestions."""
    case_reports = []
    topic_buckets: Dict[str, Dict[str, Any]] = {}

    for v in visitors:
        vid = str(v.id)
        report = analyze_case_progress(
            v,
            followups_by_vid.get(vid, []),
            att_counts.get(vid, 0),
            grievances_by_vid.get(vid, []),
            feedbacks_by_vid.get(vid, []),
        )
        report["concerned_department"] = v.concerned_department
        report["arrival_date_bs"] = v.arrival_date_bs
        report["work_description"] = v.work_description
        case_reports.append(report)

        topic = classify_visitor_topic(f"{v.work_description} {v.concerned_department}")
        cid = topic["cluster_id"]
        if cid not in topic_buckets:
            topic_buckets[cid] = {
                "cluster_id": cid,
                "topic_ne": topic["topic_ne"],
                "topic_en": topic["topic_en"],
                "total": 0,
                "completed": 0,
                "pending": 0,
                "pct_sum": 0,
                "sample_cases": [],
            }
        b = topic_buckets[cid]
        b["total"] += 1
        b["pct_sum"] += report["completion_percentage"]
        if report["outcome_category"] == "completed" or report["work_status"] == "काम भएको":
            b["completed"] += 1
        elif report["outcome_category"] != "ineligible_closed":
            b["pending"] += 1
        if len(b["sample_cases"]) < 3:
            b["sample_cases"].append(
                {
                    "sn": v.sn,
                    "visitor_name": v.visitor_name,
                    "work_status": v.work_status,
                    "completion_percentage": report["completion_percentage"],
                }
            )

    topic_groups = []
    for b in topic_buckets.values():
        avg_pct = int(round(b["pct_sum"] / max(1, b["total"])))
        if b["pending"] > 0:
            act_ne = f"{b['pending']} वटा बाँकी केसमा फलो-अप चरण अद्यावधिक गरी समाधान गर्नुहोस्।"
            act_en = f"Follow up and complete {b['pending']} pending case(s) in this category."
        else:
            act_ne = "यस विषयका सबै दर्ता केसहरू सम्पन्न वा तार्किक निष्कर्षमा पुगेका छन्।"
            act_en = "All registered cases in this topic group are completed or resolved."
        topic_groups.append(
            {
                "cluster_id": b["cluster_id"],
                "topic_ne": b["topic_ne"],
                "topic_en": b["topic_en"],
                "total": b["total"],
                "completed": b["completed"],
                "pending": b["pending"],
                "avg_completion_pct": avg_pct,
                "sample_cases": b["sample_cases"],
                "suggested_action_ne": act_ne,
                "suggested_action_en": act_en,
            }
        )
    topic_groups.sort(key=lambda x: (x["pending"], x["total"]), reverse=True)

    completed_cases = [r for r in case_reports if r["outcome_category"] == "completed" or r["work_status"] == "काम भएको"]
    ineligible_cases = [r for r in case_reports if r["outcome_category"] == "ineligible_closed"]
    pending_cases = [
        r for r in case_reports
        if r["outcome_category"] != "ineligible_closed" and r["work_status"] != "काम भएको"
    ]
    overdue_cases = [r for r in pending_cases if r["delay_days"] > 0]
    missing_checkout = [
        r for r in case_reports
        if any("प्रस्थान" in item["label_ne"] for item in r["remaining_items"])
    ]
    overall_pct = int(round(sum(r["completion_percentage"] for r in case_reports) / max(1, len(case_reports))))

    priority_cases = sorted(
        [r for r in case_reports if r["needs_attention"]],
        key=lambda x: (x["outcome_category"] != "completed", x["delay_days"], -x["completion_percentage"]),
        reverse=True,
    )

    # Feedback & Grievance Synthesis (with Valid Feedback Work Progress Tracking)
    case_by_id = {r["visitor_id"]: r for r in case_reports}
    fb_total = len(all_feedbacks)
    avg_rating = round(sum(f.rating for f in all_feedbacks) / fb_total, 2) if fb_total > 0 else 0.0
    sentiment_counts = {"positive": 0, "neutral": 0, "negative": 0}
    speed_counts = {"fast": 0, "normal": 0, "slow": 0}
    behavior_counts = {"polite": 0, "neutral": 0, "rude": 0}
    theme_counts: Dict[str, int] = {}

    valid_fbs = [f for f in all_feedbacks if getattr(f, "validity_status", "pending_review") == "valid"]
    invalid_fbs = [f for f in all_feedbacks if getattr(f, "validity_status", "pending_review") == "invalid"]
    pending_review_fbs = [
        f for f in all_feedbacks
        if getattr(f, "validity_status", "pending_review") not in {"valid", "invalid"}
    ]

    for f in all_feedbacks:
        sentiment_counts[f.ai_sentiment] = sentiment_counts.get(f.ai_sentiment, 0) + 1
        speed_counts[f.service_speed] = speed_counts.get(f.service_speed, 0) + 1
        behavior_counts[f.staff_behavior] = behavior_counts.get(f.staff_behavior, 0) + 1
        if getattr(f, "validity_status", "pending_review") != "invalid":
            for t in (f.ai_topics or []):
                theme_counts[t] = theme_counts.get(t, 0) + 1

    valid_work_completed = sum(
        1 for f in valid_fbs if getattr(f, "work_status", "not_started") == "completed" or (getattr(f, "work_progress_pct", 0) or 0) >= 100
    )
    valid_work_in_progress = sum(
        1 for f in valid_fbs if getattr(f, "work_status", "not_started") == "in_progress" and 0 < (getattr(f, "work_progress_pct", 0) or 0) < 100
    )
    valid_work_not_started = sum(
        1 for f in valid_fbs if getattr(f, "work_status", "not_started") == "not_started" and (getattr(f, "work_progress_pct", 0) or 0) == 0
    )
    valid_avg_work_pct = (
        int(round(sum((getattr(f, "work_progress_pct", 0) or 0) for f in valid_fbs) / len(valid_fbs)))
        if valid_fbs
        else 0
    )

    valid_feedback_tracker = []
    for f in valid_fbs:
        pct = getattr(f, "work_progress_pct", 0) or 0
        wk_st = getattr(f, "work_status", "not_started") or "not_started"
        linked_rep = case_by_id.get(str(f.visitor_register_id)) if f.visitor_register_id else None
        if pct >= 100 or wk_st == "completed":
            next_ne = "प्रतिक्रिया अनुसार कार्य सम्पन्न भइसकेको छ।"
            next_en = "Work requested by this valid feedback is completed."
        elif pct > 0:
            next_ne = f"प्रतिक्रियामा {pct}% काम सम्पन्न; बाँकी {100 - pct}% कारबाही पूरा गरी १००% मा अपडेट गर्नुहोस्।"
            next_en = f"{pct}% work done on this valid feedback; finish remaining {100 - pct}% action."
        else:
            next_ne = "प्रमाणित (Valid) प्रतिक्रियामा काम सुरु गर्न बाँकी; जिम्मेवार शाखाले तत्काल कारबाही थाल्नुहोस्।"
            next_en = "Valid feedback awaiting action (0% done); assign branch follow-up immediately."
        valid_feedback_tracker.append(
            {
                "id": str(f.id),
                "feedback_code": f.feedback_code,
                "citizen_name": f.citizen_name,
                "visitor_sn": linked_rep["sn"] if linked_rep else None,
                "linked_case_completion_pct": linked_rep["completion_percentage"] if linked_rep else None,
                "concerned_department": f.concerned_department,
                "rating": f.rating,
                "ai_sentiment": f.ai_sentiment,
                "work_status": wk_st,
                "work_progress_pct": pct,
                "action_taken": f.action_taken,
                "comments": f.comments,
                "suggested_next_action_ne": next_ne,
                "suggested_next_action_en": next_en,
            }
        )
    valid_feedback_tracker.sort(key=lambda x: (x["work_progress_pct"], -x["rating"]))

    open_griev = [g for g in all_grievances if g.status in ["open", "under_review"]]
    gist_counts: Dict[str, int] = {}
    for g in all_grievances:
        gist_counts[g.gist_category] = gist_counts.get(g.gist_category, 0) + 1

    ai_recommendations: List[Dict[str, str]] = []
    valid_unfinished = [f for f in valid_feedback_tracker if f["work_progress_pct"] < 100]
    if valid_unfinished:
        codes = ", ".join(f["feedback_code"] for f in valid_unfinished[:4])
        ai_recommendations.append(
            {
                "priority": "high",
                "area_ne": "प्रमाणित प्रतिक्रियामा बाँकी काम",
                "area_en": "Valid Feedback Pending Work",
                "suggestion_ne": f"प्रमाणित (Valid) प्रतिक्रियामध्ये {len(valid_unfinished)} वटा ({codes}) मा काम पूरा हुन बाँकी छ (औसत {valid_avg_work_pct}% काम सम्पन्न); सुधार कारबाही अद्यावधिक गर्नुहोस्।",
                "suggestion_en": f"{len(valid_unfinished)} valid feedback item(s) ({codes}) still need completion (valid avg: {valid_avg_work_pct}% done).",
            }
        )
    if pending_review_fbs:
        ai_recommendations.append(
            {
                "priority": "medium",
                "area_ne": "प्रतिक्रिया प्रमाणीकरण समीक्षा",
                "area_en": "Feedback Validity Review",
                "suggestion_ne": f"{len(pending_review_fbs)} वटा प्रतिक्रिया Valid/Invalid प्रमाणीकरण समीक्षा बाँकी छन्; दर्ता नं. रुजु गरी प्रमाणित गर्नुहोस्।",
                "suggestion_en": f"{len(pending_review_fbs)} feedback item(s) await Valid/Invalid verification against visitor records.",
            }
        )
    if overdue_cases:
        sns = ", ".join(f"#{c['sn']}" for c in overdue_cases[:5])
        ai_recommendations.append(
            {
                "priority": "high",
                "area_ne": "म्याद नाघेका बाँकी केस",
                "area_en": "Overdue Pending Cases",
                "suggestion_ne": f"क्र.सं. {sns} अपेक्षित समयभन्दा ढिलाइ भएका छन्; सम्बन्धित शाखा प्रमुख र मुचुल्का टोलीसँग आजै समन्वय गर्नुहोस्।",
                "suggestion_en": f"Cases {sns} are past expected days; escalate to branch head and field team today.",
            }
        )
    if open_griev:
        ai_recommendations.append(
            {
                "priority": "high",
                "area_ne": "खुला नागरिक गुनासो",
                "area_en": "Open Citizen Grievances",
                "suggestion_ne": f"हाल {len(open_griev)} वटा गुनासो सुनुवाइको क्रममा छन्; गुनासो अधिकारीमार्फत आधिकारिक स्पष्टिकरण अभिलेख गर्नुहोस्।",
                "suggestion_en": f"{len(open_griev)} grievance(s) await resolution; record office justification via Grievance Officer.",
            }
        )
    if speed_counts.get("slow", 0) > 0 or gist_counts.get("काम ढिलो भयो", 0) > 0:
        ai_recommendations.append(
            {
                "priority": "medium",
                "area_ne": "सेवा गति र मुचुल्का समन्वय",
                "area_en": "Turnaround Speed & Field Muchulka",
                "suggestion_ne": "नागरिक प्रतिक्रिया र गुनासोमा 'सेवा ढिलो भयो' विषय प्रमुख देखिएको छ; सर्जमिन मुचुल्का तथा वडा पत्राचारका लागि अग्रिम समयसीमा तोक्नुहोस्।",
                "suggestion_en": "Feedback & grievances highlight service delays; enforce proactive target-day check-ins for ward/Muchulka steps.",
            }
        )
    if missing_checkout:
        ai_recommendations.append(
            {
                "priority": "medium",
                "area_ne": "गेट प्रस्थान अभिलेख",
                "area_en": "Gate Departure Tracking",
                "suggestion_ne": f"{len(missing_checkout)} जना सेवाग्राहीको प्रस्थान समय (Depart) बाँकी छ; गेट सहायता कक्षबाट निस्कँदा समय दर्ता अनिवार्य गर्नुहोस्।",
                "suggestion_en": f"{len(missing_checkout)} entries are missing gate departure time; ensure reception records checkout on exit.",
            }
        )
    if behavior_counts.get("polite", 0) > 0 and sentiment_counts.get("positive", 0) >= sentiment_counts.get("negative", 0):
        ai_recommendations.append(
            {
                "priority": "low",
                "area_ne": "सकारात्मक सेवा अभ्यास",
                "area_en": "Service Quality Strength",
                "suggestion_ne": f"औसत मूल्याङ्कन {avg_rating}/5 र विनम्र व्यवहार प्रशंसा भएको छ; सोही परामर्श र स्पष्ट जानकारी शैली अन्य शाखामा पनि लागू गर्नुहोस्।",
                "suggestion_en": f"Average rating is {avg_rating}/5 with positive conduct feedback; replicate this front-desk guidance across branches.",
            }
        )
    if fb_total == 0:
        ai_recommendations.append(
            {
                "priority": "low",
                "area_ne": "प्रतिक्रिया संकलन सुरुवात",
                "area_en": "Feedback Collection",
                "suggestion_ne": "काम सम्पन्न भएका सेवाग्राहीबाट कम्तीमा १ मिनेटको सन्तुष्टि प्रतिक्रिया अभिलेख गर्न सुरु गर्नुहोस्।",
                "suggestion_en": "Start collecting brief citizen satisfaction feedback upon case completion/checkout.",
            }
        )

    theme_labels = {t["topic"]: (t["label_ne"], t["label_en"]) for t in FEEDBACK_TOPIC_KEYWORDS}
    top_themes = [
        {
            "topic": k,
            "label_ne": theme_labels.get(k, (k, k))[0],
            "label_en": theme_labels.get(k, (k, k))[1],
            "count": v,
        }
        for k, v in sorted(theme_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    return {
        "progress_summary": {
            "total": len(case_reports),
            "completed_count": len(completed_cases),
            "pending_count": len(pending_cases),
            "ineligible_closed_count": len(ineligible_cases),
            "overdue_count": len(overdue_cases),
            "missing_checkout_count": len(missing_checkout),
            "overall_completion_pct": overall_pct,
            "completed_highlights": [
                {
                    "sn": r["sn"],
                    "visitor_name": r["visitor_name"],
                    "concerned_department": r["concerned_department"],
                    "completion_percentage": r["completion_percentage"],
                    "completed_count": len(r["completed_items"]),
                }
                for r in completed_cases[:6]
            ],
            "remaining_priorities": priority_cases[:8],
        },
        "topic_groups": topic_groups,
        "feedback_insights": {
            "total_feedback": fb_total,
            "avg_rating": avg_rating,
            "valid_count": len(valid_fbs),
            "invalid_count": len(invalid_fbs),
            "pending_review_count": len(pending_review_fbs),
            "valid_work_completed": valid_work_completed,
            "valid_work_in_progress": valid_work_in_progress,
            "valid_work_not_started": valid_work_not_started,
            "valid_avg_work_pct": valid_avg_work_pct,
            "valid_feedback_tracker": valid_feedback_tracker,
            "sentiment_counts": sentiment_counts,
            "speed_counts": speed_counts,
            "behavior_counts": behavior_counts,
            "top_themes": top_themes,
            "grievance_open_count": len(open_griev),
            "grievance_gists": [{"gist": k, "count": v} for k, v in sorted(gist_counts.items(), key=lambda x: x[1], reverse=True)],
            "ai_recommendations": ai_recommendations,
        },
    }


def answer_natural_language_query(query: str, insights: Dict[str, Any]) -> Dict[str, Any]:
    """Answers Nepali, Roman Nepali, and English questions about completed vs remaining progress & valid feedback."""
    q = (query or "").lower()
    prog = insights["progress_summary"]
    fb = insights["feedback_insights"]

    asks_feedback = any(
        w in q
        for w in [
            "feedback", "valid", "प्रतिक्रिया", "प्रमाणित", "सन्तुष्टि", "rating", "गुनासो", "gunaso", "behavior", "व्यवहार",
        ]
    )
    asks_progress = any(
        w in q
        for w in [
            "progress", "complete", "baaki", "baki", "remaining", "pending", "प्रगति", "बाँकी", "सम्पन्न",
            "काम भएको", "कति", "kati", "work", "k k", "ke ke", "suggest", "सुझाव", "sujhav", "group", "समूह",
        ]
    )

    lines: List[str] = []

    if asks_feedback and not asks_progress:
        lines.append(
            f"नागरिक प्रतिक्रिया सारांश: कुल {fb['total_feedback']} मध्ये प्रमाणित (Valid) {fb['valid_count']} वटा, "
            f"समीक्षा बाँकी {fb['pending_review_count']} र अमान्य {fb['invalid_count']} वटा छन् (औसत मूल्याङ्कन {fb['avg_rating']}/5)।"
        )
        lines.append(
            f"Valid प्रतिक्रियामा कार्य प्रगति: औसत {fb['valid_avg_work_pct']}% काम सम्पन्न "
            f"(सम्पन्न {fb['valid_work_completed']}, प्रक्रियामा {fb['valid_work_in_progress']}, सुरु हुन बाँकी {fb['valid_work_not_started']})।"
        )
        if fb["ai_recommendations"]:
            top_recs = "; ".join(r["suggestion_ne"] for r in fb["ai_recommendations"][:3])
            lines.append(f"AI सुझावहरू: {top_recs}")
    else:
        lines.append(
            f"समग्र प्रगति ({prog['overall_completion_pct']}%): कुल {prog['total']} मध्ये {prog['completed_count']} सम्पन्न, "
            f"{prog['pending_count']} बाँकी/प्रक्रियामा (म्याद नाघेका {prog['overdue_count']}), र {prog['ineligible_closed_count']} नहुनुपर्ने भनी बन्द छन्।"
        )
        if prog["completed_highlights"]:
            done_sns = ", ".join(f"#{c['sn']} ({c['visitor_name']})" for c in prog["completed_highlights"][:4])
            lines.append(f"सम्पन्न भएका मुख्य कार्यहरू: {done_sns}।")
        if prog["remaining_priorities"]:
            rem_parts = []
            for p in prog["remaining_priorities"][:3]:
                rem_top = p["remaining_items"][0]["label_ne"] if p["remaining_items"] else "अन्तिम अद्यावधिक"
                rem_parts.append(f"#{p['sn']} {p['visitor_name']} ({p['completion_percentage']}% - बाँकी: {rem_top})")
            lines.append("बाँकी कार्य र प्रगति: " + "; ".join(rem_parts) + "।")
        if fb["total_feedback"] > 0:
            lines.append(
                f"Valid प्रतिक्रिया प्रगति: {fb['valid_count']} Valid मध्ये औसत {fb['valid_avg_work_pct']}% काम सम्पन्न "
                f"({fb['valid_work_completed']} पूर्ण, {fb['valid_work_in_progress']} प्रक्रियामा, {fb['valid_work_not_started']} बाँकी)।"
            )
        if fb["ai_recommendations"]:
            lines.append(f"मुख्य AI सुझाव: {fb['ai_recommendations'][0]['suggestion_ne']}")

    return {
        "answer": "\n".join(lines),
        "factual_data": {
            "total": prog["total"],
            "completed": prog["completed_count"],
            "pending": prog["pending_count"],
            "overdue": prog["overdue_count"],
            "overall_completion_pct": prog["overall_completion_pct"],
            "avg_rating": fb["avg_rating"],
            "total_feedback": fb["total_feedback"],
            "valid_feedback_count": fb["valid_count"],
            "valid_avg_work_pct": fb["valid_avg_work_pct"],
        },
        "insights": insights,
    }
