def parse_date(text):
    # Not sure if this is the right format, you may need to adjust this
    return datetime.strptime(text, "%Y-%m-%d")
