import sys,os,traceback,runpy
a=sys.argv[sys.argv.index('--')+1:]
job,root,script=a[:3]
os.chdir(root); sys.path.insert(0,os.path.join(root,'src'))
log=open(f'draft/{job}.log','w',buffering=1); sys.stdout=log; sys.stderr=log
open(f'draft/{job}.pid','w').write(str(os.getpid()))
sys.argv=[script]+a[3:]
try: runpy.run_path(os.path.join(root,'src',script),run_name='__main__')
except BaseException: traceback.print_exc()
log.flush(); open(f'draft/{job}.done','w').close()
