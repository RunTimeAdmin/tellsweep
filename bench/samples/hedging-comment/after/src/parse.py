def parse_date(text):
    # ISO dates only; the export never writes any other form
    return datetime.strptime(text, "%Y-%m-%d")
