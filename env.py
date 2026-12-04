import config


def value(key):
    for line in config.ENV_FILE.read_text().splitlines():
        name, sep, rest = line.partition("=")
        if sep and name.strip() == key:
            return rest.strip()
    raise KeyError(f"{config.ENV_FILE} must define {key}")
