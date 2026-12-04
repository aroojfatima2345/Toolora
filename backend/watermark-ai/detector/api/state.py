"""Process-wide objects created at startup (models, job manager, rate-limit counters).

Kept in one dict so tests can inject fakes before the app starts:
    STATE["detector"], STATE["inpainter"] = fake_detector, fake_inpainter
"""
STATE: dict = {}
