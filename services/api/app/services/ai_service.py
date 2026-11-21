import math
import re
from typing import List, Dict, Any, Optional
import numpy as np

# Multilingual Civic & Police Semantic Clusters
CONCEPT_CLUSTERS = [
    {
        "keys": [
            "नाता प्रमाणित", "सिफारिस", "प्रशासन", "प्र.अ.", "प्रहरी प्रधान", "नाता",
            "relationship", "verification", "recommendation", "citizenship", "नागरिकता",
            "सर्जमिन", "मुचुल्का", "वडा सिफारिस", "verification letter", "सि.अ. बुझ्नको लागि"
        ],
        "dim_start": 0,
        "dim_end": 40,
        "weight": 2.2,
        "default_dept": "प्रशासन शाखा",
        "default_officer": "प्र.अ."
    },
    {
        "keys": [
            "लेनदेन", "लेखा", "भुक्तानी", "बिल", "चेक", "finance", "accounting",
            "payment", "transaction", "रसिद", "खर्च", "आर्थिक", "छलफल", "लेखा अधिकृत",
            "लेनदेन सम्बन्धी", "लेनदेन सेवा"
        ],
        "dim_start": 40,
        "dim_end": 80,
        "weight": 2.2,
        "default_dept": "लेखा शाखा",
        "default_officer": "लेखा अधिकृत"
    },
    {
        "keys": [
            "भेटघाट", "परामर्श", "प्र.जि.अ.", "शर्मा दाइ", "सल्लाह", "meeting",
            "consultation", "appointment", "शाखा प्रमुख", "भेटघाटका लागि"
        ],
        "dim_start": 80,
        "dim_end": 120,
        "weight": 2.2,
        "default_dept": "प्रशासन शाखा",
        "default_officer": "प्र.जि.अ. / शर्मा दाइ"
    },
    {
        "keys": [
            "चोरी", "डकैती", "हराएको", "मोबाइल चोरी", "theft", "burglary", "stolen",
            "robbery", "पकेटमारी", "सुन चोरी", "अनुसन्धान", "मुद्दा", "उजुरी"
        ],
        "dim_start": 120,
        "dim_end": 160,
        "weight": 2.4,
        "default_dept": "अपराध अनुसन्धान शाखा (Crime Investigation)",
        "default_officer": "प्रहरी निरीक्षक (Inspector)"
    },
    {
        "keys": [
            "सवारी", "दुर्घटना", "ट्राफिक", "accident", "traffic", "चालक अनुमति",
            "ब्लुबुक", "फाइन", "सवारी साधन", "गाडी", "मोटरसाइकल", "को १ प", "बा प्र"
        ],
        "dim_start": 160,
        "dim_end": 200,
        "weight": 2.2,
        "default_dept": "ट्राफिक व्यवस्थापन शाखा (Traffic Division)",
        "default_officer": "ट्राफिक प्रहरी अधिकृत"
    },
    {
        "keys": [
            "ढल", "drainage", "पानी जमेको", "sewage", "blocked", "पानी थुनियो",
            "drain", "ह्युम पाइप", "सडक", "खाल्डाखुल्डी", "पूर्वाधार", "निर्माण"
        ],
        "dim_start": 200,
        "dim_end": 250,
        "weight": 2.2,
        "default_dept": "पूर्वाधार तथा निर्माण शाखा",
        "default_officer": "ई. अनिता लामा"
    },
    {
        "keys": [
            "महिला", "बालबालिका", "घरेलु हिंसा", "कुटपिट", "विवाद", "domestic violence",
            "women", "children", "झैझगडा", "मेलमिलाप", "शान्ति सुरक्षा"
        ],
        "dim_start": 250,
        "dim_end": 300,
        "weight": 2.4,
        "default_dept": "महिला तथा बालबालिका सेवा केन्द्र",
        "default_officer": "महिला प्रहरी अधिकृत"
    }
]

def generate_civic_embedding(text: str) -> List[float]:
    """Generates an L2-normalized 384-dimensional semantic vector."""
    vector = np.zeros(384, dtype=np.float32)
    normalized = (text or "").lower().strip()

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
        code = (ord(normalized[i]) * 31 + ord(normalized[i+1]) * 7 + ord(normalized[i+2])) % 384
        vector[code] += 0.3

    norm = np.linalg.norm(vector)
    if norm > 0:
        vector = vector / norm
    else:
        vector[0] = 1.0

    return vector.tolist()

def calculate_cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    """Calculates cosine similarity between two unit vectors."""
    a = np.array(vec_a, dtype=np.float32)
    b = np.array(vec_b, dtype=np.float32)
    return float(np.dot(a, b))

def recommend_department_from_text(text: str) -> Dict[str, Any]:
    norm_text = (text or "").lower().strip()
    best_match = None
    highest_weight = 0

    for cluster in CONCEPT_CLUSTERS:
        for key in cluster["keys"]:
            if key.lower() in norm_text:
                if cluster["weight"] > highest_weight:
                    highest_weight = cluster["weight"]
                    best_match = cluster
                    break

    if best_match:
        return {
            "department": best_match["default_dept"],
            "officer": best_match["default_officer"],
            "confidence": "High",
            "score": 0.94
        }
    
    return {
        "department": "सामान्य प्रशासन तथा नागरिक सेवा कक्ष",
        "officer": "नागरिक सहायता अधिकृत",
        "confidence": "Moderate",
        "score": 0.65
    }
