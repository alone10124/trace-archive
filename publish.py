"""Create a NEW public GitHub repository from the Trace release with GitHub CLI."""
import argparse, subprocess, tempfile, shutil, pathlib, time, re
root=pathlib.Path(__file__).resolve().parent
files=['.github/workflows/trace.yml','dist/index.html','dist/app.js','dist/style.css',
       'dist/directory.js','dist/archive.js','dist/news.js','dist/inbox.js','dist/listings.js',
       'collect.py','tests.cjs','test_collect.py','README.md','publish.py','bundle.py']
def publish():
    p=argparse.ArgumentParser()
    p.add_argument('--public',action='store_true',help='Publish the archived data and code to a NEW public repo')
    p.add_argument('--name',default='trace-archive')
    args=p.parse_args()
    if not args.public:p.error('Dry stop. Add --public only if you want this code and archive to be public.')
    if not re.fullmatch('[a-z][a-z0-9-]{1,65}',args.name):p.error('Use a lowercase repository name.')
    if not all(shutil.which(x) for x in ['gh','git']):p.error('Install Git and GitHub CLI. Sign in with gh auth login.')
    with tempfile.TemporaryDirectory(prefix='trace-release-') as tmp:
        def run(*cmd):
            return subprocess.run(cmd,cwd=tmp,check=True,text=True,stdout=subprocess.PIPE,encoding='utf8').stdout.strip()
        for name in files:
            dst=pathlib.Path(tmp)/name
            dst.parent.mkdir(exist_ok=True,parents=True)
            shutil.copyfile(root/name,dst)
        owner=run('gh','api','user','--jq','.login')
        slug=owner+'/'+args.name
        run('git','init','-b','main')
        run('git','add','--',*files)
        run('git','-c','user.name='+owner,'-c','user.email='+owner+'@users.noreply.github.com','commit','-m','Publish Trace archive')
        # Never push to a pre-existing repository. Abort immediately if creation fails.
        run('gh','repo','create',slug,'--public','--source=.','--remote=origin')
        print('Created https://github.com/'+slug,flush=True)
        run('git','-c','credential.helper=','-c','credential.helper=!gh auth git-credential','push','origin','main')
        run('gh','api','--method','POST','repos/'+slug+'/pages','-f','build_type=workflow')
        print('Monitor https://github.com/'+slug+'/actions',flush=True)
        for attempt in range(5):
            try:
                run('gh','workflow','run','trace.yml','--repo',slug,'--ref','main','-f','backfill=true')
                break
            except subprocess.CalledProcessError:
                if attempt==4:raise
                time.sleep(6)
if __name__=='__main__':publish()
