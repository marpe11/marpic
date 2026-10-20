import re, collections
lines = open('/Users/marpe/marpic/docs/re/scratch/objc.txt').read().splitlines()
# class headers at 8-space indent: "        name           0x.. _TtC5Pasta.."
cls_re = re.compile(r'^        name\s+0x[0-9a-f]+ (_TtC5Pasta\w+|_TtC\d+[A-Z]\w*)$')
meth_re = re.compile(r'^            name\s+0x[0-9a-f]+ ([\w:.,<>()\[\] -]+)$')
ivar_re = re.compile(r'^                ivar_name\s+0x[0-9a-f]+ (\w+)$')
prop_re = re.compile(r'^                name\s+0x[0-9a-f]+ ([\w:.\[\] -]+)$')
out = collections.OrderedDict()
cur = None
for ln in lines:
    m = cls_re.match(ln)
    if m:
        cur = m.group(1)
        out.setdefault(cur, {'methods': [], 'ivars': [], 'props': []})
        continue
    if cur is None: continue
    if re.match(r'^  [0-9a-f]{16} ', ln):  # next top-level entry
        cur = None; continue
    m = meth_re.match(ln)
    if m: out[cur]['methods'].append(m.group(1)); continue
    m = ivar_re.match(ln)
    if m: out[cur]['ivars'].append(m.group(1)); continue
for cls, d in out.items():
    meths = list(dict.fromkeys(d['methods']))
    print('===', cls)
    for x in meths: print('  m:', x)
    for x in dict.fromkeys(d['ivars']): print('  ivar:', x)
