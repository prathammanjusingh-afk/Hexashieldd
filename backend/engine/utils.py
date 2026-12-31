def scoreToGrade(score: int) -> str:
    if score >= 93: return "A+"
    if score >= 85: return "A"
    if score >= 78: return "B+"
    if score >= 70: return "B"
    if score >= 62: return "C+"
    if score >= 54: return "C"
    if score >= 45: return "D"
    return "F"

def scoreToRisk(score: int) -> str:
    if score >= 88: return "Minimal Risk"
    if score >= 74: return "Low Risk"
    if score >= 58: return "Moderate Risk"
    if score >= 40: return "High Risk"
    return "Critical Risk"
