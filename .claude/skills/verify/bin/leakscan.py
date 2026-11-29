# Usage: leakscan.py RAWLOG
# Finds base64 that reached the screen as text: an escape string (APC, OSC, DCS) cut short by an
# ESC that does not end it, and runs of 48 or more base64 characters outside every escape sequence.
import re, sys

data = open(sys.argv[1], 'rb').read()
csi = re.compile(rb'\x1b\[[0-?]*[ -/]*[@-~]')
plain, where, splits = bytearray(), [], []
i = 0
while i < len(data):
    if data[i] == 0x1b and i + 1 < len(data):
        kind = data[i + 1]
        if kind == ord('['):
            m = csi.match(data, i)
            i = m.end() if m else i + 2
            continue
        if kind in b']_P^X':
            j = i + 2
            while j < len(data):
                if kind == ord(']') and data[j] == 0x07:
                    j += 1
                    break
                if data[j] == 0x1b:
                    if data[j + 1 : j + 2] == b'\\':
                        j += 2
                    else:
                        splits.append((i, j))
                    break
                j += 1
            i = j
            continue
        i += 2
        continue
    plain.append(data[i])
    where.append(i)
    i += 1
leaks = [(where[m.start()], m.group()[:60]) for m in re.finditer(rb'[A-Za-z0-9+/=]{48,}', bytes(plain))]
print(f'bytes={len(data)} split_strings={len(splits)} base64_text_runs={len(leaks)}')
for start, cut in splits[:10]:
    print(f'split: string at {start} cut at {cut} by {data[cut:cut + 12]!r}, it began {data[start:start + 40]!r}')
for at, text in leaks[:10]:
    print(f'base64 text at {at}: {text.decode()}')
