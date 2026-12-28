def sub(fn, pairs):
    s=open(fn,encoding='utf8').read()
    for a,b in pairs:
        if a not in s: print('MISSING',fn,a[:90]); continue
        s=s.replace(a,b,1)
    open(fn,'w',encoding='utf8').write(s)
