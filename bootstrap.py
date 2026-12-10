"""Install/update dependencies only when the requirements file changes."""
from pathlib import Path
import hashlib
import subprocess
import sys

root=Path(__file__).resolve().parent
requirements=root/'requirements.txt'
stamp=Path(sys.prefix)/'.moldstudio-requirements-sha256'
digest=hashlib.sha256(requirements.read_bytes()).hexdigest()
if not stamp.exists() or stamp.read_text(encoding='ascii').strip()!=digest:
    subprocess.check_call([sys.executable,'-m','pip','install','-r',str(requirements)])
    stamp.write_text(digest,encoding='ascii')
raise SystemExit(subprocess.call([sys.executable,str(root/'app.py')],cwd=root))
