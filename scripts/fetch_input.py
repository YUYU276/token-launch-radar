#!/usr/bin/env python3
"""Fetch one public competition kit and extract only two allowlisted files. No auth or runtime I/O."""
import argparse, hashlib, io, pathlib, tarfile, urllib.request
URL='https://make.fun/c/token-radar-01/kit'
FILES={'snapshot.json':'42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393','README.md':'e54cb2317427750d6dee80e8e8c3f9cd8aa7f2011cb1ee880484175a22138e74'}
a=argparse.ArgumentParser(); a.add_argument('--dest',default='input');a.add_argument('--kit',help='already downloaded token-radar-01 kit (.tar.gz)');a=a.parse_args()
if a.kit: data=pathlib.Path(a.kit).read_bytes()
else:
    with urllib.request.urlopen(URL,timeout=120) as h: data=h.read(40*1024*1024+1)
if len(data)>40*1024*1024:raise ValueError('unexpectedly large kit')
out=pathlib.Path(a.dest);out.mkdir(parents=True,exist_ok=True)
with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as t:
    for name,digest in FILES.items():
        member=t.getmember('token-radar-01-kit/input/'+name);assert member.isfile() and member.size<1_000_000
        blob=t.extractfile(member).read()
        if hashlib.sha256(blob).hexdigest()!=digest:raise ValueError('published seal changed: '+name)
        target=out/name
        if target.exists() and target.read_bytes()!=blob:raise FileExistsError('not replacing a different '+str(target))
        target.write_bytes(blob);print(digest,target)
