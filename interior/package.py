from pathlib import Path
from html.parser import HTMLParser
from zipfile import ZipFile,ZIP_DEFLATED
import subprocess,json
root=Path(__file__).parent
files=set(['README.txt','scene.py','buro.blend','golostext.txt','f0.ttf','f2.ttf','index.html'])
class Check(HTMLParser):
 def handle_starttag(self,tag,attrs):
  for k,v in attrs:
   if k in ['src','href','poster'] and not v.startswith(('#','https://','http://')):files.add(v)
Check().feed((root/'index.html').read_text())
for name in sorted(files):
 path=root/name
 assert path.stat().st_size>0
 if name.endswith('.mp4'):
  stream=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(path)]))['streams'][0]
  print(name,stream['width'],stream['height'],stream['nb_frames'],stream['duration'])
  assert int(stream['nb_frames'])==(240 if name=='buro.mp4' else 120)
  subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(path),'-f','null','-'],check=True)
with ZipFile(root/'Buro.zip','w',ZIP_DEFLATED) as z:
 for name in sorted(files):z.write(root/name,'Buro/'+name)
with ZipFile(root/'Buro.zip') as z:assert z.testzip()==None;print(z.namelist())
